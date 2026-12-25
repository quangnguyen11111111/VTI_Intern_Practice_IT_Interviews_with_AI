// Tác dụng: Hình 3.9 - Phân rã nhóm "Quản trị người dùng và thống kê".
//   Góc nhìn: nghiệp vụ thiết kế. Bản 23/12/2026: bỏ tác nhân "Bộ hẹn giờ". Ba tác vụ định kỳ (đóng buổi
//   bỏ dở quá 24 giờ, đề xuất kỹ năng từ thuật ngữ chưa khớp, dọn dữ liệu hết hạn lưu trữ) là quy tắc
//   nghiệp vụ / yêu cầu phi chức năng, ghi ở đặc tả và biểu đồ trạng thái, không vẽ thành use case.
//   "Phân quyền quản trị viên" là thiết kế, mã nguồn chưa có (GAP-06).
//   Toạ độ (px, trục y hướng xuống) đặt tay để mọi đường nối là đoạn thẳng, không cắt nhau.
//   Vẽ: node _ve-use-case.mjs H3-09

export default {
  boundary: { title: 'Quản trị người dùng và thống kê', x: 110, y: 20, w: 425, h: 300 },
  actors: {
    Admin: { name: 'Quản trị viên', x: 50, y: 150 },
  },
  usecases: {
    U1: { label: 'Tra cứu người dùng', x: 210, y: 125, focal: true },
    U3: { label: 'Xem thống kê\nhoạt động hệ thống', x: 210, y: 270 },
    U2: { label: 'Khoá hoặc mở khoá\ntài khoản', x: 440, y: 75 },
    U4: { label: 'Phân quyền\nquản trị viên', x: 440, y: 195 },
  },
  associations: ['Admin U1', 'Admin U3'],
  extends: [
    { from: 'U2', to: 'U1', cond: 'tài khoản vi phạm', label: 'above' },
    { from: 'U4', to: 'U1', cond: 'cấp hoặc thu hồi\nquyền quản trị', label: 'below' },
  ],
};
