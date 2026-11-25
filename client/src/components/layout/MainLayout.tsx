// Tác dụng: Khung trang chung: Header + nội dung trang + Footer. Phòng phỏng vấn và trang sơ đồ luồng
//   chức năng (/admin/project-map) hiển thị toàn màn hình, không có Header/Footer.
import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';

export const MainLayout: React.FC = () => {
  const location = useLocation();
  
  // Kiểm tra xem có đang ở trong phòng phỏng vấn không
  // Nếu ở trong phòng phỏng vấn, không hiển thị Header và Footer để tối đa không gian
  const isInterviewRoom = /^\/interview\/[a-f0-9]{24}$/i.test(location.pathname);
  // Sơ đồ luồng chức năng cần cả màn hình để vẽ mind-map.
  const isProjectMap = location.pathname.startsWith('/admin/project-map');

  if (isInterviewRoom || isProjectMap) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col font-sans text-fg">
        <main className="flex-grow flex flex-col">
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col font-sans text-fg">
      <Header />
      <main className="flex-grow flex flex-col">
        {/* Decorative elements for all pages */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-surface-4 rounded-full mix-blend-multiply filter blur-3xl opacity-30"></div>
          <div className="absolute top-40 -left-40 w-96 h-96 bg-primary-500/25 rounded-full mix-blend-multiply filter blur-3xl opacity-30"></div>
        </div>
        
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};
