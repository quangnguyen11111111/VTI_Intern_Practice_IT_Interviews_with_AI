// Tác dụng: Kiểm thử stepper "Đối chiếu CV & JD": 3 bước JD → CV → báo cáo, tính Fit xong thì mở /fit/:id.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CvJdMatchForm } from './CvJdMatchForm';
import { intakeApi } from '../../services/api/intakeApi';

vi.mock('../../services/api/intakeApi', () => ({
  intakeApi: {
    listJobProfiles: vi.fn(),
    listCandidateProfiles: vi.fn(),
    createJobProfile: vi.fn(),
    createCandidateProfile: vi.fn(),
    updateJobProfile: vi.fn(),
    updateCandidateProfile: vi.fn(),
  },
}));

vi.mock('../../services/api/fitApi', () => ({
  fitApi: { create: vi.fn() },
}));

const renderForm = () =>
  render(
    <MemoryRouter initialEntries={['/fit']}>
      <Routes>
        <Route path="/fit" element={<CvJdMatchForm />} />
        <Route path="/fit/:id" element={<div>Fit report page</div>} />
      </Routes>
    </MemoryRouter>
  );

describe('CvJdMatchForm', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.mocked(intakeApi.listJobProfiles).mockResolvedValue([]);
    vi.mocked(intakeApi.listCandidateProfiles).mockResolvedValue([]);
  });

  it('starts at the JD upload step and shows JD → CV → report', async () => {
    renderForm();

    expect(await screen.findByText('Bước 1 — Tải Job Description (JD)')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '1Tải JD',
      '2Tải CV',
      '3Đối chiếu & sửa CV',
    ]);
    // Không có bước chọn chế độ / bắt đầu phỏng vấn ở trang này.
    expect(screen.queryByText('Chọn chế độ & bắt đầu')).not.toBeInTheDocument();
  });
});
