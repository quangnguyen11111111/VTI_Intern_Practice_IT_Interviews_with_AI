// Tác dụng: Kịch bản video H3.2 (biểu đồ use case tổng quát). Đối chiếu code 23/12/2026.
const R = 'backend/src/routes/';

export default {
  ma: 'H3.2',
  ten: 'Use case tổng quát',
  loai: 'Biểu đồ use case',
  svg: 'use-case/out/H3-02-use-case-tong-quat.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.2 là bức tranh tổng quát của hệ thống luyện phỏng vấn IT bằng AI. Có bốn tác nhân: hai người dùng là ứng viên và quản trị viên, hai hệ thống ngoài là dịch vụ AI và dịch vụ đăng nhập Google. Bảy hình elip là bảy nhóm chức năng, mỗi nhóm được phân rã ở một biểu đồ riêng, từ H3.3 tới H3.9.',
    },
    {
      phan: 'Bảy nhóm ↔ API',
      noi: 'Đối chiếu với code: bộ định tuyến gốc chia API thành đúng các nhóm này. Tài khoản và hồ sơ cá nhân, tải JD và CV, đánh giá độ phù hợp, phỏng vấn, và các đường dẫn quản trị. Mỗi nhóm chức năng trên hình có ít nhất một nhóm đường dẫn tương ứng.',
      nut: ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7'],
      ket: 'khop',
      code: { file: R + 'index.ts', tu: 29, den: 45 },
    },
    {
      phan: 'Tác nhân người',
      noi: 'Hai tác nhân người. Trong code, vai trò người dùng có ba giá trị: ứng viên, người phỏng vấn và quản trị viên. Vai trò người phỏng vấn có quyền giống hệt ứng viên và không có màn hình riêng, nên hình gộp thành ứng viên là đúng nghiệp vụ. Bản review đề xuất gỡ vai trò thừa này khỏi code, mã M9.',
      nut: ['Candidate', 'Admin'],
      ket: 'khop', loi: 'M9',
      code: { file: 'backend/src/models/user.model.ts', tu: 57, den: 61 },
    },
    {
      phan: 'Luyện phỏng vấn',
      noi: 'Nhóm trọng tâm: luyện phỏng vấn, nối với ứng viên và dịch vụ AI. Code có đủ: tạo buổi, trả lời theo lượt, nói bằng giọng, gọi video, chấm điểm. Lưu ý vai trò của AI: câu hỏi lấy từ ngân hàng trước, AI cá nhân hoá câu hỏi, hỏi nối tiếp, trả lời khi ứng viên hỏi lại, và chấm cả buổi một lần ở cuối.',
      nut: ['G4', 'Candidate', 'AI'], duong: ['Candidate>G4', 'AI>G4'], chay: 'Candidate>G4',
      ket: 'khop',
      code: { file: R + 'interview.route.ts', tu: 279, den: 292 },
    },
    {
      phan: 'Đối chiếu CV',
      noi: 'Đối chiếu và tối ưu CV theo JD. Điểm độ phù hợp tính bằng luật, không tốn token. AI chỉ được gọi khi ứng viên bấm gợi ý sửa từng mục hoặc gợi ý sửa tất cả. Mũi tên tới dịch vụ AI là đúng, nhưng chỉ cho phần gợi ý.',
      nut: ['G3', 'Candidate', 'AI'], duong: ['Candidate>G3', 'AI>G3'], chay: 'AI>G3',
      ket: 'khop',
      code: { file: R + 'fit.route.ts', tu: 115, den: 135 },
    },
    {
      phan: 'Quản lý CV, JD',
      noi: 'Quản lý CV và JD: ứng viên tải tài liệu, AI bóc tách nội dung có cấu trúc. Khi AI lỗi, hệ thống dùng bộ bóc tách bằng luật thay thế, nên nhóm này vẫn chạy được khi không có AI.',
      nut: ['G2', 'Candidate', 'AI'], duong: ['Candidate>G2', 'AI>G2'], chay: 'Candidate>G2',
      ket: 'khop',
      code: { file: R + 'intake.route.ts', tu: 28, den: 48 },
    },
    {
      phan: 'Kết quả, tiến bộ',
      noi: 'Xem kết quả và theo dõi tiến bộ. Lộ trình học và thống kê tiến bộ tính không tốn token. Mũi tên tới dịch vụ AI là cho chấm lại: khi chấm cuối buổi bị lỗi, ứng viên yêu cầu chấm lại và AI chấm lần nữa.',
      nut: ['G5', 'Candidate', 'AI'], duong: ['Candidate>G5', 'AI>G5'], chay: 'AI>G5',
      ket: 'khop',
      code: { file: R + 'interview.route.ts', tu: 371, den: 379 },
    },
    {
      phan: 'Tài khoản',
      noi: 'Quản lý tài khoản dùng chung cho ứng viên và quản trị viên, có thêm dịch vụ đăng nhập Google. Code có đăng ký, đăng nhập, đăng nhập Google, quên và đặt lại mật khẩu, đăng xuất. Hai chỗ chưa khớp nằm ở biểu đồ chi tiết H3.3: thiếu rút lại đồng ý xử lý CV, và đăng nhập Google còn tự tạo tài khoản.',
      nut: ['G1', 'Candidate', 'Google', 'Admin'], duong: ['Candidate>G1', 'Google>G1', 'Admin>G1'], chay: 'Google>G1',
      ket: 'khop',
      code: { file: R + 'auth.route.ts', tu: 52, den: 67 },
    },
    {
      phan: 'Quản trị nội dung',
      noi: 'Quản trị nội dung phỏng vấn: ngân hàng câu hỏi, cây kỹ năng, khung đề, chính sách chấm độ phù hợp. Dịch vụ AI tham gia ở hai việc: soạn nháp câu hỏi và rà soát câu hỏi. Code còn một trang bật tắt máy chủ người phỏng vấn ảo chưa có trên hình nào; chủ dự án cần quyết định có đưa vào không, mã M6.',
      nut: ['G6', 'Admin', 'AI'], duong: ['Admin>G6', 'AI>G6'], chay: 'AI>G6',
      ket: 'mot-phan', loi: 'M6',
      code: { file: R + 'admin-question-bank.route.ts', tu: 25, den: 32 },
    },
    {
      phan: 'Quản trị người dùng',
      noi: 'Quản trị người dùng và thống kê: tra cứu, khoá mở khoá tài khoản, xem số liệu hệ thống. Phần phân quyền quản trị viên có trong thiết kế nhưng code chưa làm, đã ghi chênh lệch GAP-06 và sẽ nói kỹ ở H3.9.',
      nut: ['G7', 'Admin'], duong: ['Admin>G7'], chay: 'Admin>G7',
      ket: 'khop',
      code: { file: R + 'admin-user.route.ts', tu: 16, den: 34 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.2. Bảy nhóm chức năng và bốn tác nhân khớp với cách chia API trong code, và các mũi tên tới dịch vụ AI đều đúng chỗ có gọi AI. Các chỗ chưa khớp đều nằm ở mức chi tiết, sẽ nói trong từng biểu đồ H3.3 tới H3.9. Riêng máy chủ người phỏng vấn ảo cần chủ dự án quyết định.',
      bang: [
        ['7 nhóm chức năng ↔ nhóm API', 'khop'],
        ['2 tác nhân người (vai trò thừa INTERVIEWER)', 'khop', 'M9'],
        ['Luyện phỏng vấn + AI', 'khop'],
        ['Đối chiếu CV (AI chỉ khi gợi ý)', 'khop'],
        ['Quản lý CV, JD (AI bóc tách, có dự phòng)', 'khop'],
        ['Kết quả (AI khi chấm lại)', 'khop'],
        ['Tài khoản + Google', 'khop'],
        ['Quản trị nội dung (máy chủ ảo chưa có)', 'mot-phan', 'M6'],
        ['Quản trị người dùng, thống kê', 'khop'],
      ],
    },
  ],
};
