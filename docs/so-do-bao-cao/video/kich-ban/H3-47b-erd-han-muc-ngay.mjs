// Tác dụng: Kịch bản video H3.47b (ERD nhóm hạn mức ngày). Đối chiếu code 23/12/2026 (thư mục làm việc, gồm
//   thay đổi DATA-1 chưa commit ở userId của ba collection hạn mức).
const R = 'backend/src/repositories/';

export default {
  ma: 'H3.47b',
  ten: 'ERD hạn mức ngày',
  loai: 'Sơ đồ thực thể – quan hệ',
  svg: 'erd/out/H3-47b-erd-han-muc-ngay.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Hình H3.47b là ERD ba loại hạn mức theo ngày: số buổi phỏng vấn, số lần tải JD hoặc CV, và số lần nhận dạng giọng nói. Mỗi người dùng có một tài liệu cho mỗi ngày. Con số giới hạn lấy từ cấu hình máy chủ, không lưu trong cơ sở dữ liệu; tài liệu chỉ đếm số lượt đã dùng.',
    },
    {
      phan: 'Người dùng – hạn mức',
      noi: 'Ba quan hệ một người dùng – nhiều tài liệu hạn mức, cặp người dùng và ngày là duy nhất. Trên nhánh chính mã người dùng lưu kiểu chuỗi, ghi ở E-02; nhánh DATA-1 chưa commit đổi sang ObjectId như code bên phải. Hạn mức giọng nói trong code còn có trường múi giờ bắt buộc mà hình chưa vẽ, gộp vào M12.',
      nut: ['User', 'IQ', 'KQ', 'SQ'], duong: ['User>IQ', 'User>KQ', 'User>SQ'],
      ket: 'mot-phan', loi: 'M12',
      code: { file: 'backend/src/models/stt-quota.model.ts', tu: 16, den: 26 },
    },
    {
      phan: 'Giữ chỗ nguyên tử',
      noi: 'Giữ chỗ một buổi phỏng vấn là một lệnh nguyên tử: chỉ tăng số đã dùng khi còn dưới giới hạn và khoá của lượt này chưa có trong mảng, đồng thời thêm lượt vào mảng với trạng thái giữ chỗ. Hai yêu cầu đồng thời không thể vượt giới hạn, gửi lại cùng khoá không tốn thêm lượt.',
      nut: ['IQ', 'RSV'],
      ket: 'khop',
      code: { file: R + 'interview-quota.repository.ts', tu: 93, den: 122 },
    },
    {
      phan: 'Ba trạng thái lượt',
      noi: 'Lượt phỏng vấn có ba trạng thái. Máy chủ nhận lệnh sinh câu hỏi và trả lời đã tiếp nhận thì chốt lượt. Yêu cầu lỗi trước khi chốt thì xoá lượt khỏi mảng và giảm số đã dùng. Nếu sau đó worker sinh câu hỏi thất bại hẳn, lượt được đánh dấu hoàn lại và trả một lượt, trong cùng giao dịch đánh dấu buổi thất bại, để người dùng không mất lượt vì lỗi phía hệ thống. Chấm điểm lỗi thì không hoàn, vì đã có chấm lại. Khớp với ba giá trị trên hình.',
      nut: ['IQ', 'RSV'], duong: ['IQ>RSV'], chay: 'IQ>RSV',
      ket: 'khop',
      code: { file: 'backend/src/services/interview/InterviewOperationProcessor.ts', tu: 711, den: 732 },
    },
    {
      phan: 'Hạn mức tải JD, CV',
      noi: 'Hạn mức tải JD, CV dùng cùng mảng lượt nhưng chỉ hai trạng thái: giữ chỗ và đã chốt. Tải lỗi thì lượt bị xoá khỏi mảng và trả lại một lượt. Chú thích trên hình ghi đúng điều này.',
      nut: ['KQ', 'RSV'], duong: ['KQ>RSV'], chay: 'KQ>RSV',
      ket: 'khop',
      code: { file: R + 'intake-quota.repository.ts', tu: 242, den: 282 },
    },
    {
      phan: 'Hạn mức giọng nói',
      noi: 'Hạn mức nhận dạng giọng nói đơn giản hơn: không có mảng lượt, chỉ tăng số đã dùng khi còn dưới giới hạn, lỗi thì giảm lại một. Hình không vẽ quan hệ tới lượt giữ chỗ cho collection này là đúng.',
      nut: ['SQ'],
      ket: 'khop',
      code: { file: 'backend/src/services/quota/SttQuotaService.ts', tu: 19, den: 47 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.47b. Ba collection, một mảng nhúng và năm quan hệ khớp với model; cơ chế giữ chỗ, chốt, trả lượt đúng thiết kế. Cần sửa hình: thêm múi giờ cho hạn mức giọng nói. Ghi chú thêm: tài liệu hạn mức theo ngày không có hạn tự xoá, mỗi người dùng tích một tài liệu mỗi ngày; nên đưa vào việc dọn dữ liệu cùng mã L8.',
      bang: [
        ['Người dùng 1 – n hạn mức, duy nhất (người dùng, ngày)', 'khop', 'E-02'],
        ['SttQuota thiếu múi giờ trên hình', 'mot-phan', 'M12'],
        ['Giữ chỗ nguyên tử, chống vượt và gửi lặp', 'khop'],
        ['Lượt phỏng vấn: giữ chỗ → chốt → hoàn lại', 'khop'],
        ['Lượt tải JD/CV: giữ chỗ → chốt, lỗi thì xoá', 'khop'],
        ['Giọng nói: chỉ bộ đếm', 'khop'],
        ['Tài liệu hạn mức không tự dọn', 'khop', 'L8'],
      ],
    },
  ],
};
