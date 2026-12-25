// Tác dụng: Kịch bản video H3.13 (trạng thái một đề xuất sửa CV theo JD). Đối chiếu code 23/12/2026.
const F = 'backend/src/services/fit/';
const T = 'backend/client/src/features/TailoredCv/';

export default {
  ma: 'H3.13',
  ten: 'Đề xuất sửa CV theo JD',
  loai: 'Biểu đồ trạng thái',
  svg: 'trang-thai/out/H3-13-trang-thai-de-xuat-sua-cv.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.13 mô tả vòng đời của một câu đề xuất sửa CV theo JD, trên màn hình đối chiếu CV và JD. Câu đề xuất không có cột trạng thái riêng. Câu đang chờ duyệt nằm trong danh sách chờ của bản nháp CV; khi đã giữ hoặc bỏ thì câu ra khỏi danh sách đó.',
    },
    {
      phan: 'Nguồn gốc câu',
      noi: 'Hình ghi: AI đề xuất câu. Code không làm vậy. Mỗi yêu cầu JD còn thiếu trong CV, trừ loại phải đi học thêm, sinh ra một câu mẫu điền chỗ trống, không tốn token. Câu do AI viết chỉ thay câu mẫu khi người dùng đã bấm gợi ý sửa. Loại cần xác nhận thì không có câu nào, người dùng phải trả lời có hay không trước.',
      nut: ['guard'], duong: ['*>guard'], chay: '*>guard',
      ket: 'sai', loi: 'S4',
      code: { file: F + 'TailoredCvService.ts', tu: 247, den: 263 },
    },
    {
      phan: 'Kiểm tra chống bịa',
      noi: 'Khi người dùng bấm gợi ý sửa, từng câu AI viết được kiểm tra chống bịa đặt: không thêm con số, không thêm kỹ năng ứng viên không có, không tráo công nghệ. Câu không đạt bị loại. Nếu không còn câu nào đạt, hệ thống trả câu mẫu. Phần này khớp với hai nhánh của nút lựa chọn.',
      nut: ['guard'], duong: ['guard>PENDING', 'guard>PENDING#2'],
      ket: 'khop',
      code: { file: F + 'CvTailoringService.ts', tu: 163, den: 179 },
    },
    {
      phan: 'Ký pháp thừa',
      noi: 'Tuy nhiên hai nhánh của nút lựa chọn cùng đi vào chờ duyệt, nên nút lựa chọn không thay đổi trạng thái nào; nó chỉ quyết định nội dung câu. Theo ký pháp UML, việc này nên viết thành hành động trên một mũi tên duy nhất, hoặc chuyển sang biểu đồ hoạt động của luồng gợi ý.',
      nut: ['guard', 'PENDING'], duong: ['guard>PENDING', 'guard>PENDING#2'], chay: 'guard>PENDING',
      ket: 'mot-phan', loi: 'S4',
    },
    {
      phan: 'Vào chờ duyệt',
      noi: 'Thời điểm thật sự vào trạng thái chờ duyệt là khi người dùng bấm áp dụng: câu được chèn vào CV, và được ghi vào danh sách chờ. Nếu là câu viết lại, câu gốc bị thay chỗ cũng được ghi lại để trả về khi bỏ. Hình nên ghi sự kiện này là ứng viên áp dụng câu gợi ý.',
      nut: ['PENDING'], duong: ['guard>PENDING'],
      ket: 'mot-phan', loi: 'S4',
      code: { file: T + 'useTailoredCv.ts', tu: 140, den: 150 },
    },
    {
      phan: 'Sửa nội dung',
      noi: 'Trong trạng thái chờ duyệt, người dùng sửa được nội dung câu ngay trong CV. Câu vẫn chờ duyệt, chỉ cập nhật chữ để còn nhận ra. Khớp với chuyển nội bộ trên hình.',
      nut: ['PENDING'],
      ket: 'khop',
      code: { file: T + 'useTailoredCv.ts', tu: 152, den: 156 },
    },
    {
      phan: 'Giữ',
      noi: 'Ứng viên bấm giữ: câu ra khỏi danh sách chờ và trở thành gạch đầu dòng bình thường. Hình thiếu một điều kiện canh gác: nút giữ bị khoá khi câu còn chỗ trống chưa điền, ví dụ con số trong ngoặc vuông.',
      nut: ['PENDING', 'KEPT'], duong: ['PENDING>KEPT'], chay: 'PENDING>KEPT',
      ket: 'mot-phan', loi: 'S4',
      code: { file: T + 'CvEditor.tsx', tu: 121, den: 125 },
    },
    {
      phan: 'Tính vào điểm',
      noi: 'Hành động khi vào trạng thái đã giữ là tính vào điểm ước tính. Code làm đúng: điểm ước tính và câu hỏi phỏng vấn chỉ dùng phần CV đã xác nhận. Câu còn chờ duyệt bị bỏ ra, câu gốc mà nó thay chỗ được trả lại, như thể người dùng bấm bỏ hết.',
      nut: ['KEPT'], duong: ['KEPT>$'], chay: 'KEPT>$',
      ket: 'khop',
      code: { file: F + 'TailoredCvService.ts', tu: 291, den: 305 },
    },
    {
      phan: 'Bỏ',
      noi: 'Ứng viên bấm bỏ: câu bị xoá khỏi CV; nếu là câu viết lại thì câu gốc được trả về đúng chỗ cũ. Khớp với hành động trả lại câu gốc trên hình.',
      nut: ['PENDING', 'Đã bỏ'], duong: ['PENDING>DROPPED'], chay: 'PENDING>DROPPED',
      ket: 'khop',
      code: { file: T + 'CvEditor.tsx', tu: 84, den: 94 },
    },
    {
      phan: 'Xoá tay',
      noi: 'Một đường nữa hình chưa có: người dùng tự xoá dòng đó trong CV thay vì bấm bỏ. Khi lưu, máy chủ chỉ giữ những câu chờ duyệt còn nằm trong CV, nên câu đã xoá tay rơi khỏi danh sách, tương đương đã bỏ nhưng không trả câu gốc.',
      nut: ['PENDING', 'Đã bỏ'], duong: ['PENDING>DROPPED', 'DROPPED>$'], chay: 'DROPPED>$',
      ket: 'mot-phan', loi: 'S4',
      code: { file: F + 'TailoredCvService.ts', tu: 372, den: 381 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.13. Ba trạng thái chờ duyệt, đã giữ, đã bỏ và việc chỉ tính điểm sau khi giữ đều khớp với code. Chỗ sai nằm ở đầu hình: câu đề xuất mặc định là câu mẫu từ lỗ hổng độ phù hợp, AI chỉ viết khi người dùng yêu cầu, và trạng thái chờ duyệt bắt đầu khi người dùng áp dụng câu. Nên bỏ nút lựa chọn thừa và thêm điều kiện đã điền hết chỗ trống cho nút giữ.',
      bang: [
        ['"AI đề xuất câu" (thực tế: câu mẫu 0 token)', 'sai', 'S4'],
        ['Kiểm tra chống bịa, không đạt → câu mẫu', 'khop'],
        ['Nút lựa chọn hai nhánh cùng đích', 'mot-phan', 'S4'],
        ['Vào chờ duyệt khi bấm Áp dụng', 'mot-phan', 'S4'],
        ['Sửa nội dung (chuyển nội bộ)', 'khop'],
        ['Giữ, thiếu [đã điền chỗ trống]', 'mot-phan', 'S4'],
        ['Đã giữ → tính vào điểm', 'khop'],
        ['Bỏ → trả lại câu gốc', 'khop'],
        ['Xoá tay khỏi CV chưa có trên hình', 'mot-phan', 'S4'],
      ],
    },
  ],
};
