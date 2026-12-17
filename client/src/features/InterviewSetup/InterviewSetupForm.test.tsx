// Tác dụng: Kiểm thử form chuẩn bị phỏng vấn.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { InterviewSetupForm } from './InterviewSetupForm';
import { interviewApi } from '../../services/api/interviewApi';
import { intakeApi } from '../../services/api/intakeApi';
import { fitApi } from '../../services/api/fitApi';
import type { CandidateProfile, FitAssessment, JobRequirementProfile } from '../../types/intake';

vi.mock('../../services/api/fitApi', () => ({ fitApi: { getById: vi.fn(), create: vi.fn() } }));

vi.mock('../../services/api/interviewApi', () => ({
  interviewApi: {
    fetchRoles: vi.fn(),
    fetchLevels: vi.fn(),
    fetchTechnologies: vi.fn(),
    fetchSetupSuggestion: vi.fn(),
    setupInterview: vi.fn().mockResolvedValue({ _id: 'mock-session-id' }),
    uploadJdInterview: vi.fn().mockResolvedValue({ _id: 'mock-session-id' }),
  },
}));

vi.mock('../../services/api/intakeApi', () => ({
  intakeApi: {
    listJobProfiles: vi.fn().mockResolvedValue([]),
    listCandidateProfiles: vi.fn().mockResolvedValue([]),
    createJobProfile: vi.fn(),
    createCandidateProfile: vi.fn(),
    updateJobProfile: vi.fn(),
    updateCandidateProfile: vi.fn(),
  },
}));

const mockRoles = [
  { _id: 'r1', code: 'FE', name: 'Frontend Developer' },
  { _id: 'r2', code: 'BE', name: 'Backend Developer' },
];

const mockLevels = [
  { _id: 'l1', code: 'JUNIOR', name: 'Junior' },
  { _id: 'l2', code: 'SENIOR', name: 'Senior' },
];

const mockTechnologies = [
  { _id: 't1', code: 'REACT', name: 'React' },
  { _id: 't2', code: 'NODE', name: 'Node.js' },
];

const renderForm = () =>
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<InterviewSetupForm />} />
        <Route path="/interview/:id" element={<div>Interview session opened</div>} />
      </Routes>
    </MemoryRouter>
  );

describe('InterviewSetupForm', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();

    vi.mocked(interviewApi.fetchRoles).mockResolvedValue(mockRoles);
    vi.mocked(interviewApi.fetchLevels).mockResolvedValue(mockLevels);
    vi.mocked(interviewApi.fetchTechnologies).mockResolvedValue(mockTechnologies);
    vi.mocked(interviewApi.setupInterview).mockResolvedValue({ _id: 'mock-session-id' });
    vi.mocked(interviewApi.uploadJdInterview).mockResolvedValue({ _id: 'mock-session-id' });
    vi.mocked(intakeApi.listJobProfiles).mockResolvedValue([]);
    vi.mocked(intakeApi.listCandidateProfiles).mockResolvedValue([]);
  });

  it('shows the JD + CV stepper by default with an escape hatch to manual setup', async () => {
    renderForm();

    expect(await screen.findByText('Bước 1 — Tải Job Description (JD)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Bỏ qua, chọn thủ công/i })).toBeInTheDocument();
  });

  it('has only 3 steps (JD → CV → mode) and no fit-report step or toggle', async () => {
    renderForm();

    await screen.findByText('Bước 1 — Tải Job Description (JD)');
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '1Tải JD',
      '2Tải CV',
      '3Chọn chế độ & bắt đầu',
    ]);
    expect(screen.queryByText('Báo cáo độ phù hợp')).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  describe('đến từ "Luyện phỏng vấn" (/setup?fit=<id>, MATCH-3)', () => {
    const renderCarried = (onChangeDocuments = vi.fn()) => {
      render(
        <MemoryRouter initialEntries={['/setup?fit=fa-1']}>
          <Routes>
            <Route path="/setup" element={<InterviewSetupForm fitAssessmentId="fa-1" onChangeDocuments={onChangeDocuments} />} />
            <Route path="/interview/:id" element={<div>Interview session opened</div>} />
          </Routes>
        </MemoryRouter>
      );
      return onChangeDocuments;
    };

    it('vào thẳng bước 3 với đúng JD + CV, bắt đầu được mà không tải lại gì', async () => {
      const user = userEvent.setup();
      vi.mocked(fitApi.getById).mockResolvedValue({
        _id: 'fa-1', jobProfileId: 'jd-1', candidateProfileId: 'cv-1', recommendedMode: 'GAP_FOCUSED',
      } as unknown as FitAssessment);
      vi.mocked(intakeApi.listJobProfiles).mockResolvedValue([
        { _id: 'jd-1', label: 'JD', interviewInsights: { jobTitle: 'Junior Frontend' } } as JobRequirementProfile,
      ]);
      vi.mocked(intakeApi.listCandidateProfiles).mockResolvedValue([{ _id: 'cv-1', label: 'CV của Mai' } as CandidateProfile]);
      vi.mocked(interviewApi.fetchSetupSuggestion).mockResolvedValue({
        jobTitle: 'Junior Frontend', roleId: 'r1', levelId: 'l1', technologyIds: ['t1'], missingInCvTechnologyIds: [],
      } as unknown as Awaited<ReturnType<typeof interviewApi.fetchSetupSuggestion>>);
      const onChangeDocuments = renderCarried();

      const banner = await screen.findByTestId('carried-documents');
      await waitFor(() => expect(banner).toHaveTextContent('JD: Junior Frontend'));
      expect(banner).toHaveTextContent('CV: CV của Mai');
      expect(screen.getByRole('link', { name: 'Quay lại sửa CV' })).toHaveAttribute('href', '/fit/fa-1');
      expect(screen.queryByText('Bước 1 — Tải Job Description (JD)')).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Chọn JD / CV khác' }));
      expect(onChangeDocuments).toHaveBeenCalledOnce();

      const start = screen.getByRole('button', { name: 'Bắt đầu phỏng vấn' });
      await waitFor(() => expect(start).toBeEnabled());
      await user.click(start);
      expect(await screen.findByText('Interview session opened')).toBeInTheDocument();
      expect(interviewApi.setupInterview).toHaveBeenCalledWith(
        expect.objectContaining({ fitAssessmentId: 'fa-1', mode: 'GAP_FOCUSED', jobPosition: 'r1', level: 'l1', techStacks: ['t1'] })
      );
      expect(fitApi.create).not.toHaveBeenCalled();
    });

    it('không mở được đối chiếu → về bước 1 kèm thông báo', async () => {
      vi.mocked(fitApi.getById).mockRejectedValue(new Error('404'));
      renderCarried();
      expect(await screen.findByText('Bước 1 — Tải Job Description (JD)')).toBeInTheDocument();
      expect(screen.getByText(/Không mở lại được JD và CV vừa đối chiếu/)).toBeInTheDocument();
      expect(screen.queryByTestId('carried-documents')).not.toBeInTheDocument();
    });
  });

  it('switches to manual setup and validates required fields', async () => {
    const user = userEvent.setup();
    renderForm();

    await screen.findByText('Bước 1 — Tải Job Description (JD)');
    await user.click(screen.getByRole('button', { name: /Bỏ qua, chọn thủ công/i }));

    await waitFor(() => {
      expect(screen.queryByText('Đang tải cấu hình hệ thống...')).not.toBeInTheDocument();
    });

    expect(screen.getByText('Chức danh ứng tuyển')).toBeInTheDocument();
    expect(screen.getByText('Trình độ chuyên môn')).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Bắt Đầu Phỏng Vấn Ngay/i });
    await user.click(submitBtn);

    expect(await screen.findByText('Vui lòng chọn chức danh')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng chọn cấp độ')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/Chức danh ứng tuyển/i), 'r1');
    await user.click(screen.getByLabelText('Junior'));
    await user.click(submitBtn);

    expect(await screen.findByText('Vui lòng chọn ít nhất một công nghệ (Tech Stack).')).toBeInTheDocument();
  });

  it('uploads a JD file and moves to the extraction review step', async () => {
    const user = userEvent.setup();
    vi.mocked(intakeApi.createJobProfile).mockResolvedValue({
      _id: 'jd-1',
      userId: 'u1',
      label: 'JD',
      sourceHash: 'hash',
      sourceFormat: 'PDF',
      parseQuality: { charCount: 1000, hasTextLayer: true, interleavingScore: 0, languageDetected: 'VI', confidence: 0.9, warnings: [] },
      roleId: null,
      levelId: null,
      domain: null,
      employmentType: null,
      location: null,
      requirements: [
        { id: 'req-1', rawLabel: '3 năm React', skillIds: [], necessity: 'MUST', minYears: 3, weight: 0.8, category: 'TECH' },
      ],
      responsibilities: [],
      benefits: [],
      unmappedTerms: [],
      extractorVersion: 'v1',
      extractionMode: 'AI',
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    renderForm();
    await screen.findByText('Bước 1 — Tải Job Description (JD)');

    const fileInput = document.getElementById('document-dropzone-file-input') as HTMLInputElement;
    const file = new File(['mock jd content'], 'jd.pdf', { type: 'application/pdf' });
    await user.upload(fileInput, file);

    await user.click(screen.getByRole('button', { name: /Phân tích tài liệu/i }));

    expect(await screen.findByText(/Đã trích xuất/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('3 năm React')).toBeInTheDocument();
  });
});
