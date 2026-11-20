# Kiến trúc tổng quan (bản đầu dự án)

> Đây là bản phác thảo kiến trúc lúc khởi động dự án (trước đây là `docs/Kiến trúc hệ thống.text`). Kiến trúc **hiện tại** xem ở [architecture.md](architecture.md). Một số điểm dưới đây đã thay đổi so với thực tế (ví dụ chưa dùng AWS S3, AI dùng Gemini).

- **Mô hình:** Client-Server (hiện tại).
- **Frontend (Client):** React.js (Vite), TypeScript, Tailwind CSS, State Management (Zustand/Redux Toolkit).
- **Backend (Server):** Node.js, Express, TypeScript, kiến trúc 3 lớp (Controller - Service - Model/Repository).
- **Database:** MongoDB (thông qua Mongoose).
- **AI Integration:** Tích hợp OpenAI API (hoặc Gemini/Claude) để xử lý NLP.
- **Storage:** AWS S3 (lưu file ghi âm/ảnh).
