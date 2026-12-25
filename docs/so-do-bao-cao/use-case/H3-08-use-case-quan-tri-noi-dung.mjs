// Tác dụng: Hình 3.8 - Phân rã nhóm "Quản trị nội dung phỏng vấn".
//   Góc nhìn: nghiệp vụ thiết kế (mã nguồn đi theo thiết kế). Bản 23/12/2026: quy trình nội dung theo thực
//   tế các hệ thống lớn: biên soạn -> gửi duyệt -> duyệt và phát hành -> ngừng dùng. Bước gửi duyệt chưa
//   có trong mã nguồn (GAP-01, bảng chênh lệch mục 7 của danh sách sơ đồ), hình vẫn vẽ theo thiết kế.
//   Kỹ năng đề xuất do hệ thống tự gom từ thuật ngữ chưa khớp (quy tắc nghiệp vụ, không phải tác nhân).
//   Toạ độ (px, trục y hướng xuống) đặt tay để mọi đường nối là đoạn thẳng, không cắt nhau.
//   Vẽ: node _ve-use-case.mjs H3-08

export default {
  boundary: { title: 'Quản trị nội dung phỏng vấn', x: 110, y: 20, w: 410, h: 560 },
  actors: {
    Admin: { name: 'Quản trị viên', x: 50, y: 270 },
    AI: { name: 'Dịch vụ AI', x: 565, y: 250, system: true },
  },
  usecases: {
    U1: { label: 'Quản lý vị trí,\ncấp độ, công nghệ', x: 210, y: 75 },
    U3: { label: 'Quản lý cây kỹ năng', x: 210, y: 155 },
    U2: { label: 'Duyệt kỹ năng\nđược đề xuất', x: 435, y: 155 },
    U4: { label: 'Biên soạn câu hỏi', x: 210, y: 235 },
    U5: { label: 'Soạn nháp câu hỏi\nbằng AI', x: 435, y: 245 },
    U8: { label: 'Duyệt và phát hành\ncâu hỏi', x: 210, y: 320, focal: true },
    U6: { label: 'Rà soát câu hỏi\nbằng AI', x: 435, y: 335 },
    U9: { label: 'Ngừng sử dụng câu hỏi', x: 228, y: 400 },
    U10: { label: 'Quản lý khung\nbuổi phỏng vấn', x: 210, y: 467 },
    U11: { label: 'Cấu hình chính sách\nchấm độ phù hợp', x: 210, y: 540 },
  },
  associations: [
    'Admin U1', 'Admin U3', 'Admin U4', 'Admin U8', 'Admin U9', 'Admin U10', 'Admin U11',
    'AI U5', 'AI U6',
  ],
  extends: [
    { from: 'U2', to: 'U3', cond: 'có kỹ năng\nchờ duyệt', label: 'above' },
    { from: 'U5', to: 'U4', cond: 'soạn hàng loạt', label: 'above' },
    { from: 'U6', to: 'U8', cond: 'cần ý kiến AI', label: 'above' },
  ],
};
