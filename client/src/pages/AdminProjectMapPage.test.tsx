// Tác dụng: Kiểm thử trang sơ đồ luồng chức năng: tải sơ đồ, bấm ô để mở rộng và mở popup chi tiết
//   (bấm lại / nút × / Esc để đóng, bấm ô khác thì chuyển nội dung, kéo thả popup), thu gọn, đổi chức năng,
//   tìm kiếm rồi nhảy tới ô.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import { AdminProjectMapPage } from './AdminProjectMapPage';
import { adminProjectMapApi } from '../services/api/adminProjectMapApi';
import type { ProjectMap } from '../features/AdminProjectMap/types';
import { useLanguageStore } from '../i18n/languageStore';

vi.mock('../services/api/adminProjectMapApi', () => ({
  adminProjectMapApi: { getProjectMap: vi.fn() }
}));

const map: ProjectMap = {
  schemaVersion: 1,
  stats: { features: 2, nodes: 4, files: 3 },
  fileDescriptions: {
    'client/src/pages/LoginPage.tsx': 'Trang đăng nhập.',
    'src/routes/auth.route.ts': 'Khai báo API đăng nhập.',
    'src/services/fit/FitEngine.ts': 'Chấm độ phù hợp CV↔JD thuần.'
  },
  features: [
    {
      id: 'auth',
      title: 'Tài khoản & đăng nhập',
      group: 'USER',
      summary: 'Đăng ký, đăng nhập.',
      nodeCount: 2,
      children: [
        {
          id: 'auth.0',
          title: 'Trang đăng nhập',
          layer: 'page',
          file: 'client/src/pages/LoginPage.tsx',
          symbols: ['LoginPage'],
          does: 'Hiện form đăng nhập và lưu token.',
          how: ['Gửi email + mật khẩu.', 'Lưu token rồi chuyển trang.'],
          children: [
            {
              id: 'auth.0.0',
              title: 'POST /api/v1/auth/login',
              layer: 'route',
              file: 'src/routes/auth.route.ts',
              endpoint: { method: 'POST', path: '/login', fullPath: '/api/v1/auth/login' },
              note: 'Chuỗi middleware đăng nhập.',
              children: []
            }
          ]
        }
      ]
    },
    {
      id: 'fit-report',
      title: 'Báo cáo độ phù hợp',
      group: 'USER',
      summary: 'Chấm điểm CV với JD.',
      nodeCount: 2,
      children: [
        {
          id: 'fit-report.0',
          title: 'Điều phối',
          layer: 'group',
          children: [
            {
              id: 'fit-report.0.0',
              title: 'Chấm điểm thuần',
              layer: 'service',
              file: 'src/services/fit/FitEngine.ts',
              symbols: ['compute'],
              children: []
            }
          ]
        }
      ]
    }
  ]
};

const renderPage = (initialEntry = '/admin/project-map') =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AdminProjectMapPage />
    </MemoryRouter>
  );

const canvas = () => within(screen.getByTestId('mindmap-canvas'));
const detail = () => within(screen.getByRole('dialog', { name: 'Chi tiết bước' }));
/** jsdom không đưa button/clientX/clientY vào PointerEvent → gắn thủ công. */
const pointer = (type: 'pointerDown' | 'pointerMove' | 'pointerUp', target: Element, x: number, y: number) => {
  const event = createEvent[type](target);
  Object.defineProperties(event, { button: { value: 0 }, pointerId: { value: 1 }, clientX: { value: x }, clientY: { value: y } });
  fireEvent(target, event);
};
const queryPopup = () => screen.queryByRole('dialog', { name: 'Chi tiết bước' });

describe('AdminProjectMapPage', () => {
  beforeEach(() => {
    vi.mocked(adminProjectMapApi.getProjectMap).mockResolvedValue(map);
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    window.localStorage.clear();
    useLanguageStore.getState().setLang('vi');
  });

  it('thu gọn / mở lại cột danh sách, nhớ lựa chọn khi vào lại trang', async () => {
    renderPage();
    await screen.findByTestId('mindmap-canvas');

    fireEvent.click(screen.getByRole('button', { name: 'Thu gọn danh sách chức năng' }));
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.getByTestId('project-map-sidebar')).toHaveAttribute('aria-hidden', 'true');
    expect(canvas().getByText('Trang đăng nhập')).toBeInTheDocument();

    cleanup();
    renderPage();
    await screen.findByTestId('mindmap-canvas');
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mở danh sách chức năng' }));
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
  });

  it('popup chi tiết: bấm ô thì mở, bấm ô khác thì chuyển, bấm lại đúng ô hoặc × / Esc thì đóng', async () => {
    renderPage();
    await screen.findByTestId('mindmap-canvas');
    expect(queryPopup()).not.toBeInTheDocument();

    fireEvent.click(canvas().getByText('Trang đăng nhập'));
    expect(detail().getByText('backend/client/src/pages/LoginPage.tsx')).toBeInTheDocument();

    fireEvent.click(canvas().getByText('POST /api/v1/auth/login'));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(detail().getByText('/api/v1/auth/login')).toBeInTheDocument();
    expect(detail().queryByText('backend/client/src/pages/LoginPage.tsx')).not.toBeInTheDocument();

    // Bấm lại đúng ô đang hiện: đóng popup, nhánh vẫn mở.
    fireEvent.click(canvas().getByText('POST /api/v1/auth/login'));
    expect(queryPopup()).not.toBeInTheDocument();
    expect(canvas().getByText('POST /api/v1/auth/login')).toBeInTheDocument();

    fireEvent.click(canvas().getByText('POST /api/v1/auth/login'));
    expect(queryPopup()).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng chi tiết' }));
    expect(queryPopup()).not.toBeInTheDocument();

    fireEvent.click(canvas().getByText('Trang đăng nhập'));
    expect(queryPopup()).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(queryPopup()).not.toBeInTheDocument();
  });

  it('kéo thanh tiêu đề thì popup dời theo con trỏ', async () => {
    renderPage();
    await screen.findByTestId('mindmap-canvas');
    fireEvent.click(canvas().getByText('Trang đăng nhập'));

    const popup = screen.getByRole('dialog', { name: 'Chi tiết bước' });
    const handle = screen.getByTestId('detail-popup-handle');
    const startLeft = parseFloat(popup.style.left);
    const startTop = parseFloat(popup.style.top);

    pointer('pointerDown', handle, startLeft + 50, startTop + 10);
    pointer('pointerMove', handle, startLeft - 150, startTop + 110);
    pointer('pointerUp', handle, startLeft - 150, startTop + 110);

    expect(parseFloat(popup.style.left)).toBe(startLeft - 200);
    expect(parseFloat(popup.style.top)).toBe(startTop + 100);

    // Đổi sang ô khác: popup giữ vị trí đã kéo.
    fireEvent.click(canvas().getByText('POST /api/v1/auth/login'));
    expect(parseFloat(screen.getByRole('dialog', { name: 'Chi tiết bước' }).style.left)).toBe(startLeft - 200);
  });

  it('hiện chức năng đầu tiên với nhánh cấp một, cháu chưa hiện', async () => {
    renderPage();
    expect(await screen.findByText('2 chức năng · 4 bước · 3 file.')).toBeInTheDocument();
    expect(canvas().getByText('Trang đăng nhập')).toBeInTheDocument();
    expect(canvas().queryByText('POST /api/v1/auth/login')).not.toBeInTheDocument();
    expect(queryPopup()).not.toBeInTheDocument();

    fireEvent.click(canvas().getByText('Đăng ký, đăng nhập.'));
    expect(detail().getByText('Cách đọc sơ đồ')).toBeInTheDocument();
  });

  it('bấm ô thì mở rộng nhánh và hiện chi tiết file, hàm, tác dụng', async () => {
    renderPage();
    await screen.findByTestId('mindmap-canvas');
    fireEvent.click(canvas().getByText('Trang đăng nhập'));

    expect(canvas().getByText('POST /api/v1/auth/login')).toBeInTheDocument();
    expect(detail().getByText('backend/client/src/pages/LoginPage.tsx')).toBeInTheDocument();
    expect(detail().getByRole('button', { name: 'LoginPage' })).toBeInTheDocument();
    expect(detail().getByText('Trang đăng nhập.')).toBeInTheDocument();

    fireEvent.click(canvas().getByText('POST /api/v1/auth/login'));
    expect(detail().getByText('/api/v1/auth/login')).toBeInTheDocument();
    expect(detail().getByText('Chuỗi middleware đăng nhập.')).toBeInTheDocument();
  });

  it('ô hiện câu "làm gì"; khung chi tiết hiện tầng là gì, làm gì, làm như thế nào và lưu ý', async () => {
    renderPage();
    await screen.findByTestId('mindmap-canvas');
    expect(canvas().getByText('Hiện form đăng nhập và lưu token.')).toBeInTheDocument();

    fireEvent.click(canvas().getByText('Trang đăng nhập'));
    expect(detail().getByText('Trang là gì?')).toBeInTheDocument();
    expect(detail().getByText('Bước này làm gì')).toBeInTheDocument();
    expect(detail().getAllByText('Hiện form đăng nhập và lưu token.').length).toBeGreaterThan(0);
    const steps = within(detail().getByText('Làm như thế nào').parentElement!).getAllByRole('listitem');
    expect(steps.map((step) => step.textContent)).toEqual(['1Gửi email + mật khẩu.', '2Lưu token rồi chuyển trang.']);

    fireEvent.click(canvas().getByText('POST /api/v1/auth/login'));
    expect(detail().getByText('Lưu ý')).toBeInTheDocument();
    expect(detail().getByText('Chuỗi middleware đăng nhập.')).toBeInTheDocument();
  });

  it('nút tròn thu gọn nhánh; ô đang chọn bên trong chuyển lên ô cha', async () => {
    renderPage('/admin/project-map?f=auth&n=auth.0.0');
    await screen.findByTestId('mindmap-canvas');
    expect(canvas().getByText('POST /api/v1/auth/login')).toBeInTheDocument();

    fireEvent.click(canvas().getByRole('button', { name: 'Thu gọn Trang đăng nhập' }));

    await waitFor(() => expect(canvas().queryByText('POST /api/v1/auth/login')).not.toBeInTheDocument());
    expect(detail().getByText('backend/client/src/pages/LoginPage.tsx')).toBeInTheDocument();
  });

  it('đổi chức năng ở cột trái', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Báo cáo độ phù hợp/ }));
    expect(canvas().getByText('Điều phối')).toBeInTheDocument();
    expect(canvas().queryByText('Trang đăng nhập')).not.toBeInTheDocument();
  });

  it('tìm kiếm rồi bấm kết quả thì nhảy tới ô ở chức năng khác', async () => {
    renderPage();
    fireEvent.change(await screen.findByPlaceholderText('Tìm file, hàm, endpoint…'), {
      target: { value: 'FitEngine' }
    });

    const results = within(screen.getByRole('list', { name: 'Kết quả tìm kiếm' }));
    fireEvent.click(results.getByRole('button', { name: /Chấm điểm thuần/ }));

    expect(canvas().getByText('Chấm điểm thuần')).toBeInTheDocument();
    expect(detail().getByText('Chấm độ phù hợp CV↔JD thuần.')).toBeInTheDocument();
  });

  it('báo lỗi khi API thất bại', async () => {
    vi.mocked(adminProjectMapApi.getProjectMap).mockRejectedValue(new Error('Bạn không có quyền'));
    renderPage();
    expect(await screen.findByText('Bạn không có quyền')).toBeInTheDocument();
  });

  it('F-13: giao diện tiếng Anh dịch khung trang, nội dung luồng do backend sinh giữ nguyên', async () => {
    useLanguageStore.getState().setLang('en');
    renderPage();
    await screen.findByTestId('mindmap-canvas');

    expect(screen.getByRole('heading', { name: 'Feature flow map' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'User' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Collapse the feature list' })).toBeInTheDocument();

    fireEvent.click(canvas().getByText('Trang đăng nhập'));
    const popup = within(screen.getByRole('dialog', { name: 'Step details' }));
    expect(popup.getByText('What this step does')).toBeInTheDocument();
    expect(popup.getByText('What is a Page?')).toBeInTheDocument();
    expect(popup.getByText('Hiện form đăng nhập và lưu token.')).toBeInTheDocument();
  });
});
