// Tác dụng: Kiểm thử bước 3 "Trải nghiệm phỏng vấn": công nghệ gợi ý từ JD, CV đã có xếp trước,
//   công nghệ JD cần mà CV chưa có được ghi nhãn "CV chưa có" (TECH-2).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Step3ModeAndStart } from './Step3ModeAndStart';
import { interviewApi } from '../../../services/api/interviewApi';
import type { UseFitFlowReturn } from '../useFitFlow';

vi.mock('../../../services/api/interviewApi', () => ({
  interviewApi: {
    fetchRoles: vi.fn(),
    fetchLevels: vi.fn(),
    fetchTechnologies: vi.fn(),
    fetchSetupSuggestion: vi.fn(),
    setupInterview: vi.fn(),
  },
}));

const flow = {
  fitAssessment: { _id: 'fit-1', recommendedMode: 'CALIBRATED' },
  mode: 'CALIBRATED',
  setMode: vi.fn(),
} as unknown as UseFitFlowReturn;

describe('Step3ModeAndStart', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.mocked(interviewApi.fetchRoles).mockResolvedValue([{ _id: 'r1', code: 'FS', name: 'Fullstack Developer' }]);
    vi.mocked(interviewApi.fetchLevels).mockResolvedValue([{ _id: 'l1', code: 'JUNIOR', name: 'Junior' }]);
    // Thu tu danh muc: NestJS truoc React, Vue khong duoc goi y.
    vi.mocked(interviewApi.fetchTechnologies).mockResolvedValue([
      { _id: 'nest', code: 'NESTJS', name: 'NestJS' },
      { _id: 'vue', code: 'VUEJS', name: 'Vue.js' },
      { _id: 'react', code: 'REACT', name: 'React' },
    ]);
    vi.mocked(interviewApi.fetchSetupSuggestion).mockResolvedValue({
      roleId: 'r1',
      levelId: 'l1',
      technologyIds: ['react', 'nest'],
      missingInCvTechnologyIds: ['nest'],
      recommendedMode: 'CALIBRATED',
      jobTitle: 'Fullstack Developer',
    });
  });

  it('xếp công nghệ CV đã có lên trước và ghi "CV chưa có" cho công nghệ CV thiếu', async () => {
    render(
      <MemoryRouter>
        <Step3ModeAndStart flow={flow} />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByTestId('tech-missing-in-cv')).toBeTruthy());
    const names = ['React', 'NestJS', 'Vue.js'];
    const buttons = screen
      .getAllByRole('button')
      .filter((button) => names.some((name) => button.textContent?.startsWith(name)));
    expect(buttons.map((button) => button.textContent)).toEqual(['React', 'NestJSCV chưa có', 'Vue.js']);
    expect(screen.getAllByTestId('tech-missing-in-cv')).toHaveLength(1);
    expect(screen.queryByTestId('uses-edited-cv')).toBeNull();
  });

  it('báo câu hỏi dựa trên CV đã sửa khi server dùng bản CV theo JD (MATCH-4)', async () => {
    vi.mocked(interviewApi.fetchSetupSuggestion).mockResolvedValue({
      roleId: 'r1',
      levelId: 'l1',
      technologyIds: ['react'],
      usesEditedCv: true,
      recommendedMode: 'TARGET',
      jobTitle: null,
    });
    render(
      <MemoryRouter>
        <Step3ModeAndStart flow={flow} />
      </MemoryRouter>
    );
    expect(await screen.findByTestId('uses-edited-cv')).toHaveTextContent('CV bạn đã sửa');
  });
});
