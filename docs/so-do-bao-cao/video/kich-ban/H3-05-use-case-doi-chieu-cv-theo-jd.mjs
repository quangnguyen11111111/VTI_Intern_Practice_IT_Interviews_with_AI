// Tác dụng: Kịch bản video H3.5 (use case đối chiếu và tối ưu CV theo JD). Đối chiếu code 23/12/2026.
const R = 'backend/src/routes/fit.route.ts';
const F = 'backend/src/services/fit/';
const W = 'backend/client/src/features/';

export default {
  ma: 'H3.5',
  ten: 'Đối chiếu và tối ưu CV theo JD',
  loai: 'Biểu đồ use case',
  svg: 'use-case/out/H3-05-use-case-doi-chieu-cv-theo-jd.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.5 phân rã nhóm đối chiếu và tối ưu CV theo JD. Có hai use case gốc của ứng viên: đánh giá độ phù hợp, và soạn CV theo JD. Dịch vụ AI chỉ gắn với hai use case gợi ý sửa. Trên giao diện, toàn bộ nhóm này nằm trong một màn hình: bên trái là yêu cầu của JD, bên phải là CV sửa trực tiếp.',
    },
    {
      phan: 'Đánh giá độ phù hợp',
      noi: 'Đánh giá độ phù hợp CV với JD: tính bằng luật và trọng số trong chính sách chấm, không gọi AI. Hình không nối use case này với dịch vụ AI là đúng.',
      nut: ['Candidate', 'U1'], duong: ['Candidate>U1'], chay: 'Candidate>U1',
      ket: 'khop',
      code: { file: R, tu: 48, den: 55 },
    },
    {
      phan: 'Xác nhận kỹ năng',
      noi: 'Xác nhận kỹ năng chưa rõ bằng chứng là phần mở rộng, khi có yêu cầu cần xác nhận. Ví dụ CV chỉ ghi kỹ năng cha mà JD đòi kỹ năng con, hệ thống hỏi ứng viên có hay không, rồi tính lại điểm. Khớp với hình.',
      nut: ['U2', 'U1'], duong: ['U2>U1'], chay: 'U2>U1',
      ket: 'khop',
      code: { file: R, tu: 87, den: 93 },
    },
    {
      phan: 'So sánh lần trước',
      noi: 'So sánh với lần đánh giá trước là phần mở rộng, khi đã có lần trước. Code khớp đúng điều kiện: khối so sánh chỉ hiện khi bản đánh giá có trỏ tới bản đánh giá trước đó.',
      nut: ['U3', 'U1'], duong: ['U3>U1'], chay: 'U3>U1',
      ket: 'khop',
      code: { file: W + 'CvJdWorkspace/WorkspaceExtras.tsx', tu: 89, den: 89 },
    },
    {
      phan: 'Soạn CV theo JD',
      noi: 'Use case trọng tâm: soạn CV theo JD. Bản nháp được dựng từ CV gốc và các lỗ hổng độ phù hợp, không gọi AI. Ứng viên sửa trực tiếp, và bản nháp được lưu lên máy chủ.',
      nut: ['Candidate', 'U4'], duong: ['Candidate>U4'], chay: 'Candidate>U4',
      ket: 'khop',
      code: { file: R, tu: 95, den: 111 },
    },
    {
      phan: 'Điểm ước tính',
      noi: 'Soạn CV luôn bao gồm xem điểm ước tính, nên dùng quan hệ include là đúng. Mỗi lần lưu, máy chủ tính lại điểm trên phần CV đã xác nhận, không tốn token. Câu đề xuất chưa bấm giữ không được tính.',
      nut: ['U4', 'U8'], duong: ['U4>U8'], chay: 'U4>U8',
      ket: 'khop',
      code: { file: F + 'TailoredCvService.ts', tu: 471, den: 477 },
    },
    {
      phan: 'Gợi ý từng mục',
      noi: 'Nhận gợi ý sửa từng mục, mở rộng của soạn CV, có dịch vụ AI. Mỗi câu AI viết phải qua kiểm tra chống bịa đặt; không câu nào đạt, hoặc AI lỗi, thì trả câu mẫu thay vì báo lỗi. Khớp với hình.',
      nut: ['U5', 'U4', 'AI'], duong: ['U5>U4', 'AI>U5'], chay: 'AI>U5',
      ket: 'khop',
      code: { file: F + 'CvTailoringService.ts', tu: 175, den: 179 },
    },
    {
      phan: 'Gợi ý tất cả',
      noi: 'Nhận gợi ý sửa tất cả: một lần gọi AI cho mọi dòng còn sửa được, tính một lượt hạn mức tải tài liệu. AI lỗi thì trả lỗi và hoàn lượt. Khớp với hình.',
      nut: ['U6', 'U4', 'AI'], duong: ['U6>U4', 'AI>U6'], chay: 'AI>U6',
      ket: 'khop',
      code: { file: R, tu: 124, den: 135 },
    },
    {
      phan: 'Giữ hoặc bỏ',
      noi: 'Giữ hoặc bỏ đề xuất: câu đề xuất nằm ngay trong CV, chờ ứng viên bấm giữ hay bỏ; vòng đời của nó đã nói ở video H3.13. Khớp với hình.',
      nut: ['Candidate', 'U7'], duong: ['Candidate>U7'], chay: 'Candidate>U7',
      ket: 'khop',
      code: { file: W + 'TailoredCv/CvEditor.tsx', tu: 121, den: 125 },
    },
    {
      phan: 'Xuất CV',
      noi: 'Xuất CV ra DOCX hoặc PDF: làm hoàn toàn trên trình duyệt. DOCX dựng bằng thư viện docx, PDF in từ bố cục A4. Thông tin liên hệ chỉ nằm ở máy người dùng, không gửi lên máy chủ. Khớp với hình.',
      nut: ['Candidate', 'U9'], duong: ['Candidate>U9'], chay: 'Candidate>U9',
      ket: 'khop',
      code: { file: W + 'TailoredCv/exportDocx.ts', tu: 7, den: 11 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.5. Đây là biểu đồ khớp code tốt nhất: chín use case, bốn quan hệ mở rộng, một quan hệ bao gồm đều có trong code, và AI chỉ gắn đúng với hai use case gợi ý sửa. Chỗ cần sửa của nhóm này nằm ở biểu đồ trạng thái H3.13, không nằm ở đây.',
      bang: [
        ['Đánh giá độ phù hợp (0 token)', 'khop'],
        ['Xác nhận kỹ năng «extend»', 'khop'],
        ['So sánh lần trước «extend» [đã có lần trước]', 'khop'],
        ['Soạn CV theo JD «include» điểm ước tính', 'khop'],
        ['Gợi ý từng mục + AI (lỗi → câu mẫu)', 'khop'],
        ['Gợi ý tất cả + AI (lỗi → hoàn lượt)', 'khop'],
        ['Giữ hoặc bỏ đề xuất', 'khop'],
        ['Xuất DOCX / PDF trên trình duyệt', 'khop'],
      ],
    },
  ],
};
