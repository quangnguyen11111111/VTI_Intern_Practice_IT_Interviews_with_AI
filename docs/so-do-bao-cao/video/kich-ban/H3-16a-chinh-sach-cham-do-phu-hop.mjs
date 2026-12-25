// Tác dụng: Kịch bản video H3.16a (trạng thái chính sách chấm độ phù hợp, tách từ H3.16 cũ theo lỗi S2).
//   Đối chiếu code 23/12/2026. Hình vẽ theo nghiệp vụ; chênh lệch với code ghi là GAP-09.
const FP = 'backend/src/controllers/admin-fit-policy.controller.ts';
const FA = 'backend/src/services/fit/FitAssessmentService.ts';

export default {
  ma: 'H3.16a',
  ten: 'Chính sách chấm độ phù hợp',
  loai: 'Biểu đồ trạng thái',
  svg: 'trang-thai/out/H3-16a-trang-thai-chinh-sach-cham-do-phu-hop.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.16a là vòng đời của chính sách chấm độ phù hợp, tức bộ trọng số dùng cho mọi lần đối chiếu CV với JD. Trước đây chính sách và khung đề phỏng vấn vẽ chung một hình; lỗi S2 chỉ ra hai đối tượng có quy tắc khác nhau, nên nay tách riêng. Hình vẽ theo nghiệp vụ đúng; chỗ nào code chưa làm được ghi là chênh lệch GAP-09.',
    },
    {
      phan: 'Quy tắc trung tâm',
      noi: 'Quy tắc quan trọng nhất: toàn hệ thống luôn có đúng một phiên bản đang áp dụng. Lý do nằm ở code chấm độ phù hợp: không tìm thấy chính sách đang áp dụng thì báo lỗi và không chấm được. Vì vậy hình không có mũi tên lưu trữ tay; phiên bản đang áp dụng chỉ rời trạng thái khi có phiên bản khác thay thế. Code không có thao tác lưu trữ tay, khớp với hình.',
      nut: ['PUBLISHED'],
      ket: 'khop',
      code: { file: FA, tu: 139, den: 148 },
    },
    {
      phan: 'Tạo phiên bản',
      noi: 'Tạo phiên bản: hình ghi sao chép phiên bản đang áp dụng và tăng số phiên bản lên một. Code tăng số phiên bản đúng, nhưng sao chép từ phiên bản có số lớn nhất. Nếu trước đó còn một bản nháp chưa phát hành, bản nháp mới sẽ chép từ bản nháp đó chứ không phải từ chính sách đang áp dụng. Ghi vào GAP-09.',
      nut: ['DRAFT'], duong: ['*>DRAFT'], chay: '*>DRAFT',
      ket: 'mot-phan', loi: 'GAP-09',
      code: { file: FP, tu: 24, den: 46 },
    },
    {
      phan: 'Sửa trọng số',
      noi: 'Chuyển nội bộ trong bản nháp: sửa trọng số khi dữ liệu hợp lệ. Code chỉ cho sửa bản nháp, sửa phiên bản khác bị từ chối với mã lỗi riêng; điều kiện hợp lệ, ví dụ ba trọng số nhóm cộng lại bằng một, được kiểm ngay khi nhận yêu cầu. Khớp với hình.',
      nut: ['DRAFT'],
      ket: 'khop',
      code: { file: FP, tu: 49, den: 57 },
    },
    {
      phan: 'Phát hành',
      noi: 'Phát hành: bản nháp thành đang áp dụng, đồng thời phiên bản đang áp dụng chuyển sang lưu trữ. Code làm đúng hai việc này. Tuy nhiên hai lệnh ghi chưa nằm trong một giao dịch: nếu lệnh thứ hai lỗi, hệ thống sẽ không còn chính sách nào đang áp dụng, vi phạm quy tắc trung tâm. Ghi vào GAP-09.',
      nut: ['DRAFT', 'PUBLISHED', 'ARCHIVED'], duong: ['DRAFT>PUBLISHED', 'PUBLISHED>ARCHIVED'], chay: 'DRAFT>PUBLISHED',
      ket: 'mot-phan', loi: 'GAP-09',
      code: { file: FP, tu: 60, den: 81 },
    },
    {
      phan: 'Lưu trữ',
      noi: 'Lưu trữ là trạng thái chỉ đọc. Mỗi kết quả đối chiếu CV với JD ghi lại số phiên bản chính sách đã dùng, nên phiên bản cũ phải được giữ để giải thích các điểm đã chấm. Phần này khớp. Riêng thao tác phát hành chỉ bỏ qua bản đang áp dụng, không chặn bản đã lưu trữ, nên một phiên bản cũ vẫn phát hành lại được; hình thì không cho phép. Ghi vào GAP-09.',
      nut: ['ARCHIVED'], duong: ['ARCHIVED>$'], chay: 'ARCHIVED>$',
      ket: 'mot-phan', loi: 'GAP-09',
      code: { file: FP, tu: 60, den: 67 },
    },
    {
      phan: 'Huỷ bản nháp',
      noi: 'Huỷ bản nháp: bản nháp chưa từng được dùng để chấm nên xoá hẳn, không đưa vào lưu trữ. Code chưa có thao tác này: danh sách đường dẫn API chỉ có xem, tạo, sửa và phát hành. Ghi vào GAP-09.',
      nut: ['DRAFT'], duong: ['DRAFT>$'], chay: 'DRAFT>$',
      ket: 'chua-co', loi: 'GAP-09',
      code: { file: 'backend/src/routes/admin-fit-policy.route.ts', tu: 21, den: 25 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.16a. Quy tắc đúng một phiên bản đang áp dụng, chỉ sửa bản nháp, và giữ bản lưu trữ để giải thích kết quả đều khớp với code. Bốn chênh lệch gom vào GAP-09: chưa có huỷ bản nháp, phát hành chưa nằm trong một giao dịch, bản lưu trữ phát hành lại được, và bản nháp mới chép từ phiên bản số lớn nhất thay vì bản đang áp dụng.',
      bang: [
        ['Luôn đúng một phiên bản đang áp dụng, không lưu trữ tay', 'khop'],
        ['Tạo bản nháp: số phiên bản + 1', 'khop'],
        ['Tạo bản nháp: sao chép bản đang áp dụng', 'mot-phan', 'GAP-09'],
        ['Chỉ sửa bản nháp, kiểm dữ liệu hợp lệ', 'khop'],
        ['Phát hành → lưu trữ bản cũ', 'khop'],
        ['Phát hành trong một giao dịch', 'mot-phan', 'GAP-09'],
        ['Lưu trữ giữ để giải thích kết quả', 'khop'],
        ['Bản lưu trữ không phát hành lại', 'mot-phan', 'GAP-09'],
        ['Huỷ bản nháp', 'chua-co', 'GAP-09'],
      ],
    },
  ],
};
