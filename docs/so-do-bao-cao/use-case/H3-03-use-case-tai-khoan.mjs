// Tác dụng: Hình 3.3 - Phân rã nhóm "Quản lý tài khoản".
//   Góc nhìn: nghiệp vụ thiết kế. Bản 23/12/2026. "Người dùng" là tác nhân trừu tượng (tên in nghiêng),
//   chỉ dùng trong hình này để gom use case chung của Ứng viên và Quản trị viên (không có ở H3.2).
//   Người chưa có tài khoản đóng vai Ứng viên khi đăng ký. Gửi thư mã khôi phục là hạ tầng, mô tả trong
//   đặc tả use case, không là tác nhân.
//   Toạ độ (px, trục y hướng xuống) đặt tay để mọi đường nối là đoạn thẳng, không cắt nhau.
//   Vẽ: node _ve-use-case.mjs H3-03

export default {
  boundary: { title: 'Quản lý tài khoản', x: 130, y: 20, w: 330, h: 560 },
  actors: {
    Candidate: { name: 'Ứng viên', x: 50, y: 45 },
    Member: { name: 'Người dùng', x: 50, y: 360, abstract: true },
    Admin: { name: 'Quản trị viên', x: 50, y: 540 },
    Google: { name: 'Dịch vụ đăng nhập\nGoogle', x: 530, y: 275, system: true },
  },
  usecases: {
    U1: { label: 'Đăng ký tài khoản', x: 235, y: 75 },
    U9: { label: 'Đồng ý cho xử lý\ndữ liệu CV', x: 235, y: 142 },
    U10: { label: 'Xoá tài khoản và\ntoàn bộ dữ liệu', x: 235, y: 215 },
    U2: { label: 'Đăng nhập', x: 235, y: 310, focal: true },
    U3: { label: 'Đăng nhập bằng\ntài khoản Google', x: 385, y: 310 },
    U4: { label: 'Khôi phục mật khẩu', x: 235, y: 380 },
    U7: { label: 'Quản lý thông tin\ncá nhân', x: 235, y: 445 },
    U8: { label: 'Đăng xuất', x: 235, y: 528 },
  },
  generalizations: [
    { from: 'Candidate.B', to: 'Member.T' },
    { from: 'Admin.T', to: 'Member.B' },
  ],
  associations: [
    'Candidate U1', 'Candidate U9', 'Candidate U10',
    'Member U2', 'Member U4', 'Member U7', 'Member U8',
    'Google U3',
  ],
  extends: [{ from: 'U3', to: 'U2', cond: 'chọn Google', label: 'above' }],
};
