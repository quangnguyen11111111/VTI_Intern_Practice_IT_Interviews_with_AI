// Tác dụng: Kịch bản video H3.45 (ERD nhóm ngân hàng câu hỏi và khung buổi phỏng vấn). Đối chiếu code 23/12/2026.
const Q = 'backend/src/models/question-bank-item.model.ts';
const QS = 'backend/src/services/question/QuestionBankAdminService.ts';

export default {
  ma: 'H3.45',
  ten: 'ERD ngân hàng câu hỏi',
  loai: 'Sơ đồ thực thể – quan hệ',
  svg: 'erd/out/H3-45-erd-ngan-hang-cau-hoi.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Hình H3.45 là ERD nhóm ngân hàng câu hỏi và khung buổi phỏng vấn. Câu hỏi nhúng hai danh sách: ý chính cần nêu, dùng để chấm độ phủ câu trả lời, và câu hỏi nối tiếp. Khung buổi phỏng vấn quy định phân bố độ khó và loại câu cho từng cặp vị trí – cấp độ.',
    },
    {
      phan: 'Câu hỏi',
      noi: 'Câu hỏi có mã duy nhất, nội dung và đáp án mẫu song ngữ, độ khó từ một đến năm, loại câu và nguồn: biên soạn hay AI nháp. Câu hỏi gắn nhiều – nhiều với vị trí, cấp độ, công nghệ và kỹ năng qua bốn mảng mã, mỗi mảng có chỉ mục kèm trạng thái để lọc nhanh khi chọn câu. Khớp với hình.',
      nut: ['Q', 'Role', 'Level', 'Tech', 'Skill'], duong: ['Q>Role', 'Q>Level', 'Q>Tech', 'Q>Skill'],
      ket: 'khop',
      code: { file: Q, tu: 186, den: 205 },
    },
    {
      phan: 'Ý chính',
      noi: 'Mỗi ý chính có mã, nhãn song ngữ, trọng số, cờ bắt buộc, các cách nói tương đương và các phát biểu sai hay gặp, cùng kỹ năng liên quan có thể trống. Bộ đánh giá độ phủ dùng các trường này để biết ứng viên đã nêu ý nào, nói sai ý nào. Khớp với hình.',
      nut: ['Q', 'KP', 'Skill'], duong: ['Q>KP', 'KP>Skill'], chay: 'Q>KP',
      ket: 'khop',
      code: { file: Q, tu: 101, den: 115 },
    },
    {
      phan: 'Luật xuất bản',
      noi: 'Hình ghi quan hệ một – một hoặc nhiều ý chính, và chú thích: tổng trọng số bằng một mới được xuất bản. Code kiểm đúng cả hai khi xuất bản. Code còn một luật nữa: câu đã xuất bản phải có ít nhất hai câu nối tiếp; chú thích nên ghi thêm luật này. Câu đã xuất bản thì không sửa được, muốn đổi nội dung phải ngừng dùng rồi tạo câu mới.',
      nut: ['Q', 'KP', 'FU'],
      ket: 'khop',
      code: { file: QS, tu: 164, den: 180 },
    },
    {
      phan: 'Câu nối tiếp',
      noi: 'Câu nối tiếp có ngưỡng độ phủ: câu trả lời phủ dưới ngưỡng thì hỏi tiếp; mục đích là hỏi lại ý còn thiếu hay đào sâu, và mã ý chính nhắm tới. Phần này khớp. Nhưng đường nối câu nối tiếp trỏ sang một câu hỏi khác trong ngân hàng không có tác dụng: seed và dịch vụ soạn câu luôn ghi trống, không đoạn code nào đọc trường này. Đề xuất mã L7: bỏ đường nối khỏi hình hoặc ghi là chưa dùng.',
      nut: ['Q', 'FU'], duong: ['Q>FU', 'FU>Q'], chay: 'FU>Q',
      ket: 'mot-phan', loi: 'L7',
      code: { file: Q, tu: 117, den: 129 },
    },
    {
      phan: 'Trạng thái và phiên bản',
      noi: 'Trạng thái có bốn giá trị: nháp, chờ duyệt, đã xuất bản, ngừng dùng. Chưa có thao tác nào chuyển sang chờ duyệt, đã nói ở video H3.14, mã GAP-01. Trường phiên bản thì luôn bằng một: tạo câu ghi một, và vì câu đã xuất bản không sửa được nên không bao giờ tăng; câu mới thay thế cũng không trỏ về câu cũ. Trường này hiện không mang thông tin, cũng thuộc L7.',
      nut: ['Q'],
      ket: 'chua-co', loi: 'GAP-01',
      code: { file: Q, tu: 205, den: 215 },
    },
    {
      phan: 'Khung buổi phỏng vấn',
      noi: 'Khung buổi phỏng vấn thuộc đúng một vị trí và một cấp độ, khớp hai đường nối. Model kiểm tra tổng phân bố độ khó bằng số câu. Khi tạo buổi, hệ thống tìm khung đã xuất bản theo vị trí và cấp độ; không có thì dùng khung mặc định. Số câu thật luôn là năm: khung được co giãn tỉ lệ về năm câu, nên số câu trong khung chỉ đóng vai mẫu số.',
      nut: ['BP', 'Role', 'Level'], duong: ['Role>BP', 'Level>BP'], chay: 'Role>BP',
      ket: 'khop',
      code: { file: 'backend/src/services/selection/QuestionSelectionService.ts', tu: 108, den: 120 },
    },
    {
      phan: 'Ngân sách hỏi AI',
      noi: 'Trường ngân sách hỏi tiếp bằng AI của khung không được logic nào đọc. Số câu nối tiếp do AI sinh trong một buổi bị giới hạn bằng hằng số hai trong code, giống nhau cho mọi vị trí và cấp độ. Như vậy quản trị viên sửa trường này không có tác dụng. Đề xuất mã M13: hoặc cho bộ quyết định lượt đọc giá trị từ khung, hoặc bỏ trường khỏi hình và form quản trị.',
      nut: ['BP'],
      ket: 'chua-co', loi: 'M13',
      code: { file: 'backend/src/services/conversation/TurnDecider.ts', tu: 98, den: 106 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.45. Cấu trúc câu hỏi, ý chính, câu nối tiếp và khung buổi khớp với model, luật xuất bản được kiểm đúng. Còn lại: trạng thái chờ duyệt chưa có thao tác, GAP-01; ngân sách hỏi AI của khung không có tác dụng, M13; hai trường không mang thông tin là câu hỏi đích của câu nối tiếp và phiên bản câu hỏi, L7. Chú thích hình nên thêm luật ít nhất hai câu nối tiếp.',
      bang: [
        ['Câu hỏi n – n vị trí, cấp độ, công nghệ, kỹ năng', 'khop'],
        ['Ý chính, luật xuất bản (tổng trọng số = 1)', 'khop'],
        ['Thêm luật ≥ 2 câu nối tiếp vào chú thích', 'khop'],
        ['Câu nối tiếp → câu hỏi khác; phiên bản luôn 1', 'mot-phan', 'L7'],
        ['IN_REVIEW chưa có thao tác', 'chua-co', 'GAP-01'],
        ['Khung buổi theo vị trí + cấp độ, co về 5 câu', 'khop'],
        ['probeBudget không được dùng', 'chua-co', 'M13'],
      ],
    },
  ],
};
