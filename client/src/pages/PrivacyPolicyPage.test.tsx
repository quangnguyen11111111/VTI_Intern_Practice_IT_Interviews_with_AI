// Tác dụng: Kiểm thử trang Chính sách quyền riêng tư /privacy (PRIVACY-1): đủ 7 mục, nêu rõ Google Gemini và xử lý
//   ngoài Việt Nam, link tới trang Hồ sơ, hiện phiên bản; đổi ngôn ngữ thì đổi nội dung.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PrivacyPolicyPage, PRIVACY_POLICY_VERSION } from './PrivacyPolicyPage';
import { useLanguageStore } from '../i18n/languageStore';

const renderPage = () =>
  render(
    <MemoryRouter>
      <PrivacyPolicyPage />
    </MemoryRouter>
  );

describe('PrivacyPolicyPage', () => {
  beforeEach(() => {
    act(() => useLanguageStore.getState().setLang('vi'));
  });
  afterEach(() => cleanup());

  it('hiện đủ 7 mục, phiên bản và nêu rõ bên thứ ba', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Chính sách quyền riêng tư' })).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(7);
    expect(screen.getByText(new RegExp(`Phiên bản ${PRIVACY_POLICY_VERSION.replace('.', '\\.')}`))).toBeTruthy();
    expect(screen.getByText(/Google Gemini \(AI\)/)).toBeTruthy();
    expect(screen.getByText(/ngoài Việt Nam/)).toBeTruthy();
    // Không hứa tự xoá theo thời hạn (job xoá chưa bật).
    expect(screen.getByText(/chưa tự động xoá dữ liệu theo thời hạn/)).toBeTruthy();
  });

  it('mục quyền của bạn dẫn tới trang Hồ sơ', () => {
    renderPage();
    const links = screen.getAllByRole('link', { name: 'Hồ sơ cá nhân' });
    expect(links).toHaveLength(3);
    links.forEach((link) => expect(link.getAttribute('href')).toBe('/profile'));
  });

  it('đổi sang tiếng Anh thì nội dung đổi theo', () => {
    act(() => useLanguageStore.getState().setLang('en'));
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Profile' })).toHaveLength(3);
  });
});
