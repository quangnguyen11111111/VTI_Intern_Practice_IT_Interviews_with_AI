// Tác dụng: Kịch bản video H3.14 (trạng thái câu hỏi trong ngân hàng). Đối chiếu code 23/12/2026.
const Q = 'backend/src/services/question/';
const A = Q + 'QuestionBankAdminService.ts';

export default {
  ma: 'H3.14',
  ten: 'Câu hỏi trong ngân hàng',
  loai: 'Biểu đồ trạng thái',
  svg: 'trang-thai/out/H3-14-trang-thai-cau-hoi-ngan-hang.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.14 mô tả vòng đời của một câu hỏi trong ngân hàng câu hỏi, do quản trị viên quản lý. Trạng thái được lưu thật trong cột status với bốn giá trị: bản nháp, chờ duyệt, đã phát hành và ngừng sử dụng. Chỉ câu đã phát hành mới được chọn vào buổi phỏng vấn.',
    },
    {
      phan: 'Soạn tay',
      noi: 'Đường vào thứ nhất: quản trị viên soạn tay. Câu hỏi luôn được tạo ở trạng thái bản nháp, ghi người tạo, và việc tạo được ghi nhật ký kiểm toán trong cùng giao dịch. Khớp với hình.',
      nut: ['DRAFT'], duong: ['*>DRAFT'], chay: '*>DRAFT',
      ket: 'khop',
      code: { file: A, tu: 79, den: 96 },
    },
    {
      phan: 'AI soạn nháp',
      noi: 'Đường vào thứ hai: AI soạn nháp hàng loạt, kèm ý chính và câu hỏi nối tiếp. Các câu này cũng vào bản nháp, được đánh dấu nguồn là AI soạn, để người duyệt biết phải đọc kỹ. Khớp với hình.',
      nut: ['DRAFT'], duong: ['*>DRAFT'], chay: '*>DRAFT',
      ket: 'khop',
      code: { file: Q + 'QuestionAuthoringService.ts', tu: 118, den: 130 },
    },
    {
      phan: 'Sửa, AI rà soát',
      noi: 'Chuyển nội bộ trong bản nháp: sửa nội dung và nhờ AI rà soát. Code chỉ cho sửa ở bản nháp hoặc chờ duyệt; câu đã phát hành hay đã ngừng thì bị chặn. AI rà soát chỉ trả về báo cáo nhận xét, không đổi trạng thái. Khớp với hình.',
      nut: ['DRAFT'],
      ket: 'khop',
      code: { file: A, tu: 100, den: 109 },
    },
    {
      phan: 'Gửi duyệt',
      noi: 'Mũi tên gửi duyệt, từ bản nháp sang chờ duyệt, chưa có trong code. Danh sách đường dẫn API chỉ có tạo, AI soạn, sửa, rà soát, phát hành và ngừng. Không chỗ nào đặt trạng thái chờ duyệt, nên trạng thái này hiện không bao giờ đạt tới. Đây là chênh lệch GAP-01, code cần làm theo thiết kế.',
      nut: ['DRAFT', 'IN_REVIEW'], duong: ['DRAFT>IN_REVIEW'], chay: 'DRAFT>IN_REVIEW',
      ket: 'chua-co', loi: 'GAP-01',
      code: { file: 'backend/src/routes/admin-question-bank.route.ts', tu: 25, den: 32 },
    },
    {
      phan: 'Yêu cầu sửa, từ chối',
      noi: 'Vì chưa vào được chờ duyệt, hai mũi tên ra khỏi nó là yêu cầu sửa và từ chối cũng chưa có. Hiện nay quản trị viên muốn bỏ một câu thì dùng ngừng sử dụng, áp dụng được ở mọi trạng thái.',
      nut: ['IN_REVIEW'], duong: ['IN_REVIEW>DRAFT', 'IN_REVIEW>RETIRED'], chay: 'IN_REVIEW>DRAFT',
      ket: 'chua-co', loi: 'GAP-01',
    },
    {
      phan: 'Điều kiện phát hành',
      noi: 'Phát hành có điều kiện canh gác tổng trọng số ý chính bằng một. Code kiểm đúng điều kiện này, và còn kiểm thêm một điều kiện hình chưa ghi: câu phát hành phải có ít nhất hai câu hỏi nối tiếp, vì phỏng vấn theo lượt cần chúng để hỏi tiếp mà không tốn token.',
      nut: ['IN_REVIEW', 'PUBLISHED'], duong: ['IN_REVIEW>PUBLISHED'], chay: 'IN_REVIEW>PUBLISHED',
      ket: 'mot-phan', loi: 'M3',
      code: { file: A, tu: 164, den: 180 },
    },
    {
      phan: 'Ai được phát hành',
      noi: 'Theo thiết kế, phát hành đi ra từ chờ duyệt. Code cho phát hành từ bất kỳ trạng thái nào trừ ngừng sử dụng, kể cả thẳng từ bản nháp, và ghi người bấm làm người duyệt. Không có kiểm tra người duyệt khác người soạn, nên một người có thể tự soạn rồi tự duyệt. Hình nên ghi thêm điều kiện này.',
      nut: ['DRAFT', 'PUBLISHED'], duong: ['IN_REVIEW>PUBLISHED'],
      ket: 'mot-phan', loi: 'M3',
      code: { file: A, tu: 122, den: 137 },
    },
    {
      phan: 'Huỷ, ngừng',
      noi: 'Huỷ bản nháp và ngừng sử dụng đều dùng chung thao tác ngừng, đặt trạng thái ngừng sử dụng. Từ đó không có đường quay lại: phát hành lại câu đã ngừng bị chặn. Khớp với hình.',
      nut: ['DRAFT', 'PUBLISHED', 'RETIRED'], duong: ['DRAFT>RETIRED', 'PUBLISHED>RETIRED'], chay: 'PUBLISHED>RETIRED',
      ket: 'khop',
      code: { file: A, tu: 145, den: 160 },
    },
    {
      phan: 'Chỉ chọn câu đã phát hành',
      noi: 'Trạng thái đã phát hành có ý nghĩa nghiệp vụ thật: khi chọn câu hỏi cho buổi phỏng vấn, kho dữ liệu chỉ lấy câu có trạng thái đã phát hành, rồi mới lọc theo vị trí, cấp độ, công nghệ và kỹ năng.',
      nut: ['PUBLISHED'],
      ket: 'khop',
      code: { file: 'backend/src/repositories/question-bank-item.repository.ts', tu: 25, den: 32 },
    },
    {
      phan: 'Sửa câu đã phát hành',
      noi: 'Câu đã phát hành không sửa được. Thông báo lỗi bảo quản trị viên ngừng câu cũ và tạo bản mới, nhưng chưa có thao tác tạo bản sửa đổi từ câu đang dùng. Hình nên có mũi tên tạo bản sửa đổi, sinh một bản nháp mới, phiên bản tăng một.',
      nut: ['PUBLISHED', 'DRAFT'],
      ket: 'mot-phan', loi: 'M3',
      code: { file: A, tu: 103, den: 108 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.14. Đường tạo, sửa, phát hành và ngừng khớp với code. Khâu duyệt là phần thiết kế mà code chưa làm: chưa có gửi duyệt, yêu cầu sửa, từ chối. Hình cần bổ sung hai điều kiện phát hành là đủ hai câu nối tiếp và người duyệt khác người soạn, cùng mũi tên tạo bản sửa đổi.',
      bang: [
        ['Soạn tay / AI soạn → Bản nháp', 'khop'],
        ['Sửa, AI rà soát (chuyển nội bộ)', 'khop'],
        ['Gửi duyệt → Chờ duyệt', 'chua-co', 'GAP-01'],
        ['Yêu cầu sửa, từ chối', 'chua-co', 'GAP-01'],
        ['Phát hành [Σ trọng số = 1], thiếu [≥ 2 câu nối tiếp]', 'mot-phan', 'M3'],
        ['Thiếu [người duyệt ≠ người soạn]', 'mot-phan', 'M3'],
        ['Huỷ / ngừng → Ngừng sử dụng', 'khop'],
        ['Chỉ câu đã phát hành vào buổi phỏng vấn', 'khop'],
        ['Thiếu "tạo bản sửa đổi"', 'mot-phan', 'M3'],
      ],
    },
  ],
};
