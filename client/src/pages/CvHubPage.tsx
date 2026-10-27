import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCvHub } from '../features/CvHub/useCvHub';
import { DocumentDropzone } from '../features/Intake/DocumentDropzone';
import { skillRefId, skillRefLabel } from '../types/intake';

const SEVERITY_DOT: Record<string, string> = {
  HIGH: 'bg-rose-500',
  MEDIUM: 'bg-amber-500',
  LOW: 'bg-slate-400',
};

export const CvHubPage: React.FC = () => {
  const { profiles, isLoading, isUploading, isDeleting, error, uploadFile, uploadText, remove } = useCvHub();
  const [isUploadOpen, setIsUploadOpen] = useState(profiles.length === 0);

  const handleDelete = async (id: string, label: string) => {
    if (!window.confirm(`Xóa CV "${label}"? Hành động này không thể hoàn tác.`)) return;
    await remove(id);
  };

  return (
    <div className="w-full flex-grow py-8 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
      <nav className="flex mb-6 text-sm font-medium text-slate-500" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-indigo-600 transition-colors">
          Trang chủ
        </Link>
        <span className="mx-2 text-slate-300">/</span>
        <span className="text-slate-700 font-semibold">CV của tôi</span>
      </nav>

      <header className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">CV của tôi</h1>
          <p className="mt-2 text-lg text-slate-600">Quản lý các CV đã tải lên, hồ sơ kỹ năng và lịch sử lint CV.</p>
        </div>
        <button
          type="button"
          onClick={() => setIsUploadOpen((prev) => !prev)}
          className="flex-shrink-0 px-5 py-3 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all"
        >
          {isUploadOpen ? 'Đóng' : '+ Tải CV mới'}
        </button>
      </header>

      {error && <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 font-medium">{error}</div>}

      {isUploadOpen && (
        <div className="mb-8 p-6 sm:p-8 bg-white/80 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/50">
          <DocumentDropzone
            title="Tải CV mới"
            description="Tải file PDF/DOCX hoặc dán văn bản CV."
            savedOptions={[]}
            isLoading={isUploading}
            error={null}
            onSubmitFile={(file) => void uploadFile(file)}
            onSubmitText={(text) => void uploadText(text)}
            onSelectSaved={() => {}}
          />
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-16">
          <div className="w-12 h-12 rounded-full border-4 border-indigo-100 border-t-indigo-600 animate-spin" />
        </div>
      ) : profiles.length === 0 ? (
        <div className="text-center py-16 text-slate-400 italic">Bạn chưa lưu CV nào.</div>
      ) : (
        <div className="space-y-4">
          {profiles.map((profile) => {
            const severityCounts = profile.cvQuality.findings.reduce<Record<string, number>>((acc, finding) => {
              acc[finding.severity] = (acc[finding.severity] ?? 0) + 1;
              return acc;
            }, {});
            return (
              <div key={profile._id} className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800">{profile.label}</h3>
                    <p className="text-sm text-slate-400">Cập nhật: {new Date(profile.updatedAt).toLocaleString('vi-VN')}</p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="text-right">
                      <p className="text-2xl font-extrabold text-indigo-600">{profile.cvQuality.score}</p>
                      <p className="text-xs text-slate-400">Điểm chất lượng CV</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(profile._id, profile.label)}
                      disabled={isDeleting === profile._id}
                      className="p-2.5 rounded-xl text-rose-500 hover:bg-rose-50 transition-colors disabled:opacity-50"
                      title="Xóa CV"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {profile.skills.slice(0, 8).map((skill, index) => (
                    <span
                      key={`${skillRefId(skill.skillId) ?? index}`}
                      className="px-3 py-1 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100"
                    >
                      {skillRefLabel(skill.skillId, 'Kỹ năng')}
                    </span>
                  ))}
                  {profile.skills.length > 8 && (
                    <span className="px-3 py-1 rounded-lg text-xs font-semibold text-slate-400">
                      +{profile.skills.length - 8} kỹ năng khác
                    </span>
                  )}
                </div>

                {profile.cvQuality.findings.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Lịch sử lint CV</p>
                    <div className="flex items-center gap-4 text-sm text-slate-600">
                      {Object.entries(severityCounts).map(([severity, count]) => (
                        <span key={severity} className="inline-flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${SEVERITY_DOT[severity]}`} />
                          {count} lỗi {severity}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
