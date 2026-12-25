// Tác dụng: Kịch bản video H3.4 (use case quản lý CV và JD). Đối chiếu code 23/12/2026.
const R = 'backend/src/routes/intake.route.ts';
const C = 'backend/src/controllers/intake.controller.ts';

export default {
  ma: 'H3.4',
  ten: 'Quản lý CV và JD',
  loai: 'Biểu đồ use case',
  svg: 'use-case/out/H3-04-use-case-jd-cv.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.4 phân rã nhóm quản lý CV và JD. Ứng viên tải JD, tải CV, xem kết quả bóc tách và xoá tài liệu. Dịch vụ AI tham gia hai use case tải lên, vì AI bóc tách nội dung tài liệu thành dữ liệu có cấu trúc. Vòng đời của tài liệu đã được nói ở video H3.12.',
    },
    {
      phan: 'Tải JD, tải CV',
      noi: 'Tải JD và tải CV là hai đường dẫn riêng, cùng đi qua kiểm tra đăng nhập, hạn mức ngày, nhận tệp, kiểm chữ ký tệp và kiểm dữ liệu. Mũi tên tới dịch vụ AI đúng: sau khi tệp qua kiểm tra chất lượng, AI bóc tách nội dung. Khi AI lỗi, hệ thống dùng bộ bóc tách bằng luật thay thế.',
      nut: ['U1', 'U2', 'Candidate', 'AI'], duong: ['Candidate>U1', 'Candidate>U2', 'AI>U1', 'AI>U2'], chay: 'AI>U2',
      ket: 'khop',
      code: { file: R, tu: 28, den: 48 },
    },
    {
      phan: 'Đồng ý xử lý CV',
      noi: 'Đồng ý cho xử lý dữ liệu CV là phần mở rộng của tải CV, với điều kiện chưa đồng ý. Code khớp: chưa đồng ý thì máy chủ trả lỗi 403, giao diện hiện ô đồng ý ở bước tải CV. Như đã nói ở H3.3, thiết kế còn thiếu use case rút lại đồng ý, mã M1.',
      nut: ['U3', 'U2'], duong: ['U3>U2'], chay: 'U3>U2',
      ket: 'khop', loi: 'M1',
      code: { file: C, tu: 81, den: 85 },
    },
    {
      phan: 'Xem kết quả',
      noi: 'Xem kết quả bóc tách: danh sách JD và CV của chính ứng viên, kèm kỹ năng và yêu cầu đã bóc tách. Code khớp: có đường dẫn liệt kê cho từng loại tài liệu.',
      nut: ['Candidate', 'U4'], duong: ['Candidate>U4'], chay: 'Candidate>U4',
      ket: 'khop',
      code: { file: R, tu: 50, den: 55 },
    },
    {
      phan: 'Hiệu chỉnh',
      noi: 'Hiệu chỉnh kết quả bóc tách là phần mở rộng của xem kết quả, khi ứng viên phát hiện sai sót. Code khớp: có đường dẫn sửa cho CV và cho JD, chỉ chủ sở hữu sửa được, và lần sửa được đánh dấu để các bước sau biết hồ sơ đã chỉnh tay.',
      nut: ['U5', 'U4'], duong: ['U5>U4'], chay: 'U5>U4',
      ket: 'khop',
      code: { file: R, tu: 57, den: 62 },
    },
    {
      phan: 'Xoá',
      noi: 'Xoá JD hoặc CV: hồ sơ bị xoá hẳn, kèm mọi đánh giá độ phù hợp đang dùng hồ sơ đó. Khớp với hình. Như ở video H3.12, hai lệnh xoá chưa nằm trong một giao dịch.',
      nut: ['Candidate', 'U6'], duong: ['Candidate>U6'], chay: 'Candidate>U6',
      ket: 'khop',
      code: { file: C, tu: 143, den: 152 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.4. Cả sáu use case và hai quan hệ mở rộng đều có trong code, mũi tên tới dịch vụ AI đúng chỗ. Điểm cần bổ sung là use case rút lại đồng ý xử lý CV, đã nêu ở H3.3.',
      bang: [
        ['Tải JD, tải CV + AI bóc tách', 'khop'],
        ['Đồng ý xử lý CV «extend» [chưa đồng ý]', 'khop', 'M1'],
        ['Xem kết quả bóc tách', 'khop'],
        ['Hiệu chỉnh «extend» [phát hiện sai sót]', 'khop'],
        ['Xoá JD / CV, xoá đánh giá liên quan', 'khop'],
      ],
    },
  ],
};
