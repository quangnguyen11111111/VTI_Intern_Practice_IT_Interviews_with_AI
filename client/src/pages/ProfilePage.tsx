import { useCallback, useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { getProfile, logout, setCvConsent, updateProfile } from '../auth/apiClient';
import { useAuthStore } from '../auth/authStore';
import {
  PROFILE_LEVEL_OPTIONS,
  profileSchema,
  type ProfileFormData,
} from '../auth/schemas';
import { toApiError, type ApiError } from '../auth/types';

const initialsFor = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts.at(-1)![0]}`.toUpperCase();
};

function ProfileAvatar({ url, name }: { url: string; name: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (url && failedUrl !== url) {
    return (
      <img
        src={url}
        alt={`Ảnh đại diện của ${name}`}
        onError={() => setFailedUrl(url)}
        className="h-24 w-24 rounded-full border-4 border-white object-cover shadow-lg"
      />
    );
  }

  const initials = initialsFor(name);
  return (
    <div
      data-testid="avatar-fallback"
      aria-label={`Ảnh đại diện mặc định ${initials}`}
      className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-indigo-600 to-purple-600 text-2xl font-bold text-white shadow-lg"
    >
      {initials}
    </div>
  );
}

const emptyProfile: ProfileFormData = {
  fullName: '',
  avatarUrl: '',
  currentLevel: '',
  githubUrl: '',
  linkedinUrl: '',
  bio: '',
};

export function ProfilePage() {
  const authUser = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [saveError, setSaveError] = useState<ApiError | null>(null);
  const [saved, setSaved] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [isTogglingConsent, setIsTogglingConsent] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: emptyProfile,
  });

  const avatarUrl = useWatch({ control, name: 'avatarUrl' });
  const fullName = useWatch({ control, name: 'fullName' });

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const profile = await getProfile();
      setUser(profile);
      reset({
        fullName: profile.fullName,
        avatarUrl: profile.avatarUrl ?? '',
        currentLevel: profile.currentLevel ?? '',
        githubUrl: profile.githubUrl ?? '',
        linkedinUrl: profile.linkedinUrl ?? '',
        bio: profile.bio ?? '',
      });
    } catch (error) {
      setLoadError(toApiError(error));
    } finally {
      setLoading(false);
    }
  }, [reset, setUser]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  };

  const handleToggleConsent = async (granted: boolean) => {
    setIsTogglingConsent(true);
    setConsentError(null);
    try {
      const profile = await setCvConsent(granted);
      setUser(profile);
    } catch (error) {
      setConsentError(toApiError(error).message);
    } finally {
      setIsTogglingConsent(false);
    }
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void loadProfile(), 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadProfile]);

  const submit = async (values: ProfileFormData) => {
    setSaved(false);
    setSaveError(null);
    try {
      const profile = await updateProfile({
        fullName: values.fullName.trim(),
        avatarUrl: values.avatarUrl?.trim() || null,
        currentLevel: values.currentLevel || null,
        githubUrl: values.githubUrl?.trim() || null,
        linkedinUrl: values.linkedinUrl?.trim() || null,
        bio: values.bio?.trim() || null,
      });
      setUser(profile);
      reset({
        fullName: profile.fullName,
        avatarUrl: profile.avatarUrl ?? '',
        currentLevel: profile.currentLevel ?? '',
        githubUrl: profile.githubUrl ?? '',
        linkedinUrl: profile.linkedinUrl ?? '',
        bio: profile.bio ?? '',
      });
      setSaved(true);
    } catch (error) {
      const apiError = toApiError(error);
      setSaveError(apiError);
      for (const [field, message] of Object.entries(apiError.fieldErrors ?? {})) {
        if (field in emptyProfile) {
          setError(field as keyof ProfileFormData, { type: 'server', message });
        }
      }
    }
  };

  const inputClass = (invalid: boolean) =>
    `mt-1.5 w-full rounded-xl border bg-white px-4 py-3 text-slate-800 outline-none transition focus:ring-4 ${
      invalid
        ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
        : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-100'
    }`;

  return (
    <div className="w-full flex-grow animate-fade-in-up">
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-5 flex items-center justify-between">
          <nav className="flex text-sm font-medium text-slate-500" aria-label="Breadcrumb">
            <ol className="inline-flex items-center space-x-1 md:space-x-3">
              <li className="inline-flex items-center">
                <Link to="/" className="inline-flex items-center hover:text-indigo-600 transition-colors">
                  <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
                  </svg>
                  Trang chủ
                </Link>
              </li>
              <li>
                <div className="flex items-center">
                  <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                  </svg>
                  <span className="ml-1 md:ml-2 text-slate-700 font-semibold">Hồ sơ cá nhân</span>
                </div>
              </li>
            </ol>
          </nav>
          <button
            id="btn-logout"
            type="button"
            onClick={() => void handleLogout()}
            disabled={loggingOut}
            className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-bold text-red-600 transition hover:bg-red-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-500/20"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            {loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
          </button>
        </div>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60" aria-labelledby="profile-title">
          <header className="flex flex-col items-center gap-4 bg-gradient-to-r from-indigo-50 to-purple-50 px-6 py-8 text-center sm:flex-row sm:text-left">
            <ProfileAvatar url={typeof avatarUrl === 'string' ? avatarUrl : ''} name={fullName || authUser?.fullName || ''} />
            <div>
              <h1 id="profile-title" className="text-3xl font-extrabold text-slate-900">Hồ sơ cá nhân</h1>
              <p className="mt-1 text-slate-600">Thông tin dùng để cá nhân hóa trải nghiệm phỏng vấn.</p>
            </div>
          </header>

          <div className="p-6 sm:p-8">
            {loading && <div role="status" aria-live="polite" className="py-12 text-center font-semibold text-slate-600">Đang tải hồ sơ…</div>}

            {!loading && loadError && (
              <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center text-red-800">
                <p>{loadError.message}</p>
                <button type="button" onClick={() => void loadProfile()} className="mt-4 rounded-xl bg-red-700 px-4 py-2 font-bold text-white">Thử lại</button>
              </div>
            )}

            {!loading && !loadError && (
              <form onSubmit={handleSubmit(submit)} noValidate className="space-y-5">
                {saved && <div role="status" aria-live="polite" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 font-semibold text-emerald-800">Cập nhật hồ sơ thành công</div>}
                {saveError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 font-semibold text-red-800">{saveError.message}</div>}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="profile-email" className="text-sm font-semibold text-slate-700">Email</label>
                    <input id="profile-email" type="email" value={authUser?.email ?? ''} disabled className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-slate-600" />
                  </div>
                  <div>
                    <label htmlFor="profile-role" className="text-sm font-semibold text-slate-700">Vai trò</label>
                    <input id="profile-role" value={authUser?.role ?? ''} disabled className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-slate-600" />
                  </div>
                </div>

                <div>
                  <label htmlFor="fullName" className="text-sm font-semibold text-slate-700">Họ và tên</label>
                  <input id="fullName" autoComplete="name" {...register('fullName')} aria-invalid={Boolean(errors.fullName)} className={inputClass(Boolean(errors.fullName))} />
                  {errors.fullName && <p role="alert" className="mt-1 text-sm text-red-700">{errors.fullName.message}</p>}
                </div>

                <div>
                  <label htmlFor="currentLevel" className="text-sm font-semibold text-slate-700">Trình độ hiện tại</label>
                  <select id="currentLevel" {...register('currentLevel')} aria-invalid={Boolean(errors.currentLevel)} className={inputClass(Boolean(errors.currentLevel))}>
                    <option value="">Chưa chọn</option>
                    {PROFILE_LEVEL_OPTIONS.map((level) => <option key={level.value} value={level.value}>{level.label}</option>)}
                  </select>
                  {errors.currentLevel && <p role="alert" className="mt-1 text-sm text-red-700">{errors.currentLevel.message}</p>}
                </div>

                {([
                  ['avatarUrl', 'Ảnh đại diện (URL)', 'https://example.com/avatar.jpg'],
                  ['githubUrl', 'GitHub URL', 'https://github.com/username'],
                  ['linkedinUrl', 'LinkedIn URL', 'https://linkedin.com/in/username'],
                ] as const).map(([field, label, placeholder]) => (
                  <div key={field}>
                    <label htmlFor={field} className="text-sm font-semibold text-slate-700">{label}</label>
                    <input id={field} type="url" autoComplete="url" placeholder={placeholder} {...register(field)} aria-invalid={Boolean(errors[field])} className={inputClass(Boolean(errors[field]))} />
                    {errors[field] && <p role="alert" className="mt-1 text-sm text-red-700">{errors[field]?.message}</p>}
                  </div>
                ))}

                <div>
                  <label htmlFor="bio" className="text-sm font-semibold text-slate-700">Giới thiệu bản thân</label>
                  <textarea
                    id="bio"
                    rows={3}
                    placeholder="Ví dụ: 3 năm kinh nghiệm backend, đam mê kiến trúc microservices…"
                    {...register('bio')}
                    aria-invalid={Boolean(errors.bio)}
                    className={`${inputClass(Boolean(errors.bio))} resize-none`}
                  />
                  {errors.bio && <p role="alert" className="mt-1 text-sm text-red-700">{errors.bio.message}</p>}
                  <p className="mt-1 text-xs text-slate-400">Tối đa 500 ký tự. Hiển thị trong hồ sơ phỏng vấn của bạn.</p>
                </div>

                <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                  <Link
                    to="/change-password"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/50 px-5 py-3 text-sm font-bold text-indigo-700 transition hover:bg-indigo-100/70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/15"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                    </svg>
                    Đổi mật khẩu
                  </Link>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="rounded-xl bg-indigo-600 px-6 py-3.5 font-bold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSubmitting ? 'Đang lưu…' : 'Lưu thay đổi'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>

        <section className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-8" aria-labelledby="cv-consent-title">
          <h2 id="cv-consent-title" className="text-xl font-bold text-slate-900">Dữ liệu CV &amp; quyền riêng tư</h2>
          <p className="mt-1 text-sm text-slate-500">
            Khi bạn đồng ý, hệ thống được xử lý nội dung CV (kỹ năng, kinh nghiệm) để tính độ phù hợp với JD. Thông tin liên hệ nhạy cảm
            trong CV luôn được ẩn danh hóa trước khi lưu.
          </p>

          {consentError &&  <p role="alert" className="mt-3 text-sm text-red-700">{consentError}</p>}

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-slate-700">
                {authUser?.cvConsentAt ? 'Đã đồng ý xử lý dữ liệu CV' : 'Chưa đồng ý xử lý dữ liệu CV'}
              </p>
              {authUser?.cvConsentAt && (
                <p className="text-xs text-slate-400">Từ: {new Date(authUser.cvConsentAt).toLocaleString('vi-VN')}</p>
              )}
            </div>
            {authUser?.cvConsentAt ? (
              <button
                type="button"
                onClick={() => void handleToggleConsent(false)}
                disabled={isTogglingConsent}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-100 disabled:opacity-60"
              >
                {isTogglingConsent ? 'Đang thu hồi…' : 'Thu hồi đồng ý'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleToggleConsent(true)}
                disabled={isTogglingConsent}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {isTogglingConsent ? 'Đang lưu…' : 'Đồng ý xử lý dữ liệu CV'}
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
