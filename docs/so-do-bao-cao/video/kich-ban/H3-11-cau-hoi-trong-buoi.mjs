// Tác dụng: Kịch bản video H3.11 (trạng thái một câu hỏi trong buổi phỏng vấn). Đối chiếu code 23/12/2026.
const C = 'backend/src/services/conversation/';

export default {
  ma: 'H3.11',
  ten: 'Câu hỏi trong một buổi',
  loai: 'Biểu đồ trạng thái',
  svg: 'trang-thai/out/H3-11-trang-thai-cau-hoi-trong-buoi.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.11 mô tả vòng đời của một câu hỏi bên trong buổi phỏng vấn, gồm cả câu chính lẫn câu hỏi nối tiếp. Trong cơ sở dữ liệu, câu hỏi không có cột trạng thái riêng. Trạng thái được suy ra từ thời điểm hỏi, thời điểm trả lời, câu trả lời có trống hay không, và kết quả chấm của cả buổi.',
    },
    {
      phan: 'Đặt câu hỏi',
      noi: 'Người phỏng vấn đặt câu hỏi. Ở mỗi lượt, bộ lập lượt quyết định hỏi nối tiếp, sang câu chính mới, chuyển sang câu kết hay kết thúc. Câu tiếp theo được tạo thành một bản ghi mới với thời điểm hỏi, và được lưu cùng lượt trả lời trước trong một giao dịch. Khớp với mũi tên vào trạng thái đang hỏi.',
      nut: ['ASKING'], duong: ['*>ASKING'], chay: '*>ASKING',
      ket: 'khop',
      code: { file: C + 'ConversationService.ts', tu: 142, den: 160 },
    },
    {
      phan: 'Hỏi lại',
      noi: 'Chuyển nội bộ thứ nhất: ứng viên hỏi lại để làm rõ câu hỏi. Câu hỏi giữ nguyên trạng thái, đúng như hình. Code giới hạn hai lần cho mỗi câu và sáu lần cho cả buổi. Hình mới ghi giới hạn mỗi câu, thiếu giới hạn sáu lần mỗi buổi. Ngoài ra khi đã hết lượt, tin nhắn có vẻ là câu trả lời sẽ được xử lý như câu trả lời.',
      nut: ['ASKING'],
      ket: 'mot-phan', loi: 'M5',
      code: { file: C + 'clarification-responder.ts', tu: 175, den: 179 },
    },
    {
      phan: 'Trả lời lạc đề',
      noi: 'Chuyển nội bộ thứ hai: câu trả lời lạc đề. Hệ thống lọc trước không tốn token, rồi nhờ AI xác nhận; chỉ khi AI kết luận lạc đề, người phỏng vấn mới nhắc lại câu hỏi. Giới hạn một lần mỗi câu, ba lần mỗi buổi, và không áp dụng cho câu mở đầu giới thiệu bản thân. Hình thiếu giới hạn ba lần mỗi buổi và ngoại lệ câu mở đầu.',
      nut: ['ASKING'],
      ket: 'mot-phan', loi: 'M5',
      code: { file: C + 'off-topic-redirect.ts', tu: 71, den: 79 },
    },
    {
      phan: 'Trả lời',
      noi: 'Ứng viên trả lời: câu hỏi sang trạng thái đã trả lời. Hành động khi vào trạng thái là đánh giá độ phủ ý chính, không gọi AI, để quyết định lượt tiếp. Code làm đúng như vậy, trừ câu kết: câu kết không được đánh giá độ phủ.',
      nut: ['ASKING', 'ANSWERED'], duong: ['ASKING>ANSWERED'], chay: 'ASKING>ANSWERED',
      ket: 'khop',
      code: { file: C + 'TurnPlanner.ts', tu: 68, den: 80 },
    },
    {
      phan: 'Bỏ qua',
      noi: 'Ứng viên bấm bỏ qua: câu hỏi sang trạng thái đã bỏ qua. Code còn coi câu trả lời để trống là bỏ qua. Lưu ý: trạng thái này có trên hình, nhưng use case bỏ qua câu hỏi lại thiếu trong biểu đồ H3.6b, nên hai hình đang mâu thuẫn.',
      nut: ['ASKING', 'SKIPPED'], duong: ['ASKING>SKIPPED'], chay: 'ASKING>SKIPPED',
      ket: 'khop', loi: 'S1',
      code: { file: C + 'ConversationService.ts', tu: 75, den: 76 },
    },
    {
      phan: 'Không điểm',
      noi: 'Trong ô đã bỏ qua, hình ghi hành động khi vào trạng thái là ghi không điểm. Code không làm việc này lúc bỏ qua. Điểm không chỉ được gán khi chấm cả buổi ở cuối: câu nào không có câu trả lời thì điểm bị ép về không. Nên chuyển ghi chú này sang mũi tên chấm điểm.',
      nut: ['SKIPPED'],
      ket: 'mot-phan', loi: 'M5',
      code: { file: 'backend/src/services/ai/output-validation.ts', tu: 101, den: 104 },
    },
    {
      phan: 'Không chấm',
      noi: 'Khi buổi kết thúc sớm hoặc bị bỏ dở, câu đang hỏi dở chuyển sang không chấm. Code khi kết thúc sớm chỉ lấy các câu chính và câu nối tiếp đã có thời điểm trả lời; câu đang hỏi chưa có câu trả lời nên bị loại.',
      nut: ['ASKING', 'Không chấm'], duong: ['ASKING>DROPPED'], chay: 'ASKING>DROPPED',
      ket: 'khop',
      code: { file: 'backend/src/services/interview/InterviewAbandonmentService.ts', tu: 198, den: 213 },
    },
    {
      phan: 'Chấm cuối buổi',
      noi: 'Câu đã trả lời và câu bỏ qua cùng chờ chấm. Khi buổi kết thúc, hệ thống gom câu chính và câu nối tiếp thành bản nộp: có chữ thì là đã trả lời, không có chữ thì là bỏ qua. Câu kết bị loại khỏi bản nộp. AI chấm cả buổi một lần, rồi các câu sang đã chấm.',
      nut: ['WAITING', 'Đã chấm'], duong: ['WAITING>GRADED'], chay: 'WAITING>GRADED',
      ket: 'khop',
      code: { file: C + 'ConversationService.ts', tu: 169, den: 178 },
    },
    {
      phan: 'Câu kết, bỏ dở',
      noi: 'Mũi tên từ chờ chấm sang không chấm có hai trường hợp: buổi bị bỏ dở, hoặc câu đó là câu kết. Code loại câu kết ở cả hai nơi: khi gom bản nộp, và khi tiến trình nền lấy danh sách câu cần chấm.',
      nut: ['WAITING', 'Không chấm'], duong: ['WAITING>DROPPED'], chay: 'WAITING>DROPPED',
      ket: 'khop',
      code: { file: 'backend/src/services/interview/InterviewOperationProcessor.ts', tu: 192, den: 198 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.11. Các bước chuyển chính đều khớp với code. Ba chỗ cần sửa nhỏ: ghi thêm giới hạn theo buổi cho hỏi lại và lạc đề, và chuyển ghi chú không điểm từ lúc bỏ qua sang lúc chấm. Chỗ đáng sửa nhất nằm ở hình khác: biểu đồ use case H3.6b cần thêm bỏ qua câu hỏi cho khớp với hình này.',
      bang: [
        ['Đặt câu hỏi → Đang hỏi', 'khop'],
        ['Hỏi lại (≤ 2/câu, thiếu ≤ 6/buổi)', 'mot-phan', 'M5'],
        ['Lạc đề (≤ 1/câu, thiếu ≤ 3/buổi)', 'mot-phan', 'M5'],
        ['Trả lời → đánh giá độ phủ', 'khop'],
        ['Bỏ qua (H3.6b thiếu use case)', 'khop', 'S1'],
        ['Bỏ qua: "ghi 0 điểm" sai thời điểm', 'mot-phan', 'M5'],
        ['Kết thúc sớm / bỏ dở → Không chấm', 'khop'],
        ['Chờ chấm → Đã chấm', 'khop'],
        ['Câu kết → Không chấm', 'khop'],
      ],
    },
  ],
};
