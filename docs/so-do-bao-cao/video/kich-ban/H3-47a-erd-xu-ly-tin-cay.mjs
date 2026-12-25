// Tác dụng: Kịch bản video H3.47a (ERD nhóm xử lý tin cậy: thao tác, outbox, sổ cái hạn mức). Đối chiếu code 23/12/2026.
const OP = 'backend/src/models/operation-record.model.ts';

export default {
  ma: 'H3.47a',
  ten: 'ERD xử lý tin cậy',
  loai: 'Sơ đồ thực thể – quan hệ',
  svg: 'erd/out/H3-47a-erd-xu-ly-tin-cay.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Hình H3.47a là ERD của cơ chế xử lý tin cậy cho các việc tốn thời gian như sinh câu hỏi và chấm điểm. Ba collection: thao tác, dùng để chống gửi lặp; sự kiện chờ xử lý, tức hàng đợi outbox; và sổ cái hạn mức AI. Cả ba được ghi trong cùng một giao dịch với thay đổi trạng thái của buổi phỏng vấn, nên không mất lệnh khi máy chủ sập.',
    },
    {
      phan: 'Thao tác',
      noi: 'Mỗi yêu cầu thay đổi buổi phỏng vấn tạo một bản ghi thao tác: ai gửi, gửi tới đường dẫn nào, loại thao tác, buổi bị tác động, trạng thái, số lần thử và hạn giữ khoá. Hai đường nối từ người dùng và từ buổi phỏng vấn khớp với hai trường tham chiếu bắt buộc. Danh sách loại thao tác trong code còn có nộp bài, hình đã gói vào dấu ba chấm.',
      nut: ['User', 'S', 'OP'], duong: ['User>OP', 'S>OP'], chay: 'S>OP',
      ket: 'khop',
      code: { file: OP, tu: 31, den: 52 },
    },
    {
      phan: 'Chống gửi lặp',
      noi: 'Cặp người gửi, đường dẫn và băm của khoá chống lặp là duy nhất. Gửi lại đúng khoá với đúng nội dung thì nhận lại kết quả cũ; cùng khoá mà nội dung khác thì dấu vân tay yêu cầu không khớp, trả lỗi xung đột. Khớp với chú thích. Trường hạn tự xoá có chỉ mục tự huỷ; khi thao tác kết thúc, thành công hay thất bại, code gán hạn bảy ngày, nên bản ghi thao tác tự xoá sau một tuần.',
      nut: ['OP'],
      ket: 'khop',
      code: { file: OP, tu: 55, den: 63 },
    },
    {
      phan: 'Hàng đợi outbox',
      noi: 'Sự kiện chờ xử lý có khoá nghiệp vụ duy nhất, ví dụ chấm buổi này ở bài nộp số mấy, nên không thể có hai lệnh chấm trùng. Bộ điều phối khoá từng sự kiện đến hạn bằng một lệnh nguyên tử, đẩy sang hàng đợi job, thành công thì đánh dấu đã đẩy, lỗi thì lùi thời gian thử lại. Khớp với hình. Tên loại sự kiện trong code có tiền tố INTERVIEW, hình viết rút gọn; nên ghi đúng tên.',
      nut: ['OB', 'S'], duong: ['S>OB'], chay: 'S>OB',
      ket: 'khop',
      code: { file: 'backend/src/infrastructure/jobs/OutboxDispatcher.ts', tu: 59, den: 77 },
    },
    {
      phan: 'Sổ cái hạn mức',
      noi: 'Sổ cái ghi một suất AI được giữ chỗ cho thao tác: giữ chỗ, rồi tất toán kèm số token đã dùng, hoặc trả lại khi lỗi. Khi nộp bài, cùng một giao dịch tạo thao tác, bài nộp, dòng sổ cái và sự kiện outbox, như đoạn code bên phải.',
      nut: ['OP', 'LED', 'OB', 'User'], duong: ['OP>LED', 'User>LED', 'OP>OB'], chay: 'OP>LED',
      ket: 'khop',
      code: { file: 'backend/src/services/interview/InterviewWorkflowService.ts', tu: 132, den: 150 },
    },
    {
      phan: 'Lực lượng quan hệ',
      noi: 'Hình vẽ một thao tác có nhiều sự kiện outbox và nhiều dòng sổ cái. Trong code, mỗi thao tác sinh câu hỏi hoặc nộp bài tạo đúng một sự kiện và một dòng sổ cái; lỗi thì cập nhật lại chính sự kiện đó chứ không tạo mới; còn thao tác trả lời lượt, hỏi lại, bỏ buổi thì không tạo cái nào. Chấm lại tạo thao tác mới. Vậy hai quan hệ này nên là một – không hoặc một. Đề xuất mã M14.',
      nut: ['OP', 'OB', 'LED'], duong: ['OP>OB', 'OP>LED'], chay: 'OP>OB',
      ket: 'mot-phan', loi: 'M14',
      code: { file: 'backend/src/services/interview/InterviewOperationProcessor.ts', tu: 663, den: 680 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.47a. Ba collection, sáu quan hệ và hai ràng buộc duy nhất khớp với model, cơ chế outbox chạy đúng thiết kế. Cần sửa hình: đổi hai quan hệ từ thao tác sang một – không hoặc một, và ghi đúng tên loại sự kiện.',
      bang: [
        ['Người dùng, buổi 1 – n thao tác', 'khop'],
        ['Duy nhất (người gửi, đường dẫn, khoá); vân tay yêu cầu', 'khop'],
        ['Outbox: khoá nghiệp vụ duy nhất, giữ khoá, lùi thử lại', 'khop'],
        ['Sổ cái: giữ chỗ → tất toán / trả lại', 'khop'],
        ['Thao tác – outbox, sổ cái: nên là 1 – 0..1', 'mot-phan', 'M14'],
      ],
    },
  ],
};
