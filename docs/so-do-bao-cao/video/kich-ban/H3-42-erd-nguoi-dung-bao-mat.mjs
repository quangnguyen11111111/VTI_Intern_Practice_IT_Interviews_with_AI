// Tác dụng: Kịch bản video H3.42 (ERD nhóm người dùng và bảo mật). Đối chiếu code 23/12/2026.
const M = 'backend/src/models/';

export default {
  ma: 'H3.42',
  ten: 'ERD người dùng và bảo mật',
  loai: 'Sơ đồ thực thể – quan hệ',
  svg: 'erd/out/H3-42-erd-nguoi-dung-bao-mat.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Hình H3.42 là ERD nhóm người dùng và bảo mật, gồm bốn collection: người dùng, phiên đăng nhập, mã khôi phục mật khẩu và nhật ký kiểm toán. Cơ sở dữ liệu là MongoDB, nên đường nối là tham chiếu bằng ObjectId, không có khoá ngoại; tính toàn vẹn do tầng dịch vụ kiểm tra.',
    },
    {
      phan: 'Người dùng',
      noi: 'Người dùng: email duy nhất, mã tài khoản Google duy nhất khi có, vai trò, trạng thái, phiên bản xác thực và thời điểm đồng ý xử lý CV. Trong code, vai trò còn giá trị người phỏng vấn và trạng thái còn giá trị không hoạt động; hình cố ý không vẽ hai giá trị này vì đã loại khỏi phạm vi, ghi ở chênh lệch E-01.',
      nut: ['User'],
      ket: 'khop', loi: 'E-01',
      code: { file: M + 'user.model.ts', tu: 57, den: 66 },
    },
    {
      phan: 'Phiên đăng nhập',
      noi: 'Một người dùng có nhiều phiên đăng nhập, quan hệ một – nhiều. Code khớp: trường người dùng bắt buộc và tham chiếu tới người dùng. Có thêm một chỉ mục duy nhất từng phần: mỗi người dùng chỉ có một token còn hiệu lực cho mỗi phiên đăng nhập.',
      nut: ['User', 'RT'], duong: ['User>RT'], chay: 'User>RT',
      ket: 'khop',
      code: { file: M + 'refresh-token.model.ts', tu: 65, den: 70 },
    },
    {
      phan: 'Xoay vòng token',
      noi: 'Phiên đăng nhập lưu băm của token, không lưu token gốc. Mỗi lần làm mới, token cũ bị thu hồi và trỏ tới mã token thay thế, nên nếu token cũ bị dùng lại thì hệ thống phát hiện được. Khớp với các trường trên hình.',
      nut: ['RT'],
      ket: 'khop',
      code: { file: M + 'refresh-token.model.ts', tu: 31, den: 58 },
    },
    {
      phan: 'Mã khôi phục',
      noi: 'Mã khôi phục mật khẩu: lưu băm của email và băm của mã. Trường người dùng được để trống khi email không tồn tại, để kẻ dò không biết tài khoản nào có thật. Vì vậy quan hệ là không hoặc một người dùng – nhiều mã, khớp với ký hiệu trên hình.',
      nut: ['User', 'OTP'], duong: ['User>OTP'], chay: 'User>OTP',
      ket: 'khop',
      code: { file: M + 'password-reset-otp.model.ts', tu: 22, den: 37 },
    },
    {
      phan: 'Nhật ký kiểm toán',
      noi: 'Nhật ký kiểm toán: người thực hiện bắt buộc, tham chiếu người dùng, không sửa được sau khi ghi; đối tượng bị tác động có thể trống. Quan hệ một người dùng – nhiều bản ghi khớp với hình.',
      nut: ['User', 'AUD'], duong: ['User>AUD'], chay: 'User>AUD',
      ket: 'khop',
      code: { file: M + 'audit-log.model.ts', tu: 54, den: 64 },
    },
    {
      phan: 'Loại tài nguyên',
      noi: 'Hai chỗ lệch nhỏ ở nhật ký kiểm toán. Hình đánh dấu loại tài nguyên là bắt buộc, code để không bắt buộc. Danh sách loại tài nguyên không có chính sách chấm độ phù hợp, và kiểm tra thì thấy thao tác sửa, phát hành chính sách không ghi nhật ký nào. Như vậy câu thuyết minh mọi thao tác quản trị đều được ghi là chưa đúng. Đề xuất mã M10.',
      nut: ['AUD'],
      ket: 'mot-phan', loi: 'M10',
      code: { file: M + 'audit-log.model.ts', tu: 65, den: 77 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.42. Bốn collection và ba quan hệ khớp với model, các giá trị cố ý không vẽ đã ghi ở E-01. Cần sửa: dấu bắt buộc của loại tài nguyên, và hoặc thêm ghi nhật ký cho chính sách chấm, hoặc sửa thuyết minh. Còn giá trị nhật ký cũ SYSTEM_PROMPT trong loại đối tượng là dấu vết của trang đã gỡ, nên dọn.',
      bang: [
        ['Người dùng (bỏ INTERVIEWER, INACTIVE)', 'khop', 'E-01'],
        ['Người dùng 1 – n phiên đăng nhập', 'khop'],
        ['Token băm, xoay vòng, phát hiện dùng lại', 'khop'],
        ['Người dùng 0..1 – n mã khôi phục', 'khop'],
        ['Người dùng 1 – n nhật ký kiểm toán', 'khop'],
        ['resourceType không bắt buộc; chính sách chấm không ghi nhật ký', 'mot-phan', 'M10'],
      ],
    },
  ],
};
