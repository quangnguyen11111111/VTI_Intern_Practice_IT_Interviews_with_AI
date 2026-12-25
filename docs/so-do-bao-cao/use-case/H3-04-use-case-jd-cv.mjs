// Tác dụng: Hình 3.4 - Phân rã nhóm "Quản lý CV và JD".
//   Góc nhìn: nghiệp vụ thiết kế. Nguồn tham khảo: routes/intake.route.ts, services/intake/*,
//   middlewares/intake-quota.middleware.ts (kiểm 22/12/2026). Hạn mức tài liệu/ngày và kiểm tra chất
//   lượng tài liệu là quy tắc nghiệp vụ, ghi trong đặc tả use case, không vẽ thành use case.
//   Toạ độ (px, trục y hướng xuống) đặt tay để mọi đường nối là đoạn thẳng, không cắt nhau.
//   Vẽ: node _ve-use-case.mjs H3-04

export default {
  boundary: { title: 'Quản lý CV và JD', x: 130, y: 20, w: 340, h: 400 },
  actors: {
    Candidate: { name: 'Ứng viên', x: 50, y: 165 },
    AI: { name: 'Dịch vụ AI', x: 540, y: 60, system: true },
  },
  usecases: {
    U1: { label: 'Tải JD lên', x: 220, y: 75 },
    U2: { label: 'Tải CV lên', x: 220, y: 150 },
    U3: { label: 'Đồng ý cho xử lý\ndữ liệu CV', x: 385, y: 210 },
    U4: { label: 'Xem kết quả\nbóc tách', x: 220, y: 270 },
    U5: { label: 'Hiệu chỉnh kết quả\nbóc tách', x: 385, y: 330 },
    U6: { label: 'Xoá JD hoặc CV', x: 220, y: 380 },
  },
  associations: ['Candidate U1', 'Candidate U2', 'Candidate U4', 'Candidate U6', 'AI U1', 'AI U2'],
  extends: [
    { from: 'U3', to: 'U2', cond: 'chưa đồng ý', label: 'below' },
    { from: 'U5', to: 'U4', cond: 'phát hiện sai sót', label: 'below' },
  ],
};
