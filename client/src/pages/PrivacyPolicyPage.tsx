// Tác dụng: Trang Chính sách quyền riêng tư /privacy (PRIVACY-1), ai cũng xem được (không cần đăng nhập). Nội dung lấy
//   từ i18n/messages/privacy.ts; ô đồng ý xử lý CV, hộp đồng ý giọng nói và trang đăng ký đều dẫn tới đây.
import React from 'react';
import { Link } from 'react-router-dom';
import { useT, type MessageKey } from '../i18n/translate';

// Tăng phiên bản + đổi ngày khi nội dung chính sách đổi (dữ liệu thu thập, bên thứ ba, thời gian lưu...).
// 1.1 (17/12/2026, MATCH-2 bước 3): lưu thêm gạch đầu dòng kinh nghiệm của CV (đã che dữ liệu liên hệ, tên công ty).
export const PRIVACY_POLICY_VERSION = '1.1';
export const PRIVACY_POLICY_EFFECTIVE_DATE = '17/12/2026';

interface PolicySection {
  title: MessageKey;
  items: MessageKey[];
  // Mục có nhắc trang Hồ sơ: chèn link {profile}.
  withProfileLink?: boolean;
}

const SECTIONS: PolicySection[] = [
  {
    title: 'privacy.collect.title',
    items: [
      'privacy.collect.account',
      'privacy.collect.documents',
      'privacy.collect.tailored',
      'privacy.collect.interview',
      'privacy.collect.voice',
      'privacy.collect.camera',
      'privacy.collect.logs',
    ],
  },
  { title: 'privacy.purpose.title', items: ['privacy.purpose.body'] },
  {
    title: 'privacy.thirdParty.title',
    items: [
      'privacy.thirdParty.gemini',
      'privacy.thirdParty.tts',
      'privacy.thirdParty.avatar',
      'privacy.thirdParty.other',
      'privacy.thirdParty.abroad',
    ],
  },
  { title: 'privacy.retention.title', items: ['privacy.retention.main', 'privacy.retention.cache', 'privacy.retention.logs'] },
  {
    title: 'privacy.rights.title',
    items: ['privacy.rights.view', 'privacy.rights.withdraw', 'privacy.rights.delete'],
    withProfileLink: true,
  },
  { title: 'privacy.security.title', items: ['privacy.security.body'] },
  { title: 'privacy.changes.title', items: ['privacy.changes.body'] },
];

export const PrivacyPolicyPage: React.FC = () => {
  const { t, tRich } = useT();
  const profileLink = (
    <Link to="/profile" className="font-semibold text-primary-600 hover:underline">
      {t('privacy.profilePage')}
    </Link>
  );

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <article className="rounded-3xl border border-line bg-surface p-6 shadow-xl shadow-forest-900/10 sm:p-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-fg">{t('privacy.title')}</h1>
        <p className="mt-2 text-sm text-fg-subtle">
          {t('privacy.meta', { version: PRIVACY_POLICY_VERSION, date: PRIVACY_POLICY_EFFECTIVE_DATE })}
        </p>
        <p className="mt-6 leading-relaxed text-fg-muted">{t('privacy.intro')}</p>

        {SECTIONS.map((section) => (
          <section key={section.title} className="mt-8" aria-labelledby={section.title}>
            <h2 id={section.title} className="text-xl font-bold text-fg">
              {t(section.title)}
            </h2>
            {section.items.length === 1 ? (
              <p className="mt-3 leading-relaxed text-fg-muted">
                {section.withProfileLink ? tRich(section.items[0], { profile: profileLink }) : t(section.items[0])}
              </p>
            ) : (
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-fg-muted">
                {section.items.map((item) => (
                  <li key={item}>{section.withProfileLink ? tRich(item, { profile: profileLink }) : t(item)}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </article>
    </main>
  );
};
