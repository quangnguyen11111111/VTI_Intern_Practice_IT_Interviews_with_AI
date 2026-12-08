// Tác dụng: Tab chuẩn bị phỏng vấn thủ công (tự chọn vị trí, cấp độ, công nghệ).
import React from 'react';
import { useFormContext, Controller } from 'react-hook-form';
import type { BaseEntity } from '../../../services/api/interviewApi';
import type { ManualSetupFormData } from '../types';
import { useT } from '../../../i18n/translate';

interface ManualSetupTabProps {
  isLoading: boolean;
  roles: BaseEntity[];
  levels: BaseEntity[];
  technologies: BaseEntity[];
  onSubmit: (data: ManualSetupFormData) => void;
}

export const ManualSetupTab: React.FC<ManualSetupTabProps> = ({
  isLoading,
  roles,
  levels,
  technologies,
  onSubmit,
}) => {
  const form = useFormContext<ManualSetupFormData>();
  const { t, tKey } = useT();

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 animate-in fade-in duration-300">
      
      {/* Job Position (Role) */}
      <div className="group">
        <label htmlFor="jobPosition" className="block text-sm font-bold text-fg-soft mb-2 uppercase tracking-wider">
          {t('setup.manual.position')}
        </label>
        <div className="relative">
          <select
            id="jobPosition"
            {...form.register('jobPosition', { required: 'setup.manual.positionRequired' })}
            className="w-full px-5 py-4 rounded-2xl border-2 border-line bg-surface-2 hover:bg-surface-3/50 focus:bg-surface text-fg-soft font-medium focus:ring-4 focus:ring-primary-500/10 focus:border-primary-500 transition-all shadow-sm outline-none appearance-none cursor-pointer"
            disabled={isLoading}
          >
            <option value="" disabled className="text-fg-subtle">{t('setup.manual.positionPlaceholder')}</option>
            {roles?.map((role) => (
              <option key={role._id} value={role._id}>
                {role.name}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-5 text-fg-subtle group-hover:text-primary-600 transition-colors">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l4-4 4 4m0 6l-4 4-4-4" /></svg>
          </div>
        </div>
        {form.formState.errors.jobPosition && (
          <p className="mt-2 text-sm text-red-600 font-medium flex items-center gap-1">
            <span className="w-1 h-1 rounded-full bg-red-500"></span> {tKey(form.formState.errors.jobPosition.message)}
          </p>
        )}
      </div>

      {/* Level */}
      <div>
        <label className="block text-sm font-bold text-fg-soft mb-3 uppercase tracking-wider">
          {t('setup.manual.level')}
        </label>
        <Controller
          name="level"
          control={form.control}
          rules={{ required: 'setup.manual.levelRequired' }}
          render={({ field }) => (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {levels?.length > 0 ? levels.map((level) => {
                const isSelected = field.value === level._id;
                return (
                  <label 
                    key={level._id} 
                    className={`relative flex items-center justify-center p-4 rounded-2xl cursor-pointer transition-all duration-200 border-2 ${
                      isSelected 
                        ? 'border-primary-600 bg-primary-500/15 shadow-[0_0_0_4px_rgba(200,121,44,0.15)]' 
                        : 'border-line bg-surface hover:border-primary-400/60 hover:bg-surface-2 shadow-sm'
                    }`}
                  >
                    <input
                      type="radio"
                      name={field.name}
                      value={level._id}
                      checked={isSelected}
                      onChange={() => field.onChange(level._id)}
                      className="sr-only"
                      disabled={isLoading}
                    />
                    <div className="text-center">
                      <span className={`block font-bold ${isSelected ? 'text-primary-700' : 'text-fg-muted'}`}>
                        {level.name}
                      </span>
                    </div>
                    
                    {/* Check icon indicator */}
                    {isSelected && (
                      <div className="absolute top-2 right-2 text-primary-600">
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                      </div>
                    )}
                  </label>
                );
              }) : (
                <p className="text-sm text-fg-subtle italic">{t('setup.manual.levelEmpty')}</p>
              )}
            </div>
          )}
        />
        {form.formState.errors.level && (
          <p className="mt-2 text-sm text-red-600 font-medium flex items-center gap-1">
            <span className="w-1 h-1 rounded-full bg-red-500"></span> {tKey(form.formState.errors.level.message)}
          </p>
        )}
      </div>

      {/* Tech Stacks */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <label className="block text-sm font-bold text-fg-soft uppercase tracking-wider">
            {t('setup.manual.tech')}
          </label>
          <span className="text-xs font-medium px-2 py-1 bg-surface-3 text-fg-muted rounded-md">{t('setup.manual.multiSelect')}</span>
        </div>
        
        <Controller
          name="techStacks"
          control={form.control}
          render={({ field }) => (
            <div className="p-5 border-2 border-line rounded-2xl bg-surface-2/50 min-h-[120px]">
              {technologies?.length > 0 ? (
                <div className="flex flex-wrap gap-2.5">
                  {technologies.map((tech) => {
                    const isSelected = field.value.includes(tech._id);
                    return (
                      <button
                        key={tech._id}
                        type="button"
                        onClick={() => {
                          const newValue = isSelected
                            ? field.value.filter((id: string) => id !== tech._id)
                            : [...field.value, tech._id];
                          field.onChange(newValue);
                        }}
                        disabled={isLoading}
                        className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 border-2 ${
                          isSelected 
                            ? 'bg-primary-600 text-white border-primary-600 shadow-md shadow-forest-900/10 scale-105' 
                            : 'bg-surface text-fg-muted border-line hover:border-primary-400 hover:text-primary-600 shadow-sm'
                        }`}
                      >
                        {tech.name}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-fg-subtle space-y-2 py-4">
                  <svg className="w-8 h-8 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>
                  <p className="text-sm font-medium">{t('setup.manual.pickPositionFirst')}</p>
                </div>
              )}
            </div>
          )}
        />
      </div>

      {/* Submit action */}
      <div className="pt-8 mt-4">
        <button
          type="submit"
          disabled={isLoading}
          className={`relative w-full flex justify-center items-center px-8 py-4 rounded-2xl text-lg font-bold text-white transition-all overflow-hidden group ${
            isLoading 
              ? 'bg-forest-400 cursor-not-allowed' 
              : 'bg-primary-600 hover:bg-primary-700 shadow-xl shadow-forest-900/10 hover:shadow-forest-900/10 hover:-translate-y-0.5'
          }`}
        >
          {!isLoading && (
            <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]"></div>
          )}
          
          {isLoading ? (
            <>
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              {t('setup.manual.starting')}
            </>
          ) : (
            <>
              {t('setup.manual.start')}
              <svg className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
            </>
          )}
        </button>
      </div>
    </form>
  );
};
