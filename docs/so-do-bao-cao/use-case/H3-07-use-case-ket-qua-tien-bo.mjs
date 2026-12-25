// Tác dụng: Hình 3.7 - Phân rã nhóm "Xem kết quả và theo dõi tiến bộ".
//   Góc nhìn: nghiệp vụ thiết kế. Nguồn tham khảo: routes/interview.route.ts (/:id, /:id/evaluation/retry,
//   /history, /analytics, /:id/topic-progress), client/src/features/InterviewResult (kiểm 22/12/2026).
//   Toạ độ (px, trục y hướng xuống) đặt tay để mọi đường nối là đoạn thẳng, không cắt nhau.
//   Vẽ: node _ve-use-case.mjs H3-07

export default {
  boundary: { title: 'Xem kết quả và theo dõi tiến bộ', x: 120, y: 20, w: 395, h: 448 },
  actors: {
    Candidate: { name: 'Ứng viên', x: 45, y: 240 },
    AI: { name: 'Dịch vụ AI', x: 565, y: 318, system: true },
  },
  usecases: {
    U1: { label: 'Xem kết quả buổi\nphỏng vấn', x: 200, y: 190, focal: true },
    U2: { label: 'Xem lộ trình học\nđề xuất', x: 430, y: 75 },
    U3: { label: 'Xem đối chiếu\nkỹ năng với CV', x: 430, y: 190 },
    U4: { label: 'Yêu cầu chấm lại', x: 430, y: 345 },
    U5: { label: 'Xem lịch sử buổi\nphỏng vấn', x: 200, y: 320 },
    U6: { label: 'Xem thống kê\ntiến bộ', x: 200, y: 415 },
  },
  associations: ['Candidate U1', 'Candidate U5', 'Candidate U6', 'AI U4'],
  includes: [{ from: 'U1', to: 'U2', label: 'above' }],
  extends: [
    { from: 'U3', to: 'U1', cond: 'buổi theo\nJD và CV', label: 'below' },
    { from: 'U4', to: 'U1', cond: 'chấm điểm bị lỗi', label: 'below' },
  ],
};
