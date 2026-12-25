// Tác dụng: Kịch bản video H3.6a (use case thiết lập buổi phỏng vấn). Đối chiếu code 23/12/2026.
const R = 'backend/src/routes/interview.route.ts';
const V = 'backend/src/validators/interview.validator.ts';

export default {
  ma: 'H3.6a',
  ten: 'Luyện phỏng vấn: thiết lập buổi',
  loai: 'Biểu đồ use case',
  svg: 'use-case/out/H3-06a-use-case-thiet-lap-buoi-phong-van.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Nhóm luyện phỏng vấn được tách làm hai biểu đồ. H3.6a là phần thiết lập buổi: ứng viên thiết lập một buổi phỏng vấn theo một trong ba cách, là ba use case con nối bằng quan hệ tổng quát hoá. Dịch vụ AI tham gia lúc chuẩn bị câu hỏi.',
    },
    {
      phan: 'Thiết lập buổi',
      noi: 'Use case gốc: thiết lập buổi phỏng vấn. Code có một đường dẫn tạo buổi, qua kiểm tra đăng nhập, vai trò, dữ liệu và hạn mức tạo buổi. Ba cách thiết lập dùng chung đường dẫn này, chỉ khác dữ liệu gửi lên. Khớp với quan hệ tổng quát hoá.',
      nut: ['Candidate', 'U1'], duong: ['Candidate>U1'], chay: 'Candidate>U1',
      ket: 'khop',
      code: { file: R, tu: 172, den: 179 },
    },
    {
      phan: 'Vai trò của AI',
      noi: 'Mũi tên tới dịch vụ AI: khi buổi được chuẩn bị, câu hỏi lấy từ ngân hàng câu hỏi trước. AI chỉ cá nhân hoá câu hỏi theo CV, và là lớp dự phòng cuối khi ngân hàng thiếu câu. Mũi tên đúng, nhưng thuyết minh cần nói rõ AI là lớp phụ, như đã nêu ở lỗi S3 của H3.10.',
      nut: ['AI', 'U1'], duong: ['AI>U1'], chay: 'AI>U1',
      ket: 'khop', loi: 'S3',
      code: { file: 'backend/src/services/interview/InterviewOperationProcessor.ts', tu: 164, den: 173 },
    },
    {
      phan: 'Theo JD và CV',
      noi: 'Cách thứ nhất: thiết lập theo JD và CV, dựa trên một bản đánh giá độ phù hợp. Cách này bao gồm chọn chế độ luyện. Code khớp: chế độ luyện chỉ được gửi khi có bản đánh giá độ phù hợp, nếu không máy chủ từ chối.',
      nut: ['U1a', 'U2', 'U1'], duong: ['U1a>U1', 'U1a>U2'], chay: 'U1a>U2',
      ket: 'khop',
      code: { file: V, tu: 21, den: 37 },
    },
    {
      phan: 'Ba chế độ luyện',
      noi: 'Chọn chế độ luyện có ba giá trị: bám sát JD, cân chỉnh theo năng lực, và tập trung vào lỗ hổng. Hệ thống còn có đường dẫn gợi ý chế độ phù hợp từ bản đánh giá, để giao diện chọn sẵn.',
      nut: ['U2'], duong: ['U1a>U2'],
      ket: 'khop',
      code: { file: R, tu: 200, den: 207 },
    },
    {
      phan: 'Vị trí, cấp độ',
      noi: 'Cách thứ hai: thiết lập theo vị trí và cấp độ, chọn công nghệ, không cần JD hay CV. Đây là luồng thủ công; vị trí ngoài phạm vi ngân hàng câu hỏi chỉ dùng được cách này. Khớp với hình.',
      nut: ['U1b', 'U1'], duong: ['U1b>U1'], chay: 'U1b>U1',
      ket: 'khop',
      code: { file: V, tu: 13, den: 20 },
    },
    {
      phan: 'Chủ đề yếu',
      noi: 'Cách thứ ba: luyện lại một chủ đề yếu, từ trang kết quả của buổi trước. Hệ thống lấy các chủ đề điểm thấp, ứng viên chọn tối đa vài chủ đề, rồi tạo buổi tập trung vào đó. Code khớp: danh sách chủ đề trọng tâm không được đi kèm bản đánh giá độ phù hợp.',
      nut: ['U1c', 'U1'], duong: ['U1c>U1'], chay: 'U1c>U1',
      ket: 'khop',
      code: { file: V, tu: 42, den: 45 },
    },
    {
      phan: 'Hai điểm phụ',
      noi: 'Hai điểm phụ ở phía code, không phải lỗi của hình. Một: giá trị mặc định của API là kiểu phỏng vấn cũ, chỉ có giao diện luôn gửi kiểu hội thoại theo lượt, mã L4. Hai: còn một đường dẫn tạo buổi thẳng từ tệp JD, nhưng giao diện không còn gọi tới, nên nên gỡ, đề xuất mã L5.',
      nut: ['U1'],
      ket: 'khop', loi: 'L4',
      code: { file: R, tu: 181, den: 190 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.6a. Ba cách thiết lập buổi, quan hệ bao gồm chọn chế độ luyện, và mũi tên tới dịch vụ AI đều khớp với code. Chỉ cần thuyết minh nói rõ AI là lớp phụ sau ngân hàng câu hỏi; hai điểm còn lại là dọn code.',
      bang: [
        ['Thiết lập buổi (một đường dẫn chung)', 'khop'],
        ['AI: cá nhân hoá + dự phòng sau ngân hàng', 'khop', 'S3'],
        ['Theo JD và CV «include» chọn chế độ', 'khop'],
        ['Theo vị trí và cấp độ', 'khop'],
        ['Luyện lại chủ đề yếu', 'khop'],
        ['API mặc định STANDARD', 'khop', 'L4'],
        ['Đường dẫn tạo buổi từ tệp JD không dùng', 'khop', 'L5'],
      ],
    },
  ],
};
