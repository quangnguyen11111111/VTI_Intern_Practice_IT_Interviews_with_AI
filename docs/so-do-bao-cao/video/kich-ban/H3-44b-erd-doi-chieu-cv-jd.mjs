// Tác dụng: Kịch bản video H3.44b (ERD nhóm đối chiếu CV và JD). Đối chiếu code 23/12/2026.
const FA = 'backend/src/models/fit-assessment.model.ts';
const FAS = 'backend/src/services/fit/FitAssessmentService.ts';

export default {
  ma: 'H3.44b',
  ten: 'ERD đối chiếu CV và JD',
  loai: 'Sơ đồ thực thể – quan hệ',
  svg: 'erd/out/H3-44b-erd-doi-chieu-cv-jd.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Hình H3.44b là ERD của phần đối chiếu CV với JD. Trung tâm là kết quả đối chiếu; ba ô nét đứt là dữ liệu nhúng trong nó: kết quả từng yêu cầu, gợi ý xử lý lỗ hổng và bản CV theo JD. Bên phải là chính sách chấm độ phù hợp do quản trị viên phát hành.',
    },
    {
      phan: 'Kết quả đối chiếu',
      noi: 'Mỗi kết quả đối chiếu gắn với một hồ sơ JD và một hồ sơ CV; một hồ sơ có thể nằm trong nhiều kết quả. Code khớp: hai mã hồ sơ đều bắt buộc, cùng điểm từ không tới một trăm và bốn mức xếp loại.',
      nut: ['JD', 'CV', 'FA'], duong: ['JD>FA', 'CV>FA'], chay: 'CV>FA',
      ket: 'khop',
      code: { file: FA, tu: 174, den: 182 },
    },
    {
      phan: 'Bộ đệm kết quả',
      noi: 'Mã băm đầu vào được ghép từ khoá của CV, khoá của JD, phiên bản chính sách và phiên bản bộ chấm. Cùng người dùng và cùng mã băm thì trả lại kết quả cũ, không tính lại; vì vậy khi đổi logic chấm phải tăng phiên bản bộ chấm. Trường phiên bản bộ chấm trên hình là đúng chỗ.',
      nut: ['FA'],
      ket: 'khop',
      code: { file: FAS, tu: 307, den: 315 },
    },
    {
      phan: 'Chính sách chấm',
      noi: 'Kết quả đối chiếu tham chiếu chính sách bằng số phiên bản, không bằng ObjectId. Cách này đúng vì số phiên bản có chỉ mục duy nhất. Model còn kiểm tra tổng ba trọng số nhóm bằng một trước khi lưu. Chuyện phát hành chính sách thiếu giao dịch và chưa có thao tác huỷ bản nháp đã nói ở video H3.16a, mã GAP-09.',
      nut: ['FP', 'FA'], duong: ['FP>FA'], chay: 'FP>FA',
      ket: 'khop', loi: 'GAP-09',
      code: { file: 'backend/src/models/fit-policy.model.ts', tu: 70, den: 79 },
    },
    {
      phan: 'Lần đối chiếu trước',
      noi: 'Quan hệ tự tham chiếu tới lần đối chiếu trước. Khi tạo kết quả mới, hệ thống lấy kết quả gần nhất của cùng người dùng với cùng JD và ghi lại mã của nó, để màn hình so sánh điểm trước và sau khi sửa CV. Không hoặc một ở mỗi đầu là đúng. Nếu kết quả trước đã bị xoá theo CV, phía so sánh trả về rỗng chứ không lỗi.',
      nut: ['FA'], duong: ['FA>FA'], chay: 'FA>FA',
      ket: 'khop',
      code: { file: FAS, tu: 392, den: 396 },
    },
    {
      phan: 'Kết quả từng yêu cầu',
      noi: 'Mỗi yêu cầu của JD có một dòng kết quả: đạt, đạt một phần, bằng chứng yếu, thiếu, hoặc không kiểm chứng được; khớp qua tên đúng, qua cây cha – con hay qua kỹ năng liên quan; và phần điểm đóng góp. Code khớp, có thêm độ mạnh khớp và mã lý do mà hình bỏ qua.',
      nut: ['FA', 'FB'], duong: ['FA>FB'], chay: 'FA>FB',
      ket: 'khop',
      code: { file: FA, tu: 189, den: 199 },
    },
    {
      phan: 'Gợi ý xử lý lỗ hổng',
      noi: 'Mỗi lỗ hổng có một loại hành động: làm nổi bật, đổi tên cho khớp JD, bổ sung số liệu, hỏi xác nhận, hoặc cần học thêm. Kèm điểm tăng ước tính và câu trả lời xác nhận có hoặc không. Code khớp, còn có thêm điểm và mức dự kiến sau khi sửa, cùng vị trí trong CV cần sửa.',
      nut: ['FA', 'GA'], duong: ['FA>GA'], chay: 'FA>GA',
      ket: 'khop',
      code: { file: FA, tu: 220, den: 241 },
    },
    {
      phan: 'CV theo JD',
      noi: 'Bản CV theo JD nhúng trong kết quả, không hoặc một bản. Danh sách câu đề xuất đang chờ giữ hay bỏ chỉ có khi còn câu chờ duyệt; code để trống được, nhưng hình đánh dấu bắt buộc. Hình cũng chỉ liệt kê kinh nghiệm và dự án, trong khi code còn thành tích, học vấn, chứng chỉ, ngoại ngữ. Hai chỗ này gộp vào M12.',
      nut: ['FA', 'TC'], duong: ['FA>TC'], chay: 'FA>TC',
      ket: 'mot-phan', loi: 'M12',
      code: { file: FA, tu: 154, den: 172 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.44b. Hai collection, ba phần nhúng và bảy quan hệ khớp với model, kể cả cách tham chiếu chính sách bằng số phiên bản. Cần sửa hình: bỏ dấu bắt buộc của danh sách câu chờ duyệt và ghi đủ các mục của CV theo JD. Chênh lệch về phát hành chính sách xem video H3.16a, mã GAP-09.',
      bang: [
        ['Hồ sơ JD, CV 1 – n kết quả đối chiếu', 'khop'],
        ['Bộ đệm theo mã băm đầu vào + phiên bản bộ chấm', 'khop'],
        ['Chính sách 1 – n kết quả (qua số phiên bản)', 'khop', 'GAP-09'],
        ['Lần đối chiếu trước 0..1 – 0..1', 'khop'],
        ['Kết quả từng yêu cầu, gợi ý lỗ hổng', 'khop'],
        ['CV theo JD: dấu bắt buộc, thiếu mục', 'mot-phan', 'M12'],
      ],
    },
  ],
};
