// Tác dụng: Kịch bản video H3.6b (use case tham gia buổi phỏng vấn). Đối chiếu code 23/12/2026.
const R = 'backend/src/routes/interview.route.ts';
const S = 'backend/src/services/conversation/';
const UI = 'backend/client/src/features/InterviewRoom/';

export default {
  ma: 'H3.6b',
  ten: 'Luyện phỏng vấn: tham gia buổi',
  loai: 'Biểu đồ use case',
  svg: 'use-case/out/H3-06b-use-case-tham-gia-buoi-phong-van.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.6b là phần tham gia buổi phỏng vấn. Use case trung tâm là trả lời câu hỏi theo lượt, có bốn phần mở rộng: hỏi lại, đặt câu hỏi cuối buổi, trả lời bằng giọng nói, và gọi video với người phỏng vấn ảo. Ngoài ra ứng viên có thể kết thúc sớm buổi phỏng vấn.',
    },
    {
      phan: 'Trả lời theo lượt',
      noi: 'Trả lời câu hỏi theo lượt: mỗi lần gửi là một lượt, máy chủ đánh giá độ phủ ý chính rồi quyết định hỏi nối tiếp, sang câu mới hay kết thúc. Dịch vụ AI tham gia ở câu hỏi nối tiếp khi câu trả lời nửa vời, và ở lúc chấm cả buổi. Khớp với hình.',
      nut: ['Candidate', 'U3', 'AI'], duong: ['Candidate>U3', 'AI>U3'], chay: 'Candidate>U3',
      ket: 'khop',
      code: { file: R, tu: 279, den: 287 },
    },
    {
      phan: 'Thiếu: bỏ qua',
      noi: 'Đây là lỗi của hình, mã S1. Phòng phỏng vấn có nút bỏ qua, và máy chủ coi câu trả lời trống là bỏ qua; câu bỏ qua bị tính không điểm khi chấm. Biểu đồ trạng thái H3.11 có trạng thái đã bỏ qua, nhưng hình này lại không có use case bỏ qua câu hỏi. Cần thêm bỏ qua câu hỏi, mở rộng trả lời theo lượt, điều kiện không trả lời được.',
      nut: ['U3'],
      ket: 'sai', loi: 'S1',
      code: { file: UI + 'conversation/AnswerComposer.tsx', tu: 278, den: 285 },
    },
    {
      phan: 'Hỏi lại',
      noi: 'Hỏi lại người phỏng vấn, khi chưa rõ câu hỏi. Code có cả hai cách: bấm nút hỏi lại, hoặc máy chủ tự nhận ra tin nhắn là câu hỏi lại. Câu hỏi giữ nguyên, người phỏng vấn giải thích mà không lộ đáp án. Khớp với hình.',
      nut: ['U6', 'U3'], duong: ['U6>U3'], chay: 'U6>U3',
      ket: 'khop',
      code: { file: 'backend/src/validators/interview.validator.ts', tu: 145, den: 152 },
    },
    {
      phan: 'Câu hỏi cuối buổi',
      noi: 'Đặt câu hỏi cho người phỏng vấn cuối buổi, khi đến câu kết. Người phỏng vấn trả lời chỉ dựa trên thông tin trong JD, có hậu kiểm chặn số liệu bịa; ứng viên không hỏi gì thì chỉ chào kết. Khớp với hình.',
      nut: ['U7', 'U3'], duong: ['U7>U3'], chay: 'U7>U3',
      ket: 'khop',
      code: { file: S + 'closing-responder.ts', tu: 4, den: 17 },
    },
    {
      phan: 'Giọng nói',
      noi: 'Trả lời bằng giọng nói, khi ứng viên chọn nói. Âm thanh được gửi lên để chuyển thành chữ, bản chữ đổ vào ô trả lời để ứng viên sửa trước khi gửi. Âm thanh không được lưu. Khớp với hình.',
      nut: ['U4', 'U3'], duong: ['U4>U3'], chay: 'U4>U3',
      ket: 'khop',
      code: { file: R, tu: 289, den: 300 },
    },
    {
      phan: 'Gọi video',
      noi: 'Phỏng vấn qua cuộc gọi video với người phỏng vấn ảo, khi vào phòng gọi. Có các đường dẫn mở phiên video, đọc câu hỏi, ngắt lời và gật đầu. Máy chủ đồ hoạ tắt thì phòng gọi chuyển sang ảnh tĩnh, buổi phỏng vấn vẫn chạy. Khớp với hình.',
      nut: ['U5', 'U3'], duong: ['U5>U3'], chay: 'U5>U3',
      ket: 'khop',
      code: { file: R, tu: 302, den: 320 },
    },
    {
      phan: 'Gọi video gồm nói',
      noi: 'Cuộc gọi video bao gồm trả lời bằng giọng nói: trong phòng gọi, micro tự nhận lúc ứng viên ngừng nói, gửi đoạn âm thanh đi chuyển thành chữ, rồi tự gửi câu trả lời. Quan hệ include là đúng.',
      nut: ['U5', 'U4'], duong: ['U5>U4'], chay: 'U5>U4',
      ket: 'khop',
      code: { file: UI + 'voice/useTurnTaking.ts', tu: 9, den: 10 },
    },
    {
      phan: 'Kết thúc sớm',
      noi: 'Kết thúc sớm buổi phỏng vấn: ứng viên chọn bỏ buổi, hoặc kết thúc và chấm phần đã trả lời. Muốn chấm thì phải trả lời ít nhất hai câu chính. Khớp với hình.',
      nut: ['Candidate', 'U8'], duong: ['Candidate>U8'], chay: 'Candidate>U8',
      ket: 'khop',
      code: { file: R, tu: 381, den: 391 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.6b. Sáu use case và các quan hệ mở rộng, bao gồm đều khớp với code. Có một lỗi cần sửa: thiếu use case bỏ qua câu hỏi, làm hình này mâu thuẫn với biểu đồ trạng thái H3.11.',
      bang: [
        ['Trả lời theo lượt + AI', 'khop'],
        ['Thiếu use case "Bỏ qua câu hỏi"', 'sai', 'S1'],
        ['Hỏi lại «extend» [chưa rõ câu hỏi]', 'khop'],
        ['Câu hỏi cuối buổi «extend» [đến câu kết]', 'khop'],
        ['Giọng nói «extend» [chọn nói]', 'khop'],
        ['Gọi video «extend», «include» giọng nói', 'khop'],
        ['Kết thúc sớm (≥ 2 câu chính để chấm)', 'khop'],
      ],
    },
  ],
};
