// Tác dụng: Kịch bản video H3.43 (ERD nhóm danh mục và kỹ năng). Đối chiếu code 23/12/2026.
const M = 'backend/src/models/';

export default {
  ma: 'H3.43',
  ten: 'ERD danh mục và kỹ năng',
  loai: 'Sơ đồ thực thể – quan hệ',
  svg: 'erd/out/H3-43-erd-danh-muc-ky-nang.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Hình H3.43 là ERD nhóm danh mục: vị trí công việc, cấp độ, công nghệ và cây kỹ năng. Đây là dữ liệu nền mà quản trị viên duy trì; phần bóc tách CV, JD, chấm độ phù hợp và chọn câu hỏi đều tra cứu vào nhóm này. Các quan hệ nhiều – nhiều được lưu bằng mảng ObjectId nằm trong một phía.',
    },
    {
      phan: 'Ba danh mục',
      noi: 'Vị trí, cấp độ và công nghệ có cùng khung: mã duy nhất, tên, mô tả và trạng thái hoạt động hoặc không hoạt động. Code khớp. Công nghệ còn có thêm trường biểu tượng; hình bỏ qua vì chỉ dùng cho giao diện, thuộc nhóm trường phụ E-06.',
      nut: ['Role', 'Level', 'Tech'],
      ket: 'khop', loi: 'E-06',
      code: { file: M + 'role.model.ts', tu: 15, den: 43 },
    },
    {
      phan: 'Vị trí – công nghệ',
      noi: 'Vị trí và công nghệ là nhiều – nhiều: một công nghệ như JavaScript dùng cho nhiều vị trí, một vị trí cần nhiều công nghệ. Mảng mã vị trí nằm ở phía công nghệ, có chỉ mục để lọc công nghệ theo vị trí. Khớp với hình.',
      nut: ['Role', 'Tech'], duong: ['Role>Tech'], chay: 'Role>Tech',
      ket: 'khop',
      code: { file: M + 'technology.model.ts', tu: 37, den: 56 },
    },
    {
      phan: 'Kỹ năng',
      noi: 'Kỹ năng có mã duy nhất, tên song ngữ, loại kỹ năng trong mười giá trị như ngôn ngữ, framework, cơ sở dữ liệu, và danh sách tên gọi khác. Tên gọi khác được chuẩn hoá về chữ thường, là chỗ bộ chuẩn hoá kỹ năng dò khi đọc CV và JD. Khớp với hình.',
      nut: ['Skill'],
      ket: 'khop',
      code: { file: M + 'skill-node.model.ts', tu: 46, den: 69 },
    },
    {
      phan: 'Kỹ năng – vị trí, công nghệ',
      noi: 'Kỹ năng gắn với nhiều vị trí qua mảng mã vị trí, quan hệ nhiều – nhiều. Kỹ năng gắn với nhiều nhất một công nghệ, có thể để trống, nên là không hoặc một công nghệ – nhiều kỹ năng. Code khớp cả hai ký hiệu.',
      nut: ['Role', 'Tech', 'Skill'], duong: ['Role>Skill', 'Tech>Skill'], chay: 'Tech>Skill',
      ket: 'khop',
      code: { file: M + 'skill-node.model.ts', tu: 70, den: 74 },
    },
    {
      phan: 'Cây cha – con',
      noi: 'Quan hệ tự tham chiếu kỹ năng cha: ví dụ Redux là con của React. Model khớp với hình. Nhưng tên gọi cây kỹ năng nghĩa là không được có vòng, và code chưa giữ điều đó. API sửa kỹ năng nhận kỹ năng cha bất kỳ, không kiểm tra kỹ năng cha có tồn tại, có phải chính nó, có tạo vòng hay không. Khi chấm độ phù hợp, hàm dựng cây đi ngược lên cha bằng vòng lặp không có giới hạn. Chỉ cần đặt một kỹ năng làm cha của chính nó là vòng lặp chạy mãi, máy chủ treo. Nơi khác trong phần bóc tách CV thì có chặn tối đa hai mươi bước. Đề xuất mã S7: kiểm tra vòng khi sửa, và thêm giới hạn bước ở hàm dựng cây.',
      nut: ['Skill'], duong: ['Skill>Skill'], chay: 'Skill>Skill',
      ket: 'chua-co', loi: 'S7',
      code: { file: 'backend/src/services/fit/FitAssessmentService.ts', tu: 151, den: 166 },
    },
    {
      phan: 'Kỹ năng liên quan',
      noi: 'Quan hệ kỹ năng liên quan, ví dụ React và Vue, dùng để cho điểm một phần khi CV có kỹ năng cùng họ. Quan hệ này phải đối xứng, và bộ chấm độ phù hợp giả định như vậy. Dữ liệu seed ghi cả hai chiều. Nhưng khi quản trị viên sửa danh sách liên quan qua API, chỉ một phía được ghi, phía kia không đổi. Kết quả: CV có React được tính gần đúng cho JD cần Vue, còn chiều ngược lại thì không. Đề xuất mã M11.',
      nut: ['Skill'], duong: ['Skill>Skill#2'], chay: 'Skill>Skill#2',
      ket: 'mot-phan', loi: 'M11',
      code: { file: 'backend/src/seeds/skill-node.seed.ts', tu: 371, den: 378 },
    },
    {
      phan: 'Duyệt kỹ năng',
      noi: 'Trạng thái kỹ năng có thêm giá trị chờ duyệt, cho kỹ năng do job đề xuất tự động. Khi duyệt, hệ thống ghi người duyệt và thời điểm duyệt, khớp với trường người duyệt trên hình. Như đã nói ở video H3.15, chưa có thao tác từ chối hay ngừng dùng kỹ năng, mã S6.',
      nut: ['Skill'],
      ket: 'khop', loi: 'S6',
      code: { file: 'backend/src/services/taxonomy/SkillNodeService.ts', tu: 82, den: 100 },
    },
    {
      phan: 'Cấp độ',
      noi: 'Cấp độ không có đường nối nào trong nhóm này; nó được các nhóm khác tham chiếu: câu hỏi trong ngân hàng, khung buổi phỏng vấn, cấp độ của JD và cấp độ đoán từ CV. Chú thích trên hình nói đúng điều này.',
      nut: ['Level'],
      ket: 'khop',
      code: { file: M + 'question-bank-item.model.ts', tu: 186, den: 189 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.43. Bốn thực thể và năm quan hệ khớp với model. Hai chỗ code chưa giữ đúng ý thiết kế: cây kỹ năng có thể bị tạo vòng làm treo máy chủ, mã S7, cần ưu tiên sửa; và quan hệ liên quan mất tính đối xứng khi sửa qua API, mã M11. Hình không cần sửa.',
      bang: [
        ['Role, Level, Technology: mã duy nhất, trạng thái', 'khop', 'E-06'],
        ['Vị trí n – n công nghệ', 'khop'],
        ['Kỹ năng n – n vị trí, 0..1 công nghệ – n kỹ năng', 'khop'],
        ['Cây cha – con: không chặn vòng, dựng cây lặp vô hạn', 'chua-co', 'S7'],
        ['Kỹ năng liên quan: API chỉ ghi một chiều', 'mot-phan', 'M11'],
        ['Duyệt kỹ năng ghi người duyệt', 'khop', 'S6'],
        ['Level được nhóm khác tham chiếu', 'khop'],
      ],
    },
  ],
};
