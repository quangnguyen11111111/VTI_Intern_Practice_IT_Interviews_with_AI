// Tác dụng: Luồng "Script bảo trì & đo lường" trên sơ đồ: các lệnh npm chạy tay (seed, báo cáo token, hiệu chỉnh Fit,
//   sửa câu seed, gỡ lỗi AI) và phần dọn dữ liệu cũ chưa gắn vào runtime.
import { FeatureFlowSpec } from '../../flow-types';
import { script, service } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'maintenance-scripts',
  title: 'Script bảo trì & đo lường',
  group: 'SYSTEM',
  summary:
    'Các lệnh chạy tay trong thư mục `backend/` (không chạy trong lúc app phục vụ người dùng): tạo dữ liệu mẫu, đo token AI, đo độ chính xác của điểm Fit, sửa dữ liệu seed, gỡ lỗi lần gọi AI thất bại. Kèm phần dọn dữ liệu cũ đã viết nhưng chưa bật.',
  children: [
    script('npm run db:seed (XOÁ SẠCH rồi seed)', 'seeds/index.ts', {
      does: 'XOÁ toàn bộ dữ liệu rồi tạo lại dữ liệu mẫu: tài khoản, vị trí / cấp độ / công nghệ, ~229 kỹ năng, ngân hàng câu hỏi, blueprint, Fit policy, prompt.',
      how: [
        'Mỗi collection có một file `*.seed.ts` riêng; `seeds/index.ts` gọi lần lượt theo thứ tự phụ thuộc.',
        'Thêm collection cần dữ liệu mẫu: viết file seed mới và gọi trong `index.ts`.'
      ],
      note: 'TUYỆT ĐỐI không chạy trên production hay DB có dữ liệu thật: mọi dữ liệu sẽ mất.'
    }),
    script('npm run metrics:token-baseline', 'scripts/token-baseline-report.ts', {
      does: 'Đọc bảng `ProviderUsageAttempt` và tổng token của các phiên đã xong, in báo cáo token AI (để ước tính chi phí).',
      children: [
        script('Định dạng bảng báo cáo', 'scripts/token-baseline-format.ts', {
          symbols: ['formatTokenBaselineTable'],
          does: 'Hàm thuần biến số liệu đã gom thành bảng chữ, với hai số trung bình riêng: token mỗi lần gọi AI và token cả phiên.',
          note: 'F-17: trước đây một số trung bình trộn cả hai loại nên vô nghĩa.'
        })
      ]
    }),
    script('npm run metrics:fit-calibration', 'scripts/fit-calibration.ts', {
      does: 'Đo độ chính xác điểm Fit: chấm 18 cặp CV – JD mẫu trên DB tạm (AI thật hoặc LEXICAL) rồi so với nhãn, xuất báo cáo và phiếu chấm mù.',
      how: [
        '`-- --set`: dựng MongoDB tạm, seed kỹ năng + Fit policy, bóc tách JD / CV như khi người dùng dán chữ, gọi `FitAssessmentService.assess`; lưu kết quả sau mỗi JD.',
        '`-- --report` dựng lại `docs/metrics/fit-calibration.md`; `-- --export-sheet` xuất phiếu chấm mù cho người tuyển dụng.'
      ],
      note: 'Nhãn `draftScore` trong bộ dữ liệu do Claude soạn, chưa phải nhãn người; nhãn người đọc từ `fit-calibration-human-ratings.csv`.',
      children: [
        script('Bộ 18 cặp JD – CV mẫu', 'scripts/fit-calibration-set.ts', {
          symbols: ['CALIBRATION_JDS', 'CALIBRATION_PAIRS'],
          does: '6 JD (Frontend / Backend / Tester × Junior / Senior), mỗi JD 3 CV từ rất hợp đến lệch hẳn, kèm nhãn nháp và lý do.'
        }),
        service('Tính sai số engine vs người chấm', 'services/fit/FitCalibration.ts', {
          symbols: ['calibrationReport', 'spearman', 'parseHumanRatings', 'withinJdOrderAgreement'],
          does: 'Tính sai số giữa điểm máy và điểm người, tương quan thứ hạng Spearman, tỉ lệ trùng band, và tỉ lệ xếp đúng thứ tự hai CV cùng một JD.',
          note: 'Dùng để kiểm chứng trước khi đổi trọng số trong Fit policy hoặc đổi logic `FitEngine`.'
        })
      ]
    }),
    script('npm run db:fix-question-wording', 'scripts/fix-question-bank-wording.ts', {
      does: 'Sửa các câu hỏi seed bị lặp tên công nghệ trong nội dung, sửa tại chỗ, không xoá dữ liệu.'
    }),
    script('Gỡ lỗi lần gọi AI thất bại', 'scripts/check-failed-ai-attempts.ts', {
      does: 'In ra các lần gọi AI và thao tác nền bị FAILED gần nhất (mã lỗi, thời điểm) để tìm nguyên nhân khi phiên bị kẹt / thất bại.',
      note: 'Không có lệnh npm riêng; chạy bằng `npx tsx src/scripts/check-failed-ai-attempts.ts`.'
    }),
    service('Dọn dữ liệu cũ (RETENTION_MUTATION_ENABLED)', 'services/retention/DataRetentionService.ts', {
      symbols: ['runRetentionBatch'],
      does: 'Xoá / ẩn danh dữ liệu quá hạn lưu trữ theo chính sách, chạy từng lô nhỏ. Mặc định chỉ "chạy thử" vì `RETENTION_MUTATION_ENABLED=false`.',
      note: 'Từ M3 (25/11/2026) job `RETENTION_DRY_RUN` gọi mỗi 24 giờ ở chế độ dry-run (chỉ đếm, không xoá). Xoá thật chưa bật, cần duyệt theo `docs/data-retention.md`.',
      children: [
        service('Chính sách lưu trữ', 'services/retention/retention-policy.ts', {
          symbols: ['TERMINAL_STATUSES'],
          does: 'Hằng số chính sách: trạng thái nào được coi là "đã kết thúc" (mới được dọn), thời hạn giữ từng loại dữ liệu.'
        })
      ]
    })
  ]
};
