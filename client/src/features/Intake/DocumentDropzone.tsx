// Tác dụng: Ô kéo-thả để tải file JD/CV (PDF/DOCX) hoặc chọn file đã lưu.
import React, { useRef, useState } from 'react';
import { ParseQualityBanner } from './ParseQualityBanner';
import type { IParseQuality } from '../../types/intake';

export interface SavedDocumentOption {
  id: string;
  label: string;
  updatedAt: string;
}

type SourceTab = 'FILE' | 'TEXT' | 'SAVED';

interface DocumentDropzoneProps {
  title: string;
  description: string;
  accept?: string;
  savedOptions: SavedDocumentOption[];
  isLoading: boolean;
  error?: string | null;
  parseQuality?: IParseQuality | null;
  onSubmitFile: (file: File, label?: string) => void;
  onSubmitText: (text: string, label?: string) => void;
  onSelectSaved: (id: string) => void;
  extraNotice?: React.ReactNode;
  submitDisabled?: boolean;
  submitDisabledReason?: string;
}

const TAB_LABEL: Record<SourceTab, string> = {
  FILE: 'Tải file',
  TEXT: 'Dán văn bản',
  SAVED: 'Bản đã lưu',
};

export const DocumentDropzone: React.FC<DocumentDropzoneProps> = ({
  title,
  description,
  accept = '.pdf,.docx',
  savedOptions,
  isLoading,
  error,
  parseQuality,
  onSubmitFile,
  onSubmitText,
  onSelectSaved,
  extraNotice,
  submitDisabled = false,
  submitDisabledReason,
}) => {
  const availableTabs: SourceTab[] = savedOptions.length > 0 ? ['FILE', 'TEXT', 'SAVED'] : ['FILE', 'TEXT'];
  const [activeTab, setActiveTab] = useState<SourceTab>('FILE');
  const [file, setFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [selectedSavedId, setSelectedSavedId] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setFile(event.target.files?.[0] ?? null);
  };

  const handleSubmit = () => {
    if (submitDisabled) return;
    if (activeTab === 'FILE' && file) {
      onSubmitFile(file);
      return;
    }
    if (activeTab === 'TEXT' && pastedText.trim().length >= 50) {
      onSubmitText(pastedText.trim());
      return;
    }
    if (activeTab === 'SAVED' && selectedSavedId) {
      onSelectSaved(selectedSavedId);
    }
  };

  const canSubmit =
    !isLoading &&
    !submitDisabled &&
    ((activeTab === 'FILE' && !!file) ||
      (activeTab === 'TEXT' && pastedText.trim().length >= 50) ||
      (activeTab === 'SAVED' && !!selectedSavedId));

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-fg">{title}</h3>
        <p className="mt-1 text-sm text-fg-muted">{description}</p>
      </div>

      <div className="inline-flex bg-surface-3 p-1.5 rounded-2xl">
        {availableTabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeTab === tab ? 'bg-surface text-primary-700 shadow-sm' : 'text-fg-muted hover:text-fg-soft'
            }`}
          >
            {TAB_LABEL[tab]}
          </button>
        ))}
      </div>

      {activeTab === 'FILE' && (
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept={accept}
            onChange={handleFileChange}
            className="sr-only"
            id="document-dropzone-file-input"
          />
          <label
            htmlFor="document-dropzone-file-input"
            className={`flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-2xl cursor-pointer transition-all ${
              file ? 'border-primary-500 bg-primary-500/15' : 'border-line-strong bg-surface-2 hover:bg-surface-3 hover:border-primary-400'
            }`}
          >
            {file ? (
              <>
                <svg className="w-10 h-10 mb-2 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p className="text-sm font-semibold text-primary-700">{file.name}</p>
                <p className="text-xs text-primary-600 mt-1">Click để chọn file khác</p>
              </>
            ) : (
              <>
                <svg className="w-9 h-9 mb-2 text-fg-subtle" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <p className="text-sm text-fg-muted font-medium">
                  <span className="font-bold text-primary-600">Click để tải lên</span> hoặc kéo thả file vào đây
                </p>
                <p className="text-xs text-fg-muted mt-1">Hỗ trợ PDF, DOCX</p>
              </>
            )}
          </label>
        </div>
      )}

      {activeTab === 'TEXT' && (
        <div>
          <textarea
            rows={8}
            value={pastedText}
            onChange={(event) => setPastedText(event.target.value)}
            placeholder="Dán nội dung văn bản vào đây (tối thiểu 50 ký tự)..."
            className="w-full px-4 py-3 rounded-2xl border-2 border-line bg-surface-2 focus:bg-surface text-fg-soft focus:ring-4 focus:ring-primary-500/10 focus:border-primary-500 transition-all outline-none resize-none"
          />
          <p className="mt-1.5 text-xs text-fg-subtle">{pastedText.trim().length}/50 ký tự tối thiểu</p>
        </div>
      )}

      {activeTab === 'SAVED' && (
        <div className="space-y-2 max-h-56 overflow-y-auto">
          {savedOptions.map((option) => (
            <label
              key={option.id}
              className={`flex items-center justify-between p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                selectedSavedId === option.id
                  ? 'border-primary-600 bg-primary-500/15'
                  : 'border-line bg-surface hover:border-primary-400/60'
              }`}
            >
              <div>
                <input
                  type="radio"
                  className="sr-only"
                  checked={selectedSavedId === option.id}
                  onChange={() => setSelectedSavedId(option.id)}
                />
                <p className="font-semibold text-fg-soft">{option.label}</p>
                <p className="text-xs text-fg-subtle">Cập nhật: {new Date(option.updatedAt).toLocaleString('vi-VN')}</p>
              </div>
              {selectedSavedId === option.id && (
                <svg className="w-5 h-5 text-primary-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              )}
            </label>
          ))}
        </div>
      )}

      {parseQuality && <ParseQualityBanner parseQuality={parseQuality} />}

      {error && (
        <div className="p-4 bg-red-500/15 border border-red-400/40 rounded-2xl text-red-700 font-medium">{error}</div>
      )}

      {extraNotice}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={!canSubmit}
        className={`w-full flex justify-center items-center px-6 py-3.5 rounded-2xl text-base font-bold text-white transition-all ${
          !canSubmit ? 'bg-forest-400 cursor-not-allowed' : 'bg-primary-600 hover:bg-primary-700 shadow-lg shadow-forest-900/10'
        }`}
      >
        {isLoading ? (
          <>
            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            Đang phân tích...
          </>
        ) : activeTab === 'SAVED' ? (
          'Dùng bản đã chọn'
        ) : (
          'Phân tích tài liệu'
        )}
      </button>
      {submitDisabled && submitDisabledReason && (
        <p className="text-sm text-amber-700 font-medium text-center">{submitDisabledReason}</p>
      )}
    </div>
  );
};
