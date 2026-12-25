// Tác dụng: Kịch bản video H3.9 (use case quản trị người dùng và thống kê). Đối chiếu code 23/12/2026.
const R = 'backend/src/routes/';

export default {
  ma: 'H3.9',
  ten: 'Quản trị người dùng và thống kê',
  loai: 'Biểu đồ use case',
  svg: 'use-case/out/H3-09-use-case-quan-tri-nguoi-dung-thong-ke.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.9 phân rã nhóm quản trị người dùng và thống kê. Quản trị viên tra cứu người dùng, từ đó khoá hoặc mở khoá tài khoản, và phân quyền quản trị viên; ngoài ra xem thống kê hoạt động của hệ thống. Không có dịch vụ AI trong nhóm này.',
    },
    {
      phan: 'Tra cứu người dùng',
      noi: 'Tra cứu người dùng: danh sách có phân trang, lọc và tìm kiếm, chỉ quản trị viên truy cập được. Khớp với hình.',
      nut: ['Admin', 'U1'], duong: ['Admin>U1'], chay: 'Admin>U1',
      ket: 'khop',
      code: { file: R + 'admin-user.route.ts', tu: 16, den: 22 },
    },
    {
      phan: 'Khoá, mở khoá',
      noi: 'Khoá hoặc mở khoá tài khoản, mở rộng của tra cứu khi tài khoản vi phạm. Code làm chặt hơn hình: quản trị viên không tự khoá mình được; khoá tài khoản thì tăng phiên bản xác thực và thu hồi mọi token làm mới, nên người bị khoá bị đăng xuất ngay trên mọi thiết bị. Thao tác được ghi nhật ký kiểm toán.',
      nut: ['U2', 'U1'], duong: ['U2>U1'], chay: 'U2>U1',
      ket: 'khop',
      code: { file: 'backend/src/services/admin/AdminUserService.ts', tu: 125, den: 140 },
    },
    {
      phan: 'Phân quyền quản trị',
      noi: 'Phân quyền quản trị viên, khi cần cấp hoặc thu hồi quyền quản trị. Code chưa có: danh sách đường dẫn quản trị người dùng chỉ có tra cứu, khoá và mở khoá. Quyền quản trị hiện gán trực tiếp trong cơ sở dữ liệu. Đây là chênh lệch đã ghi GAP-06; hình vẽ đúng theo thiết kế.',
      nut: ['U4', 'U1'], duong: ['U4>U1'], chay: 'U4>U1',
      ket: 'chua-co', loi: 'GAP-06',
      code: { file: R + 'admin-user.route.ts', tu: 18, den: 34 },
    },
    {
      phan: 'Thống kê',
      noi: 'Xem thống kê hoạt động hệ thống: số tài khoản theo trạng thái, số buổi phỏng vấn theo trạng thái, và số token AI đã dùng. Thuyết minh cũ nói chi phí và tỉ lệ hoàn thành; code chỉ có số token, chưa quy ra tiền, và bảng đếm theo trạng thái thiếu buổi bỏ dở. Mã M7, đề xuất GAP-11.',
      nut: ['Admin', 'U3'], duong: ['Admin>U3'], chay: 'Admin>U3',
      ket: 'mot-phan', loi: 'M7',
      code: { file: 'backend/src/repositories/admin-metrics.repository.ts', tu: 188, den: 200 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.9. Tra cứu, khoá và mở khoá khớp với code, thậm chí code chặt hơn hình. Phân quyền quản trị viên là phần thiết kế chưa làm, đã có GAP-06. Thống kê cần sửa thuyết minh cho đúng số liệu thật, và thêm buổi bỏ dở vào bảng đếm.',
      bang: [
        ['Tra cứu người dùng', 'khop'],
        ['Khoá / mở khoá (thu hồi token ngay)', 'khop'],
        ['Phân quyền quản trị viên', 'chua-co', 'GAP-06'],
        ['Thống kê: chỉ token, thiếu buổi bỏ dở', 'mot-phan', 'M7'],
      ],
    },
  ],
};
