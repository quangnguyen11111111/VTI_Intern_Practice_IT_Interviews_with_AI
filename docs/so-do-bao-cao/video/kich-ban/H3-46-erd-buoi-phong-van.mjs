// Tác dụng: Kịch bản video H3.46 (ERD nhóm buổi phỏng vấn). Đối chiếu code 23/12/2026 (thư mục làm việc,
//   gồm thay đổi DATA-1 chưa commit ở InterviewSession.userId).
const S = 'backend/src/models/interview-session.model.ts';
const Q = 'backend/src/models/interview-question.model.ts';

export default {
  ma: 'H3.46',
  ten: 'ERD buổi phỏng vấn',
  loai: 'Sơ đồ thực thể – quan hệ',
  svg: 'erd/out/H3-46-erd-buoi-phong-van.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Hình H3.46 là ERD nhóm buổi phỏng vấn, chỉ vẽ luồng hội thoại theo lượt. Bốn collection: buổi phỏng vấn, câu hỏi trong buổi, bài nộp chấm điểm và kết quả chấm. Hai phần nhúng: trạng thái hội thoại trong buổi, và các lần ứng viên hỏi lại trong mỗi câu hỏi.',
    },
    {
      phan: 'Buổi – người dùng',
      noi: 'Một người dùng có nhiều buổi phỏng vấn. Trên nhánh chính, mã người dùng của buổi đang lưu kiểu chuỗi, không phải ObjectId; hình vẽ ở mức logic là tham chiếu, ghi ở chênh lệch E-02. Nhánh DATA-1 đang làm dở, chưa commit, đổi trường này sang ObjectId có tham chiếu người dùng, như đoạn code bên phải. Trường để không bắt buộc vì bản ghi cũ; khi tạo mới, kho dữ liệu luôn đòi chủ sở hữu.',
      nut: ['User', 'S'], duong: ['User>S'], chay: 'User>S',
      ket: 'khop', loi: 'E-02',
      code: { file: S, tu: 78, den: 92 },
    },
    {
      phan: 'Trạng thái buổi',
      noi: 'Bảy trạng thái khớp với sơ đồ trạng thái H3.10. Số phiên bản dùng cho khoá lạc quan: mỗi lần chuyển trạng thái phải khớp đúng trạng thái và phiên bản cũ. Có thêm giai đoạn lỗi khi sinh câu hay khi chấm, lý do bỏ dở do người dùng hay do không hoạt động, và cờ kết thúc sớm. Khớp với hình.',
      nut: ['S'],
      ket: 'khop',
      code: { file: S, tu: 85, den: 103 },
    },
    {
      phan: 'Thiết lập buổi',
      noi: 'Thông tin thiết lập gồm ngôn ngữ, chế độ luyện, kết quả đối chiếu đã dùng, các kỹ năng trọng tâm và ảnh chụp yêu cầu JD lúc tạo buổi. Đường nối từ kết quả đối chiếu là đúng ý nghĩa, nhưng mã kết quả đối chiếu và mã kỹ năng trọng tâm đang lưu kiểu chuỗi. Trạng thái hội thoại cũng lưu mã câu hỏi hiện tại và mã câu đã dùng bằng chuỗi. Chênh lệch E-02 nên ghi thêm các trường này. Trường chiến lược mặc định là kiểu cũ, hình không vẽ, ghi ở E-05.',
      nut: ['S', 'FA'], duong: ['FA>S'], chay: 'FA>S',
      ket: 'mot-phan', loi: 'E-02',
      code: { file: S, tu: 107, den: 133 },
    },
    {
      phan: 'Trạng thái hội thoại',
      noi: 'Trạng thái hội thoại nhúng trong buổi, không hoặc một: chỉ có ở buổi hội thoại theo lượt. Gồm giai đoạn, kế hoạch các ô câu hỏi, số câu chính đã hỏi, số câu nối tiếp đã dùng, độ lệch độ khó, lịch sử độ phủ và các câu kho đã dùng. Code khớp, còn thêm số lần hỏi AI, số lần hỏi lại, tín hiệu kỹ năng và kỹ năng CV, thuộc nhóm trường phụ E-06.',
      nut: ['S', 'CS'], duong: ['S>CS'], chay: 'S>CS',
      ket: 'khop', loi: 'E-06',
      code: { file: S, tu: 134, den: 160 },
    },
    {
      phan: 'Câu hỏi trong buổi',
      noi: 'Một buổi có nhiều câu hỏi, cặp mã buổi với thứ tự là duy nhất. Câu hỏi có thể lấy từ ngân hàng, không hoặc một câu kho; câu nối tiếp trỏ về câu cha trong cùng buổi, quan hệ tự tham chiếu. Ý chính được chép vào câu hỏi lúc hỏi, nên sửa ngân hàng sau đó không làm đổi kết quả buổi cũ. Khớp với hình.',
      nut: ['S', 'Q', 'BANK'], duong: ['S>Q', 'BANK>Q', 'Q>Q'], chay: 'Q>Q',
      ket: 'khop',
      code: { file: Q, tu: 186, den: 199 },
    },
    {
      phan: 'Hỏi lại',
      noi: 'Mỗi câu hỏi nhúng danh sách lần hỏi lại: câu ứng viên hỏi, lời đáp song ngữ, kết quả là đã làm rõ, từ chối vì xin đáp án, hết lượt hoặc nhắc lại do trả lời lạc đề, nguồn AI hay câu mẫu, và thời điểm. Bốn kết quả khớp với code. Code còn có cách nhận biết: tự phát hiện hay ứng viên bấm nút, cùng kiểu nhập.',
      nut: ['Q', 'CL'], duong: ['Q>CL'], chay: 'Q>CL',
      ket: 'khop',
      code: { file: Q, tu: 244, den: 263 },
    },
    {
      phan: 'Bài nộp và kết quả',
      noi: 'Mỗi lần nộp để chấm tạo một bài nộp có số phiên bản, duy nhất theo buổi, và mã thao tác duy nhất để chống gửi lặp. Khi chấm xong, trong cùng một giao dịch: tạo kết quả chấm, ghi điểm vào từng câu, chuyển buổi sang hoàn thành, rồi gắn mã kết quả vào bài nộp. Vì thế quan hệ bài nộp với kết quả là không hoặc một ở mỗi đầu, khớp với hình. Chấm lỗi rồi chấm lại tạo bài nộp mới.',
      nut: ['S', 'SUB', 'RES'], duong: ['S>SUB', 'SUB>RES'], chay: 'SUB>RES',
      ket: 'khop',
      code: { file: 'backend/src/services/interview/InterviewOperationProcessor.ts', tu: 505, den: 524 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.46. Bốn collection, hai phần nhúng và chín quan hệ khớp với model. Chênh lệch duy nhất là kiểu dữ liệu: nhiều mã tham chiếu trong buổi phỏng vấn lưu bằng chuỗi. Mã người dùng đang được nhánh DATA-1 sửa; các mã trong thiết lập và trạng thái hội thoại cần ghi thêm vào E-02 hoặc đổi kiểu cùng đợt.',
      bang: [
        ['Người dùng 1 – n buổi (userId: DATA-1 đang đổi sang ObjectId)', 'khop', 'E-02'],
        ['Bảy trạng thái, khoá lạc quan', 'khop'],
        ['fitAssessmentId, focusSkillIds… lưu chuỗi', 'mot-phan', 'E-02'],
        ['Trạng thái hội thoại 0..1, nhúng', 'khop'],
        ['Câu hỏi: duy nhất (buổi, thứ tự), câu kho, câu cha', 'khop'],
        ['Hỏi lại: bốn kết quả', 'khop'],
        ['Bài nộp – kết quả trong một giao dịch', 'khop'],
      ],
    },
  ],
};
