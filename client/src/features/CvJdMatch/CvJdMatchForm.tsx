// Tác dụng: Stepper "Đối chiếu CV & JD" (/fit): tải JD → tải CV → tính độ phù hợp rồi mở màn hình đối chiếu /fit/:id.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được dùng bởi: pages/CvJdMatchPage.tsx (route /fit).
 * Dùng lại nguyên `useFitFlow` + Step1UploadJd + Step2UploadCv của features/InterviewSetup (cùng API intake/fit
 * với /setup). Khác /setup ở chỗ: tính Fit xong KHÔNG sang bước chọn chế độ mà chuyển hẳn sang /fit/:id
 * (CvJdWorkspacePage): đối chiếu từng yêu cầu và sửa CV ngay trên một trang (MATCH-2).
 */
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFitFlow } from '../InterviewSetup/useFitFlow';
import { StepIndicator } from '../InterviewSetup/components/StepIndicator';
import { Step1UploadJd } from '../InterviewSetup/steps/Step1UploadJd';
import { Step2UploadCv } from '../InterviewSetup/steps/Step2UploadCv';
import { useT, type MessageKey } from '../../i18n/translate';

const STEP_TITLE_KEYS: MessageKey[] = ['match.step.jd', 'match.step.cv', 'match.step.report'];

export const CvJdMatchForm: React.FC = () => {
  const flow = useFitFlow();
  const navigate = useNavigate();
  const { t } = useT();
  const assessmentId = flow.fitAssessment?._id;

  // Có kết quả Fit thì mở màn hình đối chiếu (replace: bấm Back không quay lại stepper đã xong).
  useEffect(() => {
    if (assessmentId) navigate(`/fit/${assessmentId}`, { replace: true });
  }, [assessmentId, navigate]);

  return (
    <div className="max-w-3xl mx-auto p-8 sm:p-10 bg-surface/80 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-line relative overflow-hidden">
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-primary-200 to-transparent" />

      <div className="mb-8">
        <h2 className="text-2xl font-extrabold text-fg tracking-tight">{t('match.form.title')}</h2>
        <p className="text-fg-muted mt-2 font-medium">{t('match.form.subtitle')}</p>
      </div>

      <StepIndicator titles={STEP_TITLE_KEYS.map((key) => t(key))} current={flow.step} />

      {flow.step === 1 && <Step1UploadJd flow={flow} />}
      {flow.step === 2 && <Step2UploadCv flow={flow} />}
      {flow.step === 3 && (
        <div className="flex flex-col items-center justify-center py-16">
          <div className="w-12 h-12 rounded-full border-4 border-primary-400/30 border-t-primary-600 animate-spin" />
          <p className="text-fg-muted font-medium mt-4">{t('match.form.opening')}</p>
        </div>
      )}
    </div>
  );
};
