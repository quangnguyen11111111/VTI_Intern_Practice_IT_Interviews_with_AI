// Tác dụng: Hình 3.6a - Phân rã: Thiết lập buổi phỏng vấn (nhóm Luyện phỏng vấn).
//   Góc nhìn: nghiệp vụ thiết kế. Nguồn tham khảo: routes/interview.route.ts (POST /, /generate-from-jd,
//   /setup-suggestion, /:id/practice-topics), services/selection/* (chọn câu từ ngân hàng + AI cá nhân hoá)
//   (kiểm 22/12/2026). Chế độ luyện (Bám mục tiêu / Vừa sức / Lấp lỗ hổng) chỉ có khi có đánh giá độ phù
//   hợp JD-CV. Ba cách thiết lập là tổng quát hoá của "Thiết lập buổi phỏng vấn" (tam giác rỗng).
//   Toạ độ (px, trục y hướng xuống) đặt tay để mọi đường nối là đoạn thẳng, không cắt nhau.
//   Vẽ: node _ve-use-case.mjs H3-06a

export default {
  boundary: { title: 'Luyện phỏng vấn: thiết lập buổi', x: 120, y: 20, w: 370, h: 390 },
  actors: {
    Candidate: { name: 'Ứng viên', x: 50, y: 190 },
    AI: { name: 'Dịch vụ AI', x: 220, y: 470, system: true },
  },
  usecases: {
    U1: { label: 'Thiết lập buổi\nphỏng vấn', x: 220, y: 217, focal: true },
    U2: { label: 'Chọn chế độ luyện', x: 395, y: 70 },
    U1a: { label: 'Thiết lập theo\nJD và CV', x: 395, y: 160 },
    U1b: { label: 'Thiết lập theo\nvị trí và cấp độ', x: 395, y: 260 },
    U1c: { label: 'Luyện lại một\nchủ đề yếu', x: 395, y: 355 },
  },
  associations: ['Candidate U1', 'AI.T U1'],
  generalizations: [
    { from: 'U1a', to: 'U1' },
    { from: 'U1b', to: 'U1' },
    { from: 'U1c', to: 'U1' },
  ],
  includes: [{ from: 'U1a', to: 'U2', label: [455, 115] }],
};
