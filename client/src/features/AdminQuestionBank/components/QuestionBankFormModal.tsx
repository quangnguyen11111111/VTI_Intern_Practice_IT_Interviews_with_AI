// Tác dụng: Hộp thoại thêm/sửa câu hỏi (nội dung song ngữ, ý chính, câu hỏi nối tiếp).
import React, { useState } from 'react';
import type { ExpectedKeyPoint, FollowUp, McqOption, QuestionBankFormValues, QuestionBankItem } from '../types';
import { QUESTION_BANK_TYPES, emptyFormValues, toFormValues } from '../types';
import type { TaxonomyOption } from '../hooks/useTaxonomyOptions';
import { useT } from '../../../i18n/translate';

interface QuestionBankFormModalProps {
  isOpen: boolean;
  item: QuestionBankItem | null;
  roles: TaxonomyOption[];
  levels: TaxonomyOption[];
  technologies: TaxonomyOption[];
  skills: TaxonomyOption[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: QuestionBankFormValues) => void;
}

const inputClass =
  'w-full border border-line rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25';

const multiSelectClass = `${inputClass} h-28`;

const keyPointWeightSum = (points: ExpectedKeyPoint[]) => points.reduce((sum, p) => sum + (p.weight || 0), 0);

export const QuestionBankFormModal: React.FC<QuestionBankFormModalProps> = ({
  isOpen,
  item,
  roles,
  levels,
  technologies,
  skills,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const { t } = useT();
  const [values, setValues] = useState<QuestionBankFormValues>(() => (item ? toFormValues(item) : emptyFormValues()));

  if (!isOpen) return null;

  const selectedIds = (select: HTMLSelectElement) => Array.from(select.selectedOptions).map((o) => o.value);

  const addKeyPoint = () =>
    setValues((v) => ({
      ...v,
      expectedKeyPoints: [
        ...v.expectedKeyPoints,
        { label: { en: '', vi: '' }, weight: 0, required: true, aliases: [], skillId: null },
      ],
    }));

  const updateKeyPoint = (index: number, patch: Partial<ExpectedKeyPoint>) =>
    setValues((v) => ({
      ...v,
      expectedKeyPoints: v.expectedKeyPoints.map((p, i) => (i === index ? { ...p, ...patch } : p)),
    }));

  const removeKeyPoint = (index: number) =>
    setValues((v) => ({ ...v, expectedKeyPoints: v.expectedKeyPoints.filter((_, i) => i !== index) }));

  const addFollowUp = () =>
    setValues((v) => ({
      ...v,
      followUps: [...v.followUps, { whenCoverageBelow: 0.5, text: { en: '', vi: '' } }],
    }));

  const updateFollowUp = (index: number, patch: Partial<FollowUp>) =>
    setValues((v) => ({ ...v, followUps: v.followUps.map((f, i) => (i === index ? { ...f, ...patch } : f)) }));

  const removeFollowUp = (index: number) =>
    setValues((v) => ({ ...v, followUps: v.followUps.filter((_, i) => i !== index) }));

  const addMcqOption = () =>
    setValues((v) => ({ ...v, mcqOptions: [...v.mcqOptions, { label: { en: '', vi: '' }, isCorrect: false }] }));

  const updateMcqOption = (index: number, patch: Partial<McqOption>) =>
    setValues((v) => ({ ...v, mcqOptions: v.mcqOptions.map((o, i) => (i === index ? { ...o, ...patch } : o)) }));

  const removeMcqOption = (index: number) =>
    setValues((v) => ({ ...v, mcqOptions: v.mcqOptions.filter((_, i) => i !== index) }));

  const weightSum = keyPointWeightSum(values.expectedKeyPoints);

  return (
    <div className="fixed inset-0 bg-black/40 flex items-start justify-center z-50 overflow-y-auto py-8">
      <div className="bg-surface rounded-lg shadow-xl w-full max-w-3xl mx-4 p-6">
        <h2 className="text-lg font-bold text-fg mb-4">
          {item ? t('admin.qb.editTitle', { code: item.code }) : t('admin.qb.createTitle')}
        </h2>

        <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-fg-muted">{t('admin.qb.col.contentEn')}</label>
              <textarea
                className={inputClass}
                rows={3}
                value={values.content.en}
                onChange={(e) => setValues((v) => ({ ...v, content: { ...v.content, en: e.target.value } }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted">{t('admin.qb.contentVi')}</label>
              <textarea
                className={inputClass}
                rows={3}
                value={values.content.vi}
                onChange={(e) => setValues((v) => ({ ...v, content: { ...v.content, vi: e.target.value } }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-semibold text-fg-muted">{t('admin.qb.type')}</label>
              <select
                className={inputClass}
                value={values.type}
                onChange={(e) => setValues((v) => ({ ...v, type: e.target.value as QuestionBankFormValues['type'] }))}
              >
                {QUESTION_BANK_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted">{t('admin.qb.difficulty')}</label>
              <input
                type="number"
                min={1}
                max={5}
                className={inputClass}
                value={values.difficulty}
                onChange={(e) => setValues((v) => ({ ...v, difficulty: Number(e.target.value) }))}
              />
            </div>
            <div className="col-span-2">
              <label className="text-xs font-semibold text-fg-muted">{t('admin.qb.estimatedSeconds')}</label>
              <input
                type="number"
                min={10}
                className={inputClass}
                value={values.estimatedSeconds}
                onChange={(e) => setValues((v) => ({ ...v, estimatedSeconds: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-fg-muted">{t('admin.qb.rolesMulti')}</label>
              <select
                multiple
                className={multiSelectClass}
                value={values.roleIds}
                onChange={(e) => setValues((v) => ({ ...v, roleIds: selectedIds(e.target) }))}
              >
                {roles.map((role) => (
                  <option key={role._id} value={role._id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted">{t('admin.level')}</label>
              <select
                multiple
                className={multiSelectClass}
                value={values.levelIds}
                onChange={(e) => setValues((v) => ({ ...v, levelIds: selectedIds(e.target) }))}
              >
                {levels.map((level) => (
                  <option key={level._id} value={level._id}>
                    {level.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted">{t('admin.technology')}</label>
              <select
                multiple
                className={multiSelectClass}
                value={values.technologyIds}
                onChange={(e) => setValues((v) => ({ ...v, technologyIds: selectedIds(e.target) }))}
              >
                {technologies.map((tech) => (
                  <option key={tech._id} value={tech._id}>
                    {tech.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted">{t('admin.skill')}</label>
              <select
                multiple
                className={multiSelectClass}
                value={values.skillIds}
                onChange={(e) => setValues((v) => ({ ...v, skillIds: selectedIds(e.target) }))}
              >
                {skills.map((skill) => (
                  <option key={skill._id} value={skill._id}>
                    {skill.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-fg-muted">{t('admin.qb.modelAnswerEn')}</label>
              <textarea
                className={inputClass}
                rows={3}
                value={values.modelAnswer.en}
                onChange={(e) => setValues((v) => ({ ...v, modelAnswer: { ...v.modelAnswer, en: e.target.value } }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted">{t('admin.qb.modelAnswerVi')}</label>
              <textarea
                className={inputClass}
                rows={3}
                value={values.modelAnswer.vi}
                onChange={(e) => setValues((v) => ({ ...v, modelAnswer: { ...v.modelAnswer, vi: e.target.value } }))}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-xs font-semibold text-fg-muted">
                {t('admin.qb.keyPoints', { sum: weightSum.toFixed(2) })}{' '}
                {Math.abs(weightSum - 1) > 0.01 && <span className="text-red-600">{t('admin.qb.keyPointsMustBeOne')}</span>}
              </label>
              <button
                type="button"
                onClick={addKeyPoint}
                className="px-2 py-1 text-xs font-medium text-primary-600 border border-primary-400/30 rounded-md hover:bg-primary-500/15"
              >
                {t('admin.qb.addKeyPoint')}
              </button>
            </div>
            <div className="space-y-2">
              {values.expectedKeyPoints.map((point, index) => (
                <div key={index} className="border border-line rounded-md p-3 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      className={inputClass}
                      placeholder={t('admin.qb.labelEn')}
                      value={point.label.en}
                      onChange={(e) => updateKeyPoint(index, { label: { ...point.label, en: e.target.value } })}
                    />
                    <input
                      className={inputClass}
                      placeholder={t('admin.qb.labelVi')}
                      value={point.label.vi}
                      onChange={(e) => updateKeyPoint(index, { label: { ...point.label, vi: e.target.value } })}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <input
                      type="number"
                      step={0.05}
                      min={0}
                      max={1}
                      className={inputClass}
                      placeholder={t('admin.qb.weight')}
                      value={point.weight}
                      onChange={(e) => updateKeyPoint(index, { weight: Number(e.target.value) })}
                    />
                    <input
                      className={inputClass}
                      placeholder={t('admin.qb.aliases')}
                      value={point.aliases.join(', ')}
                      onChange={(e) =>
                        updateKeyPoint(index, {
                          aliases: e.target.value
                            .split(',')
                            .map((a) => a.trim())
                            .filter(Boolean),
                        })
                      }
                    />
                    <label className="flex items-center gap-2 text-sm text-fg-muted">
                      <input
                        type="checkbox"
                        checked={point.required}
                        onChange={(e) => updateKeyPoint(index, { required: e.target.checked })}
                      />
                      {t('admin.qb.required')}
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeKeyPoint(index)}
                    className="text-xs font-medium text-red-700 hover:underline"
                  >
                    {t('admin.qb.removeKeyPoint')}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-xs font-semibold text-fg-muted">
                {t('admin.qb.followUps')}
              </label>
              <button
                type="button"
                onClick={addFollowUp}
                className="px-2 py-1 text-xs font-medium text-primary-600 border border-primary-400/30 rounded-md hover:bg-primary-500/15"
              >
                {t('admin.qb.addFollowUp')}
              </button>
            </div>
            <div className="space-y-2">
              {values.followUps.map((followUp, index) => (
                <div key={index} className="border border-line rounded-md p-3 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      className={inputClass}
                      placeholder={t('admin.qb.followUpEn')}
                      value={followUp.text.en}
                      onChange={(e) => updateFollowUp(index, { text: { ...followUp.text, en: e.target.value } })}
                    />
                    <input
                      className={inputClass}
                      placeholder={t('admin.qb.followUpVi')}
                      value={followUp.text.vi}
                      onChange={(e) => updateFollowUp(index, { text: { ...followUp.text, vi: e.target.value } })}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-fg-muted">{t('admin.qb.whenCoverageBelow')}</span>
                    <input
                      type="number"
                      step={0.05}
                      min={0}
                      max={1}
                      className={`${inputClass} w-24`}
                      value={followUp.whenCoverageBelow}
                      onChange={(e) => updateFollowUp(index, { whenCoverageBelow: Number(e.target.value) })}
                    />
                    <button
                      type="button"
                      onClick={() => removeFollowUp(index)}
                      className="text-xs font-medium text-red-700 hover:underline ml-auto"
                    >
                      {t('common.delete')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {values.type === 'MCQ' && (
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-semibold text-fg-muted">{t('admin.qb.mcqOptions')}</label>
                <button
                  type="button"
                  onClick={addMcqOption}
                  className="px-2 py-1 text-xs font-medium text-primary-600 border border-primary-400/30 rounded-md hover:bg-primary-500/15"
                >
                  {t('admin.qb.addOption')}
                </button>
              </div>
              <div className="space-y-2">
                {values.mcqOptions.map((option, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      className={inputClass}
                      placeholder={t('admin.qb.optionEn')}
                      value={option.label.en}
                      onChange={(e) => updateMcqOption(index, { label: { ...option.label, en: e.target.value } })}
                    />
                    <input
                      className={inputClass}
                      placeholder={t('admin.qb.optionVi')}
                      value={option.label.vi}
                      onChange={(e) => updateMcqOption(index, { label: { ...option.label, vi: e.target.value } })}
                    />
                    <label className="flex items-center gap-1 text-xs text-fg-muted whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={option.isCorrect}
                        onChange={(e) => updateMcqOption(index, { isCorrect: e.target.checked })}
                      />
                      {t('admin.qb.correct')}
                    </label>
                    <button
                      type="button"
                      onClick={() => removeMcqOption(index)}
                      className="text-xs font-medium text-red-700 hover:underline"
                    >
                      {t('common.delete')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-line">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-fg-muted border border-line rounded-md hover:bg-surface-2"
          >
            {t('common.cancel')}
          </button>
          <button
            onClick={() => onSubmit(values)}
            disabled={isSubmitting}
            className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 disabled:opacity-50"
          >
            {isSubmitting ? t('admin.saving') : t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
};
