// Tác dụng: Hình 3.5 - Phân rã nhóm "Đối chiếu và tối ưu CV theo JD".
//   Góc nhìn: nghiệp vụ thiết kế. Nguồn tham khảo: routes/fit.route.ts, services/fit/TailoredCvService.ts,
//   RewriteAllService, client/src/features/CvJdWorkspace (xuất DOCX/PDF thực hiện ở trình duyệt) (kiểm 22/12/2026).
//   Đánh giá độ phù hợp không gọi AI (0 token); chỉ gợi ý sửa CV gọi Dịch vụ AI.
//   Toạ độ (px, trục y hướng xuống) đặt tay để mọi đường nối là đoạn thẳng, không cắt nhau.
//   Vẽ: node _ve-use-case.mjs H3-05

export default {
  boundary: { title: 'Đối chiếu và tối ưu CV theo JD', x: 110, y: 20, w: 410, h: 530 },
  actors: {
    Candidate: { name: 'Ứng viên', x: 45, y: 285 },
    AI: { name: 'Dịch vụ AI', x: 565, y: 265, system: true },
  },
  usecases: {
    U1: { label: 'Đánh giá độ phù hợp\nCV với JD', x: 200, y: 130 },
    U2: { label: 'Xác nhận kỹ năng\nchưa rõ bằng chứng', x: 430, y: 75 },
    U3: { label: 'So sánh với lần\nđánh giá trước', x: 430, y: 185 },
    U4: { label: 'Soạn CV theo JD', x: 200, y: 300, focal: true },
    U5: { label: 'Nhận gợi ý sửa\ntừng mục', x: 430, y: 255 },
    U6: { label: 'Nhận gợi ý sửa\ntất cả', x: 430, y: 345 },
    U8: { label: 'Xem điểm ước tính', x: 430, y: 445 },
    U7: { label: 'Giữ hoặc bỏ\nđề xuất', x: 200, y: 420 },
    U9: { label: 'Xuất CV ra\nDOCX hoặc PDF', x: 200, y: 505 },
  },
  associations: ['Candidate U1', 'Candidate U4', 'Candidate U7', 'Candidate U9', 'AI U5', 'AI U6'],
  extends: [
    { from: 'U2', to: 'U1', cond: 'có yêu cầu\ncần xác nhận', label: 'below' },
    { from: 'U3', to: 'U1', cond: 'đã có lần trước', label: 'below' },
    { from: 'U5', to: 'U4', label: 'above' },
    { from: 'U6', to: 'U4', label: 'below' },
  ],
  includes: [{ from: 'U4', to: 'U8', label: 'below' }],
};
