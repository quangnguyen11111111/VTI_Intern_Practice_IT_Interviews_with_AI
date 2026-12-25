// Tác dụng: Kịch bản video H3.41 (ERD tổng quan: 24 collection nghiệp vụ, 6 nhóm). Đối chiếu code 23/12/2026
//   (thư mục làm việc, gồm thay đổi DATA-1 chưa commit).
const G1 = 'Người dùng và bảo mật (H3.42)';
const G2 = 'Danh mục và kỹ năng (H3.43)';
const G3 = 'Hồ sơ JD, CV và đối chiếu (H3.44a, H3.44b)';
const G4 = 'Ngân hàng câu hỏi (H3.45)';
const G5 = 'Buổi phỏng vấn (H3.46)';
const G6 = 'Xử lý tin cậy và hạn mức (H3.47a, H3.47b)';

export default {
  ma: 'H3.41',
  ten: 'ERD tổng quan',
  loai: 'Sơ đồ thực thể – quan hệ',
  svg: 'erd/out/H3-41-erd-tong-quan.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Hình H3.41 là ERD tổng quan của cơ sở dữ liệu: hai mươi bốn collection nghiệp vụ chia sáu nhóm, mỗi nhóm có một hình chi tiết riêng từ H3.42 tới H3.47b. Hình này chỉ vẽ quan hệ chính giữa các nhóm và ẩn thuộc tính. Hai ô viền đậm là hai thực thể trung tâm: kết quả đối chiếu CV với JD, và buổi phỏng vấn.',
      nut: ['FA', 'S'],
    },
    {
      phan: 'Người dùng',
      noi: 'Nhóm người dùng và bảo mật. Người dùng sở hữu hồ sơ JD, hồ sơ CV và buổi phỏng vấn, ba đường nối khớp với ba trường mã người dùng. Khi xoá tài khoản, hệ thống xoá mọi dữ liệu của người đó trong một giao dịch, theo đúng các quan hệ sở hữu này, như đoạn code bên phải. Mã người dùng của buổi phỏng vấn trên nhánh chính còn lưu chuỗi, E-02, nhánh DATA-1 đang sửa.',
      nut: [G1, 'JD', 'CV', 'S'], duong: ['User>JD', 'User>CV', 'User>S'], chay: 'User>S',
      ket: 'khop', loi: 'E-02',
      code: { file: 'backend/src/services/auth/account-deletion.ts', tu: 80, den: 100 },
    },
    {
      phan: 'Danh mục kỹ năng',
      noi: 'Nhóm danh mục và kỹ năng là từ điển dùng chung. Yêu cầu trong JD và câu hỏi trong ngân hàng đều quy về kỹ năng, nên hai tài liệu viết khác chữ vẫn so được. Vị trí công việc quyết định khung buổi phỏng vấn. Kỹ năng trong CV cũng quy về kỹ năng nhưng hình tổng quan không vẽ đường này, trong khi thuyết minh nói kỹ năng dùng chung cho JD, CV và ngân hàng; nên thêm đường kỹ năng tới hồ sơ CV cho cân.',
      nut: [G2, 'JD', 'QB', 'BP'], duong: ['Skill>JD', 'Skill>QB', 'Role>BP'], chay: 'Skill>JD',
      ket: 'khop',
    },
    {
      phan: 'Hồ sơ và đối chiếu',
      noi: 'Nhóm hồ sơ JD, CV và đối chiếu. Mỗi cặp JD với CV sinh kết quả đối chiếu; một hồ sơ nằm trong nhiều kết quả. Chính sách chấm nằm cùng nhóm, liên kết bằng số phiên bản, xem H3.44b. Khớp với code.',
      nut: [G3], duong: ['JD>FA', 'CV>FA'], chay: 'CV>FA',
      ket: 'khop',
    },
    {
      phan: 'Đối chiếu – buổi',
      noi: 'Một buổi phỏng vấn có thể dựa trên một kết quả đối chiếu, để hỏi bám JD và CV. Đường nối này đúng ý nghĩa, nhưng chú thích hình viết mọi đường nối là tham chiếu ObjectId, còn code lưu mã kết quả đối chiếu trong thiết lập buổi bằng chuỗi; nhánh DATA-1 cũng chưa đổi trường này. Cần sửa chú thích hoặc đổi kiểu, gộp vào E-02.',
      nut: ['FA', 'S'], duong: ['FA>S'], chay: 'FA>S',
      ket: 'mot-phan', loi: 'E-02',
      code: { file: 'backend/src/models/interview-session.model.ts', tu: 107, den: 118 },
    },
    {
      phan: 'Ngân hàng và buổi',
      noi: 'Nhóm ngân hàng câu hỏi và nhóm buổi phỏng vấn. Buổi chứa nhiều câu hỏi; mỗi câu có thể lấy từ một câu trong ngân hàng, và được chép lại tại thời điểm hỏi. Bài nộp và kết quả chấm nằm trong nhóm buổi, chi tiết ở H3.46. Khớp với code.',
      nut: [G4, G5], duong: ['S>IQ', 'QB>IQ'], chay: 'QB>IQ',
      ket: 'khop',
    },
    {
      phan: 'Xử lý tin cậy',
      noi: 'Nhóm xử lý tin cậy và hạn mức không có đường nối hiện trên hình; chú thích nói nhóm này gắn với người dùng và buổi phỏng vấn. Đúng với code: thao tác và sổ cái trỏ người dùng và buổi, hạn mức ngày trỏ người dùng. Hai video H3.47a và H3.47b đã đi chi tiết.',
      nut: [G6],
      ket: 'khop',
    },
    {
      phan: 'Collection kỹ thuật',
      noi: 'Sáu collection kỹ thuật không vẽ: cấu hình AI, hai bảng giới hạn tần suất, nhật ký gọi AI, bộ đệm kết quả chấm và lần chạy dọn dữ liệu. README nói chúng không tham chiếu thực thể nghiệp vụ nào, trừ nhật ký gọi AI. Thực ra bộ đệm kết quả chấm có mã người dùng, và cấu hình AI ghi người sửa; nên sửa câu này trong README.',
      code: { file: 'backend/src/models/evaluation-cache.model.ts', tu: 18, den: 32 },
      ket: 'mot-phan',
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.41. Sáu nhóm, hai mươi bốn collection và mười một quan hệ chính khớp với model. Cần sửa nhỏ: chú thích mọi đường nối là ObjectId chưa đúng với mã kết quả đối chiếu trong buổi; nên thêm đường kỹ năng tới hồ sơ CV; và sửa câu về collection kỹ thuật trong README. Các lỗi chi tiết hơn nằm ở video của từng nhóm.',
      bang: [
        ['24 collection, 6 nhóm, 2 thực thể trung tâm', 'khop'],
        ['Người dùng sở hữu JD, CV, buổi; xoá tài khoản theo quan hệ', 'khop', 'E-02'],
        ['Danh mục kỹ năng dùng chung (thiếu đường tới CV)', 'khop'],
        ['JD, CV → đối chiếu → buổi (mã lưu chuỗi)', 'mot-phan', 'E-02'],
        ['Ngân hàng → câu hỏi trong buổi', 'khop'],
        ['README: collection kỹ thuật có tham chiếu người dùng', 'mot-phan'],
      ],
    },
  ],
};
