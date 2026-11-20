// Tác dụng: Danh sách system prompt và các phiên bản.
import React from 'react';
import type { SystemPrompt } from '../types';

interface SystemPromptListProps {
  prompts: SystemPrompt[];
  loading: boolean;
  onViewPrompt: (prompt: SystemPrompt) => void;
  onPublishPrompt: (id: string) => void;
  onRollbackPrompt: (id: string) => void;
}

export const SystemPromptList: React.FC<SystemPromptListProps> = ({
  prompts,
  loading,
  onViewPrompt,
  onPublishPrompt,
  onRollbackPrompt
}) => {
  if (loading) {
    return <div className="text-center py-8 text-fg-muted">Loading prompts...</div>;
  }

  if (prompts.length === 0) {
    return <div className="text-center py-8 text-fg-muted">No prompts found matching the criteria.</div>;
  }

  return (
    <div className="bg-surface rounded-lg shadow-sm border border-line overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-surface-2 border-b border-line text-fg-soft">
            <th className="py-3 px-4 text-sm font-medium">Prompt Key</th>
            <th className="py-3 px-4 text-sm font-medium">Type</th>
            <th className="py-3 px-4 text-sm font-medium">Lang</th>
            <th className="py-3 px-4 text-sm font-medium">Version</th>
            <th className="py-3 px-4 text-sm font-medium">Status</th>
            <th className="py-3 px-4 text-sm font-medium">Updated At</th>
            <th className="py-3 px-4 text-sm font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {prompts.map((prompt) => (
            <tr key={prompt._id} className="hover:bg-surface-2 transition-colors">
              <td className="py-3 px-4 text-sm font-medium text-fg">{prompt.promptKey}</td>
              <td className="py-3 px-4 text-sm text-fg-muted">{prompt.type}</td>
              <td className="py-3 px-4 text-sm text-fg-muted">{prompt.language}</td>
              <td className="py-3 px-4 text-sm text-fg-muted">v{prompt.version}</td>
              <td className="py-3 px-4 text-sm">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                  ${prompt.status === 'PUBLISHED' ? 'bg-green-500/15 text-green-700' : 
                    prompt.status === 'DRAFT' ? 'bg-yellow-500/15 text-yellow-700' : 
                    'bg-surface-3 text-fg'}`}
                >
                  {prompt.status}
                </span>
              </td>
              <td className="py-3 px-4 text-sm text-fg-muted">
                {prompt.updatedAt && !isNaN(new Date(prompt.updatedAt).getTime()) 
                  ? new Date(prompt.updatedAt).toLocaleDateString() 
                  : 'N/A'}
              </td>
              <td className="py-3 px-4 text-sm">
                <div className="flex gap-2">
                  <button 
                    onClick={() => onViewPrompt(prompt)}
                    className="text-primary-600 hover:text-primary-700 font-medium"
                  >
                    View/Edit
                  </button>
                  {prompt.status === 'DRAFT' && (
                    <button 
                      onClick={() => onPublishPrompt(prompt._id)}
                      className="text-green-700 hover:text-green-700 font-medium"
                    >
                      Publish
                    </button>
                  )}
                  {prompt.status === 'PUBLISHED' && prompt.version > 1 && (
                    <button 
                      onClick={() => onRollbackPrompt(prompt._id)}
                      className="text-orange-700 hover:text-orange-700 font-medium"
                    >
                      Rollback
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
