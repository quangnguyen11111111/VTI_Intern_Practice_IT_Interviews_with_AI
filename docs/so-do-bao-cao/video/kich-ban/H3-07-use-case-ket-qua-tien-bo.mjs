// Tác dụng: Kịch bản video H3.7 (use case xem kết quả và theo dõi tiến bộ). Đối chiếu code 23/12/2026.
const R = 'backend/src/routes/interview.route.ts';
const P = 'backend/client/src/pages/InterviewResultPage.tsx';

export default {
  ma: 'H3.7',
  ten: 'Xem kết quả và theo dõi tiến bộ',
  loai: 'Biểu đồ use case',
  svg: 'use-case/out/H3-07-use-case-ket-qua-tien-bo.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.7 phân rã nhóm xem kết quả và theo dõi tiến bộ. Ứng viên xem kết quả một buổi, xem lịch sử các buổi, và xem thống kê tiến bộ. Dịch vụ AI chỉ gắn với một use case: yêu cầu chấm lại.',
    },
    {
      phan: 'Xem kết quả',
      noi: 'Xem kết quả buổi phỏng vấn: điểm tổng, điểm từng tiêu chí, nhận xét từng câu, ý chính đã nêu và còn thiếu. Code có đường dẫn xem buổi, chỉ chủ sở hữu mới xem được. Khớp với hình.',
      nut: ['Candidate', 'U1'], duong: ['Candidate>U1'], chay: 'Candidate>U1',
      ket: 'khop',
      code: { file: R, tu: 219, den: 226 },
    },
    {
      phan: 'Lộ trình học',
      noi: 'Xem kết quả luôn bao gồm lộ trình học đề xuất, nên dùng include là đúng. Lộ trình được tính không tốn token, ngay sau khi AI chấm xong: gộp kỹ năng làm kém trong buổi với kế hoạch học của báo cáo độ phù hợp. Không nối với dịch vụ AI là đúng.',
      nut: ['U1', 'U2'], duong: ['U1>U2'], chay: 'U1>U2',
      ket: 'khop',
      code: { file: 'backend/src/services/interview/learning-path.ts', tu: 1, den: 10 },
    },
    {
      phan: 'Đối chiếu với CV',
      noi: 'Xem đối chiếu kỹ năng với CV là phần mở rộng, chỉ khi buổi theo JD và CV. Khối này so kỹ năng ghi trong CV với những gì ứng viên thể hiện khi trả lời: đã chứng minh, khai quá, hay có mà CV chưa ghi. Máy chủ chỉ trả dữ liệu này khi buổi có CV. Khớp với điều kiện trên hình.',
      nut: ['U3', 'U1'], duong: ['U3>U1'], chay: 'U3>U1',
      ket: 'khop',
      code: { file: P, tu: 220, den: 229 },
    },
    {
      phan: 'Yêu cầu chấm lại',
      noi: 'Yêu cầu chấm lại, khi chấm điểm bị lỗi, có dịch vụ AI. Code giới hạn ba lần trong hai mươi bốn giờ cho mỗi buổi. Điều kiện trên hình đúng; giới hạn này nên ghi trong đặc tả use case, mã L1.',
      nut: ['U4', 'U1', 'AI'], duong: ['U4>U1', 'AI>U4'], chay: 'AI>U4',
      ket: 'khop', loi: 'L1',
      code: { file: 'backend/src/services/interview/InterviewWorkflowService.ts', tu: 451, den: 462 },
    },
    {
      phan: 'Lịch sử',
      noi: 'Xem lịch sử buổi phỏng vấn: danh sách các buổi của chính ứng viên, có phân trang và lọc. Khớp với hình.',
      nut: ['Candidate', 'U5'], duong: ['Candidate>U5'], chay: 'Candidate>U5',
      ket: 'khop',
      code: { file: R, tu: 209, den: 217 },
    },
    {
      phan: 'Thống kê tiến bộ',
      noi: 'Xem thống kê tiến bộ: điểm theo thời gian và theo tiêu chí. Code chỉ tính các buổi đã hoàn thành đủ câu; buổi kết thúc sớm không được tính vì chỉ có hai đến bốn câu. Ngoài ra còn một khối so điểm chủ đề giữa các lần luyện, nên ghi vào thuyết minh của use case này, mã L3.',
      nut: ['Candidate', 'U6'], duong: ['Candidate>U6'], chay: 'Candidate>U6',
      ket: 'khop', loi: 'L3',
      code: { file: 'backend/src/repositories/interview.repository.ts', tu: 244, den: 249 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.7. Sáu use case, quan hệ bao gồm lộ trình học và hai quan hệ mở rộng đều khớp với code, và chỉ use case chấm lại gắn với dịch vụ AI. Chỉ cần bổ sung thuyết minh: giới hạn chấm lại và khối tiến bộ theo chủ đề.',
      bang: [
        ['Xem kết quả buổi', 'khop'],
        ['«include» lộ trình học (0 token)', 'khop'],
        ['Đối chiếu CV «extend» [buổi theo JD và CV]', 'khop'],
        ['Chấm lại + AI (≤ 3 lần / 24 giờ)', 'khop', 'L1'],
        ['Lịch sử buổi phỏng vấn', 'khop'],
        ['Thống kê tiến bộ (thêm tiến bộ chủ đề)', 'khop', 'L3'],
      ],
    },
  ],
};
