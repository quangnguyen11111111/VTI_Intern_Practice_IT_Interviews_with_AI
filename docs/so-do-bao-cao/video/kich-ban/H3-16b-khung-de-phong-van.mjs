// Tác dụng: Kịch bản video H3.16b (trạng thái khung đề phỏng vấn, tách từ H3.16 cũ theo lỗi S2).
//   Đối chiếu code 23/12/2026. Hình vẽ theo nghiệp vụ; chênh lệch với code ghi là GAP-08.
const BP = 'backend/src/services/question/InterviewBlueprintService.ts';

export default {
  ma: 'H3.16b',
  ten: 'Khung đề phỏng vấn',
  loai: 'Biểu đồ trạng thái',
  svg: 'trang-thai/out/H3-16b-trang-thai-khung-de-phong-van.svg',
  buoc: [
    {
      phan: 'Mở đầu',
      noi: 'Biểu đồ H3.16b là vòng đời của khung đề phỏng vấn, tức danh sách giai đoạn của một buổi cho một cặp vị trí và cấp độ. Khác chính sách chấm, mỗi cặp vị trí và cấp độ có tối đa một khung đang áp dụng, và có thể không có khung nào. Hình vẽ theo nghiệp vụ đúng; code hiện chưa chặn trạng thái nào, các chênh lệch gom vào GAP-08.',
    },
    {
      phan: 'Không có khung',
      noi: 'Vì sao khung đề được lưu trữ tay, còn chính sách chấm thì không? Khi lập buổi, bộ chọn câu tìm khung đang áp dụng của cặp vị trí và cấp độ; không có thì dùng cấu trúc buổi mặc định và ghi một cảnh báo cho quản trị viên. Buổi phỏng vấn vẫn chạy bình thường, nên cho phép một cặp không có khung là hợp lý. Khớp với code.',
      nut: ['PUBLISHED', 'ARCHIVED'], duong: ['PUBLISHED>ARCHIVED'],
      ket: 'khop',
      code: { file: 'backend/src/services/selection/QuestionSelectionService.ts', tu: 111, den: 121 },
    },
    {
      phan: 'Tạo khung đề',
      noi: 'Tạo khung đề: theo hình, khung mới luôn là bản nháp. Code đặt bản nháp làm mặc định, nhưng dữ liệu gửi lên được phép kèm trạng thái, nên có thể tạo thẳng một khung đang áp dụng mà không qua bản nháp. Ghi vào GAP-08.',
      nut: ['DRAFT'], duong: ['*>DRAFT'], chay: '*>DRAFT',
      ket: 'mot-phan', loi: 'GAP-08',
      code: { file: BP, tu: 43, den: 55 },
    },
    {
      phan: 'Sửa giai đoạn',
      noi: 'Chuyển nội bộ trong bản nháp: sửa các giai đoạn. Theo hình, chỉ bản nháp được sửa; muốn đổi khung đang áp dụng thì tạo bản nháp mới rồi phát hành thay. Code không kiểm trạng thái: khung đang áp dụng sửa được trực tiếp, buổi sau dùng ngay nội dung mới, và thao tác sửa còn đổi được cả trạng thái. Ghi vào GAP-08.',
      nut: ['DRAFT', 'PUBLISHED'],
      ket: 'chua-co', loi: 'GAP-08',
      code: { file: BP, tu: 57, den: 67 },
    },
    {
      phan: 'Phát hành',
      noi: 'Phát hành: khung thành đang áp dụng, và khung đang áp dụng cùng vị trí và cấp độ chuyển sang lưu trữ. Code chỉ đổi trạng thái của khung được phát hành, không lưu trữ khung cũ. Vì vậy một cặp có thể có nhiều khung cùng áp dụng; bộ chọn câu lấy khung được sửa gần nhất. Ghi vào GAP-08.',
      nut: ['DRAFT', 'PUBLISHED'], duong: ['DRAFT>PUBLISHED'], chay: 'DRAFT>PUBLISHED',
      ket: 'chua-co', loi: 'GAP-08',
      code: { file: BP, tu: 69, den: 79 },
    },
    {
      phan: 'Nhiều khung cùng áp dụng',
      noi: 'Đây là đoạn bộ chọn câu tìm khung: lọc theo vị trí, cấp độ, trạng thái đang áp dụng, rồi sắp theo thời điểm sửa gần nhất. Cách này che được hậu quả, nhưng quản trị viên không biết khung nào thực sự đang được dùng.',
      nut: ['PUBLISHED'],
      ket: 'chua-co', loi: 'GAP-08',
      code: { file: 'backend/src/repositories/interview-blueprint.repository.ts', tu: 16, den: 20 },
    },
    {
      phan: 'Lưu trữ, huỷ bản nháp',
      noi: 'Lưu trữ tay khung đang áp dụng và huỷ bản nháp: code có thao tác lưu trữ, dùng được cho cả hai trường hợp, khớp với hai mũi tên này. Nhưng thao tác lưu trữ và phát hành đều không kiểm trạng thái nguồn, nên khung đã lưu trữ vẫn phát hành lại được; hình coi lưu trữ là trạng thái cuối. Ghi vào GAP-08.',
      nut: ['DRAFT', 'PUBLISHED', 'ARCHIVED'], duong: ['DRAFT>ARCHIVED', 'PUBLISHED>ARCHIVED', 'ARCHIVED>$'], chay: 'DRAFT>ARCHIVED',
      ket: 'mot-phan', loi: 'GAP-08',
      code: { file: BP, tu: 81, den: 91 },
    },
    {
      phan: 'Kết luận',
      noi: 'Tổng kết H3.16b. Ý tưởng mỗi cặp vị trí và cấp độ một khung, và quay về cấu trúc mặc định khi không có khung, đều có trong code. Nhưng code khung đề chưa chặn trạng thái nào: tạo thẳng khung đang áp dụng, sửa khung đang áp dụng, phát hành không lưu trữ khung cũ, phát hành lại khung đã lưu trữ. Tất cả gom vào GAP-08, chờ chủ dự án quyết định sửa code hay ghi hạn chế.',
      bang: [
        ['Không có khung → dùng cấu trúc mặc định', 'khop'],
        ['Tạo khung luôn là bản nháp', 'mot-phan', 'GAP-08'],
        ['Chỉ sửa bản nháp', 'chua-co', 'GAP-08'],
        ['Phát hành → lưu trữ khung cũ cùng vị trí, cấp độ', 'chua-co', 'GAP-08'],
        ['Tối đa một khung đang áp dụng mỗi cặp', 'chua-co', 'GAP-08'],
        ['Huỷ bản nháp, lưu trữ tay', 'khop'],
        ['Khung đã lưu trữ không phát hành lại', 'mot-phan', 'GAP-08'],
      ],
    },
  ],
};
