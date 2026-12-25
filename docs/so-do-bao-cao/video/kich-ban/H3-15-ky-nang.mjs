// Tác dụng: Kịch bản video H3.15 (trạng thái kỹ năng trong cây kỹ năng). Đối chiếu code 23/12/2026.
const T = 'backend/src/services/taxonomy/';
const J = 'backend/src/domain/jobs/handlers/TaxonomyProposalJobHandler.ts';

export default {
  ma: 'H3.15',
  ten: 'Kỹ năng trong cây kỹ năng',
  loai: 'Biểu đồ trạng thái',
  svg: 'trang-thai/out/H3-15-trang-thai-ky-nang.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.15 mô tả vòng đời của một kỹ năng trong cây kỹ năng, nơi hệ thống quy các cách viết khác nhau trong CV và JD về cùng một mã kỹ năng. Trạng thái được lưu thật trong cột status: chờ duyệt, đang dùng, ngừng dùng. Hình không có trạng thái kết thúc, vì kỹ năng cũ vẫn được câu hỏi và CV tham chiếu nên không bị xoá.',
    },
    {
      phan: 'Nạp danh mục chuẩn',
      noi: 'Nguồn thứ nhất: nạp từ danh mục chuẩn, khoảng hai trăm ba mươi kỹ năng. Mỗi kỹ năng được nạp thẳng ở trạng thái đang dùng, các bí danh được chuẩn hoá trước khi lưu. Khớp với nhánh trái của nút lựa chọn.',
      nut: ['origin', 'ACTIVE'], duong: ['*>origin', 'origin>ACTIVE'], chay: 'origin>ACTIVE',
      ket: 'khop',
      code: { file: 'backend/src/seeds/skill-node.seed.ts', tu: 283, den: 292 },
    },
    {
      phan: 'Hệ thống đề xuất',
      noi: 'Nguồn thứ hai: tác vụ định kỳ mỗi hai mươi bốn giờ gom các thuật ngữ trong CV và JD chưa khớp kỹ năng nào. Thuật ngữ mới được tạo thành kỹ năng chờ duyệt, kèm số lần được đề xuất. Khớp với nhánh phải.',
      nut: ['origin', 'PENDING'], duong: ['*>origin', 'origin>PENDING'], chay: 'origin>PENDING',
      ket: 'khop',
      code: { file: J, tu: 98, den: 106 },
    },
    {
      phan: 'Gặp lại thuật ngữ',
      noi: 'Chuyển nội bộ trong chờ duyệt: thuật ngữ gặp lại thì chỉ tăng số lần đề xuất, không tạo bản ghi mới. Nếu thuật ngữ đã thuộc một kỹ năng đang dùng thì bỏ qua, vì đó là lỗi khớp chữ chứ không phải kỹ năng mới. Khớp với hình.',
      nut: ['PENDING'],
      ket: 'khop',
      code: { file: J, tu: 84, den: 96 },
    },
    {
      phan: 'Tạo tay',
      noi: 'Thiếu một nguồn: quản trị viên không tạo tay được kỹ năng. Dịch vụ kỹ năng không có hàm tạo, nên khi có công nghệ mới phải chờ tác vụ định kỳ đề xuất. Về nghiệp vụ, hình nên thêm mũi tên quản trị viên tạo kỹ năng, đi thẳng vào đang dùng.',
      nut: ['origin', 'ACTIVE'], duong: ['*>origin'],
      ket: 'chua-co', loi: 'M4',
      code: { file: 'backend/src/routes/admin-skill-node.route.ts', tu: 18, den: 23 },
    },
    {
      phan: 'Duyệt',
      noi: 'Quản trị viên duyệt: kỹ năng chuyển từ chờ duyệt sang đang dùng, ghi người duyệt và thời điểm. Code chặn duyệt kỹ năng không ở trạng thái chờ duyệt. Khớp với hình.',
      nut: ['PENDING', 'ACTIVE'], duong: ['PENDING>ACTIVE'], chay: 'PENDING>ACTIVE',
      ket: 'khop',
      code: { file: T + 'SkillNodeService.ts', tu: 82, den: 96 },
    },
    {
      phan: 'Sửa kỹ năng',
      noi: 'Chuyển nội bộ trong đang dùng: sửa tên, bí danh và quan hệ cha con. Sau khi sửa, bộ nhớ đệm của bộ chuẩn hoá kỹ năng bị xoá để lần đọc CV sau dùng ngay bí danh mới. Khớp với hình.',
      nut: ['ACTIVE'],
      ket: 'khop',
      code: { file: T + 'SkillNodeService.ts', tu: 59, den: 79 },
    },
    {
      phan: 'Từ chối, ngừng, dùng lại',
      noi: 'Ba mũi tên còn lại chưa có trong code: từ chối, ngừng dùng, và dùng lại. Dữ liệu gửi lên khi sửa kỹ năng không có trường trạng thái, và lược đồ kiểm tra là chặt, nên gửi kèm trạng thái sẽ bị từ chối. Hiện không đường nào đưa kỹ năng sang ngừng dùng. Đề xuất ghi thành chênh lệch mới GAP-12.',
      nut: ['PENDING', 'ACTIVE', 'INACTIVE'], duong: ['PENDING>INACTIVE', 'ACTIVE>INACTIVE', 'INACTIVE>ACTIVE'], chay: 'ACTIVE>INACTIVE',
      ket: 'chua-co', loi: 'S6',
      code: { file: 'backend/src/validators/skill-node.validator.ts', tu: 33, den: 44 },
    },
    {
      phan: 'Ý nghĩa của đang dùng',
      noi: 'Trạng thái đang dùng có tác dụng thật: bộ chuẩn hoá kỹ năng chỉ nạp các kỹ năng đang dùng. Kỹ năng chờ duyệt hay ngừng dùng không được dùng để đọc CV, JD hay chấm độ phù hợp.',
      nut: ['ACTIVE'],
      ket: 'khop',
      code: { file: 'backend/src/repositories/skill-node.repository.ts', tu: 13, den: 15 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.15. Hai nguồn tạo kỹ năng, việc gặp lại thuật ngữ, duyệt và sửa đều khớp với code. Thiếu tạo tay kỹ năng. Đáng chú ý nhất: trạng thái ngừng dùng có trong thiết kế và trong model, nhưng code chưa có thao tác nào để từ chối, ngừng hay dùng lại kỹ năng. Chú thích nguồn trong tệp PlantUML ghi rằng thao tác sửa cho đổi trạng thái cũng cần sửa lại.',
      bang: [
        ['Nạp danh mục chuẩn → Đang dùng', 'khop'],
        ['Tác vụ định kỳ đề xuất → Chờ duyệt', 'khop'],
        ['Gặp lại thuật ngữ (chuyển nội bộ)', 'khop'],
        ['Quản trị viên tạo tay kỹ năng', 'chua-co', 'M4'],
        ['Duyệt → Đang dùng', 'khop'],
        ['Sửa tên, bí danh, quan hệ', 'khop'],
        ['Từ chối / ngừng dùng / dùng lại', 'chua-co', 'S6'],
        ['Chỉ kỹ năng đang dùng được chuẩn hoá', 'khop'],
      ],
    },
  ],
};
