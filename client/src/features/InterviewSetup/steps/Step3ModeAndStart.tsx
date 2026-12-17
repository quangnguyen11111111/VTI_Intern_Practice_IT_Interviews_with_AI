// Tác dụng: Bước 3 của "Trải nghiệm phỏng vấn": chọn chế độ luyện tập, xác nhận công nghệ và bắt đầu phỏng vấn
//   (không hiện báo cáo độ phù hợp, báo cáo nằm ở trang "Đối chiếu CV & JD").
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ModeSelector } from '../ModeSelector';
import { interviewApi, type BaseEntity } from '../../../services/api/interviewApi';
import type { UseFitFlowReturn } from '../useFitFlow';
import { useT } from '../../../i18n/translate';
import { describeError } from '../../../i18n/errorMessages';

interface Step3ModeAndStartProps {
  flow: UseFitFlowReturn;
}

export const Step3ModeAndStart: React.FC<Step3ModeAndStartProps> = ({ flow }) => {
  const { fitAssessment, mode, setMode } = flow;
  const navigate = useNavigate();
  const { t } = useT();

  const [roles, setRoles] = useState<BaseEntity[]>([]);
  const [levels, setLevels] = useState<BaseEntity[]>([]);
  const [technologies, setTechnologies] = useState<BaseEntity[]>([]);
  const [jobPosition, setJobPosition] = useState('');
  const [level, setLevel] = useState('');
  const [techStacks, setTechStacks] = useState<string[]>([]);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Cong nghe goi y tu JD, ap dung khi danh sach cong nghe cua chuc danh da tai xong.
  const [pendingTechIds, setPendingTechIds] = useState<string[] | null>(null);
  const [jobTitle, setJobTitle] = useState<string | null>(null);
  const [isSuggesting, setIsSuggesting] = useState(Boolean(fitAssessment?._id));
  const [hasSuggestion, setHasSuggestion] = useState(false);
  // TECH-2: thu tu goi y (cong nghe CV da co truoc) va cong nghe JD can ma CV chua co.
  const [suggestedOrder, setSuggestedOrder] = useState<string[]>([]);
  const [missingInCv, setMissingInCv] = useState<string[]>([]);
  const [usesEditedCv, setUsesEditedCv] = useState(false);
  const fitAssessmentId = fitAssessment?._id;

  useEffect(() => {
    (async () => {
      const [fetchedRoles, fetchedLevels] = await Promise.all([interviewApi.fetchRoles(), interviewApi.fetchLevels()]);
      setRoles(fetchedRoles);
      setLevels(fetchedLevels);
    })();
  }, []);

  useEffect(() => {
    if (!fitAssessmentId) return;
    let cancelled = false;
    (async () => {
      const suggestion = await interviewApi.fetchSetupSuggestion(fitAssessmentId);
      if (cancelled) return;
      setIsSuggesting(false);
      if (!suggestion) return;
      setJobTitle(suggestion.jobTitle);
      setHasSuggestion(Boolean(suggestion.roleId || suggestion.levelId || suggestion.technologyIds.length));
      setSuggestedOrder(suggestion.technologyIds);
      setMissingInCv(suggestion.missingInCvTechnologyIds ?? []);
      setUsesEditedCv(suggestion.usesEditedCv ?? false);
      // Chi dien san khi nguoi dung chua tu chon.
      if (suggestion.levelId) setLevel((prev) => prev || suggestion.levelId!);
      if (suggestion.roleId) {
        setPendingTechIds(suggestion.technologyIds);
        setJobPosition((prev) => prev || suggestion.roleId!);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fitAssessmentId]);

  useEffect(() => {
    (async () => {
      if (!jobPosition) {
        setTechnologies([]);
        setTechStacks([]);
        return;
      }
      const fetchedTechs = await interviewApi.fetchTechnologies(jobPosition);
      setTechnologies(fetchedTechs);
      setTechStacks((prev) => {
        const source = pendingTechIds && prev.length === 0 ? pendingTechIds : prev;
        return source.filter((id) => fetchedTechs.some((tech) => tech._id === id));
      });
      setPendingTechIds(null);
    })();
    // pendingTechIds chi dung mot lan khi chuc danh goi y duoc ap dung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobPosition]);

  if (!fitAssessment) return null;

  const canStart = Boolean(jobPosition && level && techStacks.length > 0 && !isStarting);
  // Cong nghe duoc goi y hien truoc theo thu tu server (CV da co -> CV chua co), phan con lai giu thu tu danh muc.
  const rank = (id: string) => {
    const index = suggestedOrder.indexOf(id);
    return index === -1 ? suggestedOrder.length : index;
  };
  const orderedTechnologies = [...technologies].sort((a, b) => rank(a._id) - rank(b._id));
  const showsMissing = technologies.some((tech) => missingInCv.includes(tech._id));

  const handleStart = async () => {
    setIsStarting(true);
    setError(null);
    try {
      const session = await interviewApi.setupInterview({
        jobPosition,
        level,
        techStacks,
        fitAssessmentId: fitAssessment._id,
        mode,
        // Trang nay khong hien bao cao Fit nen khong co buoc "da doc bao cao" (acknowledgedAt):
        // bao server bo qua cong kiem tra do (InterviewService.assertFitAssessmentAcknowledged).
        skipFitReport: true,
      });
      const id = (session as { _id?: string; id?: string })._id ?? (session as { id?: string }).id;
      if (!id) throw new Error(t('setup.error.noSessionId'));
      navigate(`/interview/${id}`);
    } catch (err) {
      setError(describeError(err, 'common.genericError'));
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div className="space-y-8">
      {usesEditedCv && (
        <p data-testid="uses-edited-cv" className="p-4 rounded-2xl border border-line bg-surface-2 text-sm text-fg-soft">
          {t('setup.start.usesEditedCv')}
        </p>
      )}
      <div>
        <h3 className="text-lg font-bold text-fg mb-3">{t('setup.start.modeTitle')}</h3>
        <ModeSelector value={mode} onChange={setMode} recommendedMode={fitAssessment.recommendedMode} />
        <p className="mt-3 text-xs text-fg-subtle">
          {t('setup.start.modeNote')}
        </p>
      </div>

      <div className="border-t border-line pt-6 space-y-6">
        <div>
          <h3 className="text-lg font-bold text-fg">{t('setup.start.techTitle')}</h3>
          <p className="mt-1 text-sm text-fg-muted" data-testid="setup-suggestion-hint">
            {isSuggesting
              ? t('setup.start.suggesting')
              : hasSuggestion
                ? jobTitle
                  ? t('setup.start.prefilledWithTitle', { title: jobTitle })
                  : t('setup.start.prefilled')
                : t('setup.start.pickManually')}
          </p>
        </div>

        <div>
          <label className="block text-sm font-bold text-fg-soft mb-2 uppercase tracking-wider">{t('setup.start.position')}</label>
          <select
            value={jobPosition}
            onChange={(event) => setJobPosition(event.target.value)}
            className="w-full px-5 py-3.5 rounded-2xl border-2 border-line bg-surface-2 text-fg-soft font-medium outline-none focus:border-primary-500"
          >
            <option value="" disabled>
              {t('setup.start.positionPlaceholder')}
            </option>
            {roles.map((role) => (
              <option key={role._id} value={role._id}>
                {role.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-bold text-fg-soft mb-3 uppercase tracking-wider">{t('setup.start.level')}</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {levels.map((levelOption) => (
              <label
                key={levelOption._id}
                className={`flex items-center justify-center p-3 rounded-xl cursor-pointer border-2 ${
                  level === levelOption._id ? 'border-primary-600 bg-primary-500/15' : 'border-line bg-surface hover:border-primary-400/60'
                }`}
              >
                <input type="radio" name="level" className="sr-only" checked={level === levelOption._id} onChange={() => setLevel(levelOption._id)} />
                <span className={`font-bold ${level === levelOption._id ? 'text-primary-700' : 'text-fg-muted'}`}>{levelOption.name}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-fg-soft mb-3 uppercase tracking-wider">{t('setup.start.tech')}</label>
          <div className="p-4 border-2 border-line rounded-2xl bg-surface-2/50 min-h-[80px]">
            {technologies.length > 0 ? (
              <div className="flex flex-wrap gap-2.5">
                {orderedTechnologies.map((tech) => {
                  const isSelected = techStacks.includes(tech._id);
                  const isMissing = missingInCv.includes(tech._id);
                  return (
                    <button
                      key={tech._id}
                      type="button"
                      data-testid={isMissing ? 'tech-missing-in-cv' : undefined}
                      onClick={() => setTechStacks((prev) => (isSelected ? prev.filter((id) => id !== tech._id) : [...prev, tech._id]))}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border-2 transition-all ${
                        isSelected ? 'bg-primary-600 text-white border-primary-600' : 'bg-surface text-fg-muted border-line hover:border-primary-400'
                      }`}
                    >
                      {tech.name}
                      {isMissing && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                            isSelected ? 'bg-white/20 text-white' : 'bg-amber-500/15 text-amber-700'
                          }`}
                        >
                          {t('setup.start.missingInCv')}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-fg-subtle italic">{t('setup.start.pickPositionFirst')}</p>
            )}
          </div>
          {showsMissing && <p className="mt-2 text-xs text-fg-subtle">{t('setup.start.missingInCvHint')}</p>}
        </div>
      </div>

      {error && <div className="p-4 bg-red-500/15 border border-red-400/40 rounded-2xl text-red-700 font-medium">{error}</div>}

      <button
        type="button"
        disabled={!canStart}
        onClick={() => void handleStart()}
        className={`w-full px-6 py-4 rounded-2xl text-lg font-bold text-white transition-all ${
          !canStart ? 'bg-forest-400 cursor-not-allowed' : 'bg-primary-600 hover:bg-primary-700 shadow-xl shadow-forest-900/10'
        }`}
      >
        {isStarting ? t('setup.start.starting') : t('setup.start.start')}
      </button>
    </div>
  );
};
