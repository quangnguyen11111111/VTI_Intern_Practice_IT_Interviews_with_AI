// Tác dụng: Kiểm thử ô đồng ý xử lý CV ở bước 2 (PRIVACY-1): lời đồng ý nêu Google Gemini và có link tới chính sách
//   (mở tab mới); bấm link không tự tick đồng ý; tick ô thì gọi API đồng ý.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Step2UploadCv } from './Step2UploadCv';
import { setCvConsent } from '../../../auth/apiClient';
import { useAuthStore } from '../../../auth/authStore';
import { useLanguageStore } from '../../../i18n/languageStore';
import type { User } from '../../../auth/types';
import type { UseFitFlowReturn } from '../useFitFlow';

vi.mock('../../../auth/apiClient', () => ({ setCvConsent: vi.fn() }));

const user = {
  id: 'u1',
  email: 'candidate@example.com',
  fullName: 'Candidate',
  role: 'CANDIDATE',
  status: 'ACTIVE',
  cvConsentAt: null,
  createdAt: '2026-12-01T00:00:00.000Z',
} as unknown as User;

const flow = {
  candidateProfile: null,
  savedCandidateProfiles: [],
  isSubmitting: false,
  error: null,
  submitCvFile: vi.fn(),
  submitCvText: vi.fn(),
  selectSavedCandidateProfile: vi.fn(),
  confirmCvSkills: vi.fn(),
  computeFitAssessment: vi.fn(),
} as unknown as UseFitFlowReturn;

const renderStep = () =>
  render(
    <MemoryRouter>
      <Step2UploadCv flow={flow} />
    </MemoryRouter>
  );

describe('Step2UploadCv – đồng ý xử lý CV', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    act(() => {
      useLanguageStore.getState().setLang('vi');
      useAuthStore.setState({ user });
    });
  });
  afterEach(() => cleanup());

  it('lời đồng ý nêu Google Gemini và có link chính sách mở tab mới', () => {
    renderStep();
    expect(screen.getByText(/gửi tới Google Gemini/)).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Chính sách quyền riêng tư' });
    expect(link.getAttribute('href')).toBe('/privacy');
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('bấm link chính sách không tự tick ô đồng ý', () => {
    renderStep();
    const link = screen.getByRole('link', { name: 'Chính sách quyền riêng tư' });
    // Chặn điều hướng thật trong jsdom; vẫn kiểm được hành vi của label.
    link.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(link);
    expect(setCvConsent).not.toHaveBeenCalled();
    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
  });

  it('tick ô đồng ý thì gọi API đồng ý', async () => {
    vi.mocked(setCvConsent).mockResolvedValue({ ...user, cvConsentAt: '2026-12-16T00:00:00.000Z' });
    renderStep();
    fireEvent.click(screen.getByRole('checkbox'));
    await waitFor(() => expect(setCvConsent).toHaveBeenCalledWith(true));
  });
});
