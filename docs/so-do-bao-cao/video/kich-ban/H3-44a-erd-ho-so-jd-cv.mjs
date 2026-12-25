// Tác dụng: Kịch bản video H3.44a (ERD nhóm hồ sơ JD và CV). Đối chiếu code 23/12/2026.
const JD = 'backend/src/models/job-requirement-profile.model.ts';
const CV = 'backend/src/models/candidate-profile.model.ts';

export default {
  ma: 'H3.44a',
  ten: 'ERD hồ sơ JD và CV',
  loai: 'Sơ đồ thực thể – quan hệ',
  svg: 'erd/out/H3-44a-erd-ho-so-jd-cv.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Hình H3.44a là ERD của bản bóc tách có cấu trúc từ JD và CV. Hai collection chính là hồ sơ JD và hồ sơ CV. Hai ô viền đứt là tài liệu nhúng, lưu ngay trong tài liệu cha: danh sách yêu cầu của JD và danh sách kỹ năng của CV. Người dùng và kỹ năng là thực thể thuộc nhóm khác, tô xám.',
    },
    {
      phan: 'Hồ sơ JD',
      noi: 'Một người dùng có nhiều hồ sơ JD. Code khớp: mã người dùng bắt buộc, tham chiếu người dùng, cùng nhãn, mã băm nguồn, vị trí và cấp độ có thể trống. Hồ sơ còn nhiều trường phụ như định dạng tệp, chất lượng bóc tách, địa điểm; hình không vẽ, thuộc E-06.',
      nut: ['User', 'JD'], duong: ['User>JD'], chay: 'User>JD',
      ket: 'khop', loi: 'E-06',
      code: { file: JD, tu: 56, den: 68 },
    },
    {
      phan: 'Tải trùng tệp',
      noi: 'Mã băm nguồn có chỉ mục duy nhất theo cặp người dùng và mã băm. Nghĩa là cùng một người tải lại đúng tài liệu cũ thì không sinh hồ sơ mới: nếu bản cũ do AI bóc tách với cùng phiên bản thì trả lại luôn, không gọi AI; khác phiên bản thì bóc lại và ghi đè lên chính hồ sơ đó. Ràng buộc này chưa có trên hình; nên ghi thêm dấu duy nhất ghép cho cặp này.',
      nut: ['JD', 'CV'],
      ket: 'khop',
      code: { file: JD, tu: 96, den: 97 },
    },
    {
      phan: 'Yêu cầu JD',
      noi: 'Hồ sơ JD nhúng danh sách yêu cầu. Mỗi yêu cầu có mã, câu gốc trong JD, mức bắt buộc: phải có, nên có hoặc điểm cộng; số năm tối thiểu và trọng số. Quan hệ nét đứt một – nhiều khớp với cách nhúng mảng trong code.',
      nut: ['JD', 'JR'], duong: ['JD>JR'], chay: 'JD>JR',
      ket: 'khop',
      code: { file: JD, tu: 69, den: 77 },
    },
    {
      phan: 'Yêu cầu – kỹ năng',
      noi: 'Một yêu cầu gắn với nhiều kỹ năng, ví dụ "SQL hoặc NoSQL", và một kỹ năng xuất hiện ở nhiều yêu cầu, nên nhiều – nhiều là đúng. Nhưng hình thiếu một trường bắt buộc có ý nghĩa nghiệp vụ: loại yêu cầu, gồm kỹ thuật, kinh nghiệm, học vấn, kỹ năng mềm, ngoại ngữ. Bộ chấm độ phù hợp dựa vào trường này, ví dụ yêu cầu kỹ năng mềm không bị trừ điểm khi CV không ghi. Đề xuất mã M12: thêm loại yêu cầu vào hình.',
      nut: ['JR', 'Skill'], duong: ['JR>Skill'], chay: 'JR>Skill',
      ket: 'mot-phan', loi: 'M12',
      code: { file: JD, tu: 72, den: 82 },
    },
    {
      phan: 'Hồ sơ CV',
      noi: 'Một người dùng có nhiều hồ sơ CV, cùng chỉ mục duy nhất người dùng với mã băm như JD. Hồ sơ CV giữ tổng số năm kinh nghiệm và các mảng nhúng kinh nghiệm, dự án, học vấn, chứng chỉ. Code còn có cấp độ đoán từ CV, tham chiếu bảng cấp độ, chưa có trên hình và chú thích.',
      nut: ['User', 'CV'], duong: ['User>CV'], chay: 'User>CV',
      ket: 'khop',
      code: { file: CV, tu: 110, den: 121 },
    },
    {
      phan: 'Kỹ năng trong CV',
      noi: 'Hồ sơ CV nhúng danh sách kỹ năng; mỗi phần tử trỏ đúng một kỹ năng, nên nhiều phần tử – một kỹ năng là đúng. Có nguồn bằng chứng: ghi rõ hay suy ra, và vị trí trong CV. Hình thiếu độ mạnh từ không đến một và số lần được nhắc, hai trường bắt buộc mà bộ chấm dùng để tính điểm, cùng cờ đã đối chiếu với văn bản CV. Cũng thuộc M12.',
      nut: ['CV', 'CS', 'Skill'], duong: ['CV>CS', 'CS>Skill'], chay: 'CS>Skill',
      ket: 'mot-phan', loi: 'M12',
      code: { file: CV, tu: 122, den: 139 },
    },
    {
      phan: 'Trạng thái',
      noi: 'Trạng thái hồ sơ trong code có thêm lưu trữ, nhưng không thao tác nào dùng, nên hình chỉ vẽ hoạt động, ghi ở E-03. Một bẫy tiềm ẩn: code có chỉ mục tự huỷ theo hạn văn bản thô. Chỉ mục tự huỷ của MongoDB xoá cả tài liệu, không chỉ một trường. Hiện trường này luôn trống nên vô hại; nhưng nếu sau này bật lưu văn bản thô hai mươi bốn giờ như tài liệu thiết kế ghi, cả hồ sơ CV sẽ bị xoá theo. Đề xuất mã L6.',
      nut: ['JD', 'CV'],
      ket: 'mot-phan', loi: 'L6',
      code: { file: CV, tu: 196, den: 205 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.44a. Hai collection, hai mảng nhúng và sáu quan hệ khớp với model. Cần sửa hình: thêm loại yêu cầu, độ mạnh và số lần nhắc của kỹ năng, dấu duy nhất ghép người dùng với mã băm. Phía code: gỡ hoặc đổi chỉ mục tự huỷ của văn bản thô trước khi có ai bật nó.',
      bang: [
        ['Người dùng 1 – n hồ sơ JD, 1 – n hồ sơ CV', 'khop'],
        ['Duy nhất (người dùng, mã băm): tải trùng dùng lại', 'khop'],
        ['JD nhúng yêu cầu; yêu cầu n – n kỹ năng', 'khop'],
        ['Thiếu loại yêu cầu, độ mạnh, số lần nhắc', 'mot-phan', 'M12'],
        ['CV nhúng kỹ năng; kỹ năng n – 1 SkillNode', 'khop'],
        ['Chỉ ACTIVE (bỏ ARCHIVED)', 'khop', 'E-03'],
        ['Chỉ mục tự huỷ xoá cả hồ sơ CV', 'mot-phan', 'L6'],
      ],
    },
  ],
};
