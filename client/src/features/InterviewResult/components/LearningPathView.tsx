// Tác dụng: Hiển thị lộ trình học gợi ý sau buổi phỏng vấn.
import React from 'react';
import type { InterviewSession } from '../../InterviewRoom/types';
import { translate } from '../../../i18n/translate';

interface Props {
  learningPath: InterviewSession['learningPath'];
  language: 'vi' | 'en';
}

export const LearningPathView: React.FC<Props> = ({ learningPath, language }) => {
  if (!learningPath || learningPath.length === 0) {
    return null;
  }

  const getPriorityColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case 'high': return 'bg-red-500/15 text-red-700 border-red-400/40';
      case 'medium': return 'bg-amber-500/15 text-amber-700 border-amber-400/40';
      case 'low': return 'bg-primary-500/15 text-primary-700 border-primary-400/30';
      default: return 'bg-surface-3 text-fg-soft border-line';
    }
  };

  const getPriorityLabel = (priority: string) => {
    switch (priority.toLowerCase()) {
      case 'high': return translate(language, 'result.learning.priority.high');
      case 'medium': return translate(language, 'result.learning.priority.medium');
      case 'low': return translate(language, 'result.learning.priority.low');
      default: return priority;
    }
  };

  return (
    <div className="bg-surface rounded-3xl p-6 shadow-sm border border-line">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-full bg-primary-500/15 flex items-center justify-center text-primary-600">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
        </div>
        <h3 className="text-xl font-bold text-fg">{translate(language, 'result.learning.title')}</h3>
      </div>

      <div className="space-y-4">
        {learningPath.map((item, idx) => (
          <div key={idx} className="flex gap-4 p-4 rounded-2xl bg-surface-2 border border-line hover:border-primary-400/30 transition-colors">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h4 className="font-bold text-fg text-lg">{item.topic[language] || item.topic.en}</h4>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-md border ${getPriorityColor(item.priority)}`}>
                  {translate(language, 'result.learning.priority', { level: getPriorityLabel(item.priority) })}
                </span>
              </div>
              <p className="text-fg-muted leading-relaxed">{item.suggestion[language] || item.suggestion.en}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
