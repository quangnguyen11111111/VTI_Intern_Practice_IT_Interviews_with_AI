// Tác dụng: Test MainLayout: trang thường có Header + Footer; phòng phỏng vấn và sơ đồ luồng chức năng
//   hiển thị toàn màn hình (không Header/Footer).
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MainLayout } from './MainLayout';

vi.mock('./Header', () => ({ Header: () => <div data-testid="header" /> }));
vi.mock('./Footer', () => ({ Footer: () => <div data-testid="footer" /> }));

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="*" element={<p>Nội dung trang</p>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );

describe('MainLayout', () => {
  afterEach(cleanup);

  it('trang thường có Header và Footer', () => {
    renderAt('/history');
    expect(screen.getByTestId('header')).toBeInTheDocument();
    expect(screen.getByTestId('footer')).toBeInTheDocument();
  });

  it.each(['/admin/project-map', '/admin/project-map?f=auth&n=auth.0', '/interview/0123456789abcdef01234567'])(
    '%s hiển thị toàn màn hình, không Header/Footer',
    (path) => {
      renderAt(path);
      expect(screen.getByText('Nội dung trang')).toBeInTheDocument();
      expect(screen.queryByTestId('header')).not.toBeInTheDocument();
      expect(screen.queryByTestId('footer')).not.toBeInTheDocument();
    }
  );
});
