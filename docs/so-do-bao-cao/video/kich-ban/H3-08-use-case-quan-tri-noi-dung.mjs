// Tác dụng: Kịch bản video H3.8 (use case quản trị nội dung phỏng vấn). Đối chiếu code 23/12/2026.
const R = 'backend/src/routes/';

export default {
  ma: 'H3.8',
  ten: 'Quản trị nội dung phỏng vấn',
  loai: 'Biểu đồ use case',
  svg: 'use-case/out/H3-08-use-case-quan-tri-noi-dung.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.8 phân rã nhóm quản trị nội dung phỏng vấn, do quản trị viên làm. Gồm danh mục vị trí, cấp độ, công nghệ; cây kỹ năng; ngân hàng câu hỏi; khung buổi phỏng vấn; và chính sách chấm độ phù hợp. Dịch vụ AI giúp soạn nháp và rà soát câu hỏi.',
    },
    {
      phan: 'Vị trí, cấp độ, công nghệ',
      noi: 'Quản lý vị trí, cấp độ, công nghệ: mỗi danh mục có đủ xem, tạo, sửa, xoá; chỉ quản trị viên được tạo, sửa, xoá, còn ai đăng nhập cũng xem được để chọn khi thiết lập buổi. Khớp với hình.',
      nut: ['Admin', 'U1'], duong: ['Admin>U1'], chay: 'Admin>U1',
      ket: 'khop',
      code: { file: R + 'role.route.ts', tu: 21, den: 25 },
    },
    {
      phan: 'Cây kỹ năng',
      noi: 'Quản lý cây kỹ năng, mở rộng bằng duyệt kỹ năng được đề xuất khi có kỹ năng chờ duyệt. Code có xem, sửa và duyệt. Thiếu hai việc đã nói ở video H3.15: quản trị viên không tạo tay được kỹ năng, mã M4; và không ngừng dùng hay từ chối được kỹ năng, mã S6.',
      nut: ['Admin', 'U3', 'U2'], duong: ['Admin>U3', 'U2>U3'], chay: 'U2>U3',
      ket: 'mot-phan', loi: 'M4',
      code: { file: R + 'admin-skill-node.route.ts', tu: 18, den: 23 },
    },
    {
      phan: 'Biên soạn câu hỏi',
      noi: 'Biên soạn câu hỏi, mở rộng bằng soạn nháp bằng AI khi cần soạn hàng loạt. Code có tạo tay, AI soạn nháp và sửa. Câu do AI soạn vẫn vào bản nháp, chờ người duyệt. Khớp với hình.',
      nut: ['Admin', 'U4', 'U5', 'AI'], duong: ['Admin>U4', 'U5>U4', 'AI>U5'], chay: 'AI>U5',
      ket: 'khop',
      code: { file: R + 'admin-question-bank.route.ts', tu: 27, den: 29 },
    },
    {
      phan: 'Duyệt và phát hành',
      noi: 'Use case trọng tâm: duyệt và phát hành câu hỏi, mở rộng bằng rà soát bằng AI khi cần ý kiến AI. Code có rà soát và phát hành. Nhưng như video H3.14 đã nêu, chưa có bước gửi duyệt riêng, và chưa chặn người soạn tự duyệt câu của mình. Mã GAP-01 và M3.',
      nut: ['Admin', 'U8', 'U6', 'AI'], duong: ['Admin>U8', 'U6>U8', 'AI>U6'], chay: 'U6>U8',
      ket: 'mot-phan', loi: 'GAP-01',
      code: { file: R + 'admin-question-bank.route.ts', tu: 30, den: 31 },
    },
    {
      phan: 'Ngừng sử dụng',
      noi: 'Ngừng sử dụng câu hỏi: câu không còn được chọn vào buổi phỏng vấn, nhưng vẫn giữ lại vì các buổi cũ còn tham chiếu. Khớp với hình.',
      nut: ['Admin', 'U9'], duong: ['Admin>U9'], chay: 'Admin>U9',
      ket: 'khop',
      code: { file: R + 'admin-question-bank.route.ts', tu: 32, den: 32 },
    },
    {
      phan: 'Khung buổi phỏng vấn',
      noi: 'Quản lý khung buổi phỏng vấn: tạo, sửa, phát hành, lưu trữ. Đường dẫn có đủ, nhưng như video H3.16b đã nói, các thao tác này không kiểm trạng thái, nên khung đang áp dụng sửa được trực tiếp. Mã GAP-08.',
      nut: ['Admin', 'U10'], duong: ['Admin>U10'], chay: 'Admin>U10',
      ket: 'mot-phan', loi: 'GAP-08',
      code: { file: R + 'admin-interview-blueprint.route.ts', tu: 19, den: 26 },
    },
    {
      phan: 'Chính sách chấm',
      noi: 'Cấu hình chính sách chấm độ phù hợp: tạo bản nháp từ phiên bản mới nhất, sửa bản nháp, phát hành. Khớp với hình; chỉ thiếu thao tác huỷ bản nháp, đã nêu ở H3.16a, mã GAP-09.',
      nut: ['Admin', 'U11'], duong: ['Admin>U11'], chay: 'Admin>U11',
      ket: 'khop',
      code: { file: R + 'admin-fit-policy.route.ts', tu: 19, den: 25 },
    },
    {
      phan: 'Máy chủ người phỏng vấn ảo',
      noi: 'Một chức năng quản trị có trong code mà không có trên hình: bật, tắt máy chủ đồ hoạ của người phỏng vấn ảo. Đây là thao tác vận hành hạ tầng, không phải quản trị nội dung. Chủ dự án cần chọn: thêm use case vào hình này, hoặc ghi rõ lý do loại ra. Mã M6.',
      nut: ['Admin'],
      ket: 'mot-phan', loi: 'M6',
      code: { file: R + 'admin-avatar-server.route.ts', tu: 23, den: 27 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.8. Mười use case đều có đường dẫn trong code, các mũi tên tới dịch vụ AI đúng chỗ. Phần chưa khớp nằm ở luật nghiệp vụ bên trong, đã nói ở các biểu đồ trạng thái: duyệt câu hỏi, cây kỹ năng, khung buổi. Riêng máy chủ người phỏng vấn ảo cần chủ dự án quyết định.',
      bang: [
        ['Vị trí, cấp độ, công nghệ', 'khop'],
        ['Cây kỹ năng: thiếu tạo tay, ngừng dùng', 'mot-phan', 'M4'],
        ['Biên soạn + AI soạn nháp', 'khop'],
        ['Duyệt, phát hành + AI rà soát', 'mot-phan', 'GAP-01'],
        ['Ngừng sử dụng câu hỏi', 'khop'],
        ['Khung buổi: không kiểm trạng thái', 'mot-phan', 'GAP-08'],
        ['Chính sách chấm độ phù hợp', 'khop'],
        ['Máy chủ người phỏng vấn ảo chưa có', 'mot-phan', 'M6'],
      ],
    },
  ],
};
