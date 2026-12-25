// Tác dụng: Hình 3.6b - Phân rã: Tham gia buổi phỏng vấn (nhóm Luyện phỏng vấn).
//   Góc nhìn: nghiệp vụ thiết kế. Nguồn tham khảo: routes/interview.route.ts (/:id/turns intent CLARIFY,
//   /:id/transcribe, /:id/avatar/*, /:id/abandon), services/conversation/* (kiểm 22/12/2026).
//   Bản 23/12/2026: nhận dạng / tổng hợp giọng nói và người phỏng vấn ảo gộp vào "Dịch vụ AI"; chỉ nối
//   Dịch vụ AI với use case gốc, các use case mở rộng chạy bên trong buổi và dùng Dịch vụ AI qua ngữ cảnh
//   của use case gốc. Chấm điểm cuối buổi do hệ thống tự thực hiện sau lượt cuối, kết quả xem ở H3.7.
//   Bố cục: "Kết thúc sớm" đặt phía trên để Dịch vụ AI nối thẳng xuống use case gốc mà không cắt đường nào.
//   Toạ độ (px, trục y hướng xuống) đặt tay để mọi đường nối là đoạn thẳng, không cắt nhau.
//   Vẽ: node _ve-use-case.mjs H3-06b

export default {
  boundary: { title: 'Luyện phỏng vấn: tham gia buổi', x: 120, y: 20, w: 430, h: 445 },
  actors: {
    Candidate: { name: 'Ứng viên', x: 50, y: 150 },
    AI: { name: 'Dịch vụ AI', x: 215, y: 515, system: true },
  },
  usecases: {
    U8: { label: 'Kết thúc sớm\nbuổi phỏng vấn', x: 210, y: 85 },
    U3: { label: 'Trả lời câu hỏi\ntheo lượt', x: 215, y: 240, focal: true },
    U7: { label: 'Đặt câu hỏi cho người\nphỏng vấn cuối buổi', x: 440, y: 80 },
    U6: { label: 'Hỏi lại người\nphỏng vấn', x: 440, y: 180 },
    U4: { label: 'Trả lời bằng\ngiọng nói', x: 440, y: 300 },
    U5: { label: 'Phỏng vấn qua cuộc gọi\nvideo với người phỏng vấn ảo', x: 430, y: 425 },
  },
  associations: ['Candidate U8', 'Candidate U3', 'AI.T U3'],
  extends: [
    { from: 'U7', to: 'U3', cond: 'đến câu kết', label: 'above' },
    { from: 'U6', to: 'U3', cond: 'chưa rõ câu hỏi', label: 'below' },
    { from: 'U4', to: 'U3', cond: 'chọn nói', label: 'below' },
    { from: 'U5', to: 'U3', cond: 'vào phòng gọi', label: 'below' },
  ],
  includes: [{ from: 'U5', to: 'U4', label: 'right' }],
};
