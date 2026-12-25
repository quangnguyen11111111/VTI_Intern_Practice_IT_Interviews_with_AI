// Tác dụng: Hình 3.2 - Biểu đồ use case tổng quát của hệ thống luyện phỏng vấn IT bằng AI.
//   Góc nhìn: nghiệp vụ thiết kế (mã nguồn đi theo thiết kế). Mỗi elip là một nhóm chức năng,
//   phân rã ở H3.3 - H3.9. Bản 23/12/2026: 4 tác nhân (2 chính, 2 hệ thống ngoài); bỏ tác nhân thời gian
//   vì tác vụ định kỳ là quy tắc nghiệp vụ, không phải mục tiêu của tác nhân.
//   Toạ độ (px, trục y hướng xuống) đặt tay để mọi đường nối là đoạn thẳng, không cắt nhau.
//   Vẽ: node _ve-use-case.mjs H3-02

export default {
  boundary: { title: 'Hệ thống luyện phỏng vấn IT bằng AI', x: 190, y: 20, w: 280, h: 560 },
  actors: {
    Candidate: { name: 'Ứng viên', x: 70, y: 150 },
    Google: { name: 'Dịch vụ đăng nhập\nGoogle', x: 70, y: 340, system: true },
    Admin: { name: 'Quản trị viên', x: 70, y: 480 },
    AI: { name: 'Dịch vụ AI', x: 570, y: 205, system: true },
  },
  usecases: {
    G4: { label: 'Luyện phỏng vấn', x: 330, y: 75, focal: true },
    G3: { label: 'Đối chiếu và tối ưu\nCV theo JD', x: 330, y: 145 },
    G2: { label: 'Quản lý CV và JD', x: 330, y: 215 },
    G5: { label: 'Xem kết quả và\ntheo dõi tiến bộ', x: 330, y: 285 },
    G1: { label: 'Quản lý tài khoản', x: 330, y: 367 },
    G6: { label: 'Quản trị nội dung\nphỏng vấn', x: 330, y: 445 },
    G7: { label: 'Quản trị người dùng\nvà thống kê', x: 330, y: 525 },
  },
  associations: [
    'Candidate G4', 'Candidate G3', 'Candidate G2', 'Candidate G5', 'Candidate G1',
    'Google G1',
    'Admin G1', 'Admin G6', 'Admin G7',
    'AI G4', 'AI G3', 'AI G2', 'AI G5', 'AI G6',
  ],
};
