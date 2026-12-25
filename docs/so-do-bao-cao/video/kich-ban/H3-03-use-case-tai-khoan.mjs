// Tác dụng: Kịch bản video H3.3 (use case quản lý tài khoản). Đối chiếu code 23/12/2026.
const R = 'backend/src/routes/';
const A = 'backend/src/services/auth/';

export default {
  ma: 'H3.3',
  ten: 'Quản lý tài khoản',
  loai: 'Biểu đồ use case',
  svg: 'use-case/out/H3-03-use-case-tai-khoan.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.3 phân rã nhóm quản lý tài khoản. Tác nhân trừu tượng người dùng gom các việc chung của ứng viên và quản trị viên: đăng nhập, khôi phục mật khẩu, quản lý thông tin cá nhân, đăng xuất. Riêng ứng viên có thêm đăng ký, đồng ý xử lý dữ liệu CV và xoá tài khoản.',
    },
    {
      phan: 'Tổng quát hoá',
      noi: 'Hai mũi tên tam giác rỗng nói rằng ứng viên và quản trị viên đều là người dùng, nên kế thừa bốn use case chung. Code khớp: cả hai vai trò đăng nhập qua cùng một đường dẫn, phân biệt bằng trường vai trò trong token.',
      nut: ['Candidate', 'Member', 'Admin'], duong: ['Candidate>Member', 'Admin>Member'], chay: 'Admin>Member',
      ket: 'khop',
      code: { file: R + 'auth.route.ts', tu: 52, den: 58 },
    },
    {
      phan: 'Đăng ký',
      noi: 'Đăng ký tài khoản chỉ dành cho ứng viên. Code khớp: đăng ký công khai luôn gán vai trò ứng viên và trạng thái hoạt động, không ai tự đăng ký làm quản trị viên được.',
      nut: ['Candidate', 'U1'], duong: ['Candidate>U1'], chay: 'Candidate>U1',
      ket: 'khop',
      code: { file: A + 'register-login.ts', tu: 39, den: 48 },
    },
    {
      phan: 'Đăng nhập Google',
      noi: 'Đăng nhập bằng Google là phần mở rộng của đăng nhập, khi người dùng chọn Google. Code làm nhiều hơn thế: lần đầu đăng nhập Google mà chưa có tài khoản thì hệ thống tự tạo tài khoản ứng viên; có tài khoản cùng email Gmail thì tự liên kết. Tức là use case này còn mở rộng cả đăng ký. Mã M2.',
      nut: ['U3', 'U2', 'U1', 'Google'], duong: ['U3>U2', 'Google>U3'], chay: 'U3>U2',
      ket: 'mot-phan', loi: 'M2',
      code: { file: A + 'google-login.ts', tu: 84, den: 95 },
    },
    {
      phan: 'Đồng ý xử lý CV',
      noi: 'Đồng ý cho xử lý dữ liệu CV. Code lưu thời điểm đồng ý, và chặn tải CV khi chưa đồng ý. Nhưng cùng hàm này cho phép rút lại đồng ý, mà hình không có use case rút lại. Rút lại hiện chỉ xoá thời điểm đồng ý; các CV đã lưu vẫn còn. Đề xuất thêm use case và chênh lệch GAP-09. Mã M1.',
      nut: ['Candidate', 'U9'], duong: ['Candidate>U9'], chay: 'Candidate>U9',
      ket: 'mot-phan', loi: 'M1',
      code: { file: A + 'ProfileService.ts', tu: 47, den: 52 },
    },
    {
      phan: 'Xoá tài khoản',
      noi: 'Xoá tài khoản và toàn bộ dữ liệu. Code yêu cầu nhập mật khẩu, hoặc gõ câu xác nhận với tài khoản Google, rồi xoá CV, JD, đánh giá độ phù hợp, buổi phỏng vấn, hạn mức, token và tài khoản trong một giao dịch. Lỗi giữa chừng thì không mất gì. Khớp với hình.',
      nut: ['Candidate', 'U10'], duong: ['Candidate>U10'], chay: 'Candidate>U10',
      ket: 'khop',
      code: { file: A + 'account-deletion.ts', tu: 65, den: 75 },
    },
    {
      phan: 'Khôi phục mật khẩu',
      noi: 'Khôi phục mật khẩu: người dùng nhận mã OTP qua email rồi đặt mật khẩu mới. Mã OTP được băm trước khi lưu, và có giữ chỗ chống gửi dồn dập. Khớp với hình.',
      nut: ['Member', 'U4'], duong: ['Member>U4'], chay: 'Member>U4',
      ket: 'khop',
      code: { file: R + 'auth.route.ts', tu: 63, den: 67 },
    },
    {
      phan: 'Thông tin cá nhân',
      noi: 'Quản lý thông tin cá nhân: xem và sửa hồ sơ, đổi mật khẩu. Code có đủ trong nhóm đường dẫn hồ sơ và đường dẫn đổi mật khẩu. Khớp với hình.',
      nut: ['Member', 'U7'], duong: ['Member>U7'], chay: 'Member>U7',
      ket: 'khop',
      code: { file: R + 'profile.route.ts', tu: 12, den: 15 },
    },
    {
      phan: 'Đăng xuất',
      noi: 'Đăng xuất: token làm mới bị thu hồi phía máy chủ, không chỉ xoá ở trình duyệt. Khớp với hình.',
      nut: ['Member', 'U8'], duong: ['Member>U8', 'Member>U2'], chay: 'Member>U8',
      ket: 'khop',
      code: { file: R + 'auth.route.ts', tu: 57, den: 58 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.3. Tám use case đều có trong code. Hai chỗ cần sửa hình: đăng nhập Google còn tự tạo và liên kết tài khoản, nên phải mở rộng cả đăng ký; và cần thêm use case rút lại đồng ý xử lý CV, kèm xử lý các CV đã lưu khi rút.',
      bang: [
        ['Ứng viên, quản trị viên kế thừa người dùng', 'khop'],
        ['Đăng ký (luôn là ứng viên)', 'khop'],
        ['Google: còn tạo và liên kết tài khoản', 'mot-phan', 'M2'],
        ['Đồng ý xử lý CV, thiếu rút lại', 'mot-phan', 'M1'],
        ['Xoá tài khoản trong một giao dịch', 'khop'],
        ['Khôi phục mật khẩu bằng OTP', 'khop'],
        ['Thông tin cá nhân, đổi mật khẩu', 'khop'],
        ['Đăng xuất (thu hồi token)', 'khop'],
      ],
    },
  ],
};
