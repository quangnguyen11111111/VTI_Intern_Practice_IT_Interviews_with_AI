// Tác dụng: Luồng "Script bảo trì & đo lường" trên sơ đồ: các lệnh npm chạy tay (seed, báo cáo token, hiệu chỉnh Fit,
//   sửa câu seed, gỡ lỗi AI) và phần dọn dữ liệu cũ chưa gắn vào runtime.
import { FeatureFlowSpec } from '../../flow-spec';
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
      does: 'Đọc bảng `ProviderUsageAttempt` và in báo cáo token AI đã dùng theo từng loại thao tác (để ước tính chi phí).',
      children: [
        script('Định dạng bảng báo cáo', 'scripts/token-baseline-format.ts', {
          symbols: ['formatTokenBaselineTable'],
          does: 'Hàm thuần biến số liệu đã gom thành bảng chữ dễ đọc trên terminal.'
        })
      ]
    }),
    script('npm run metrics:fit-calibration', 'scripts/fit-calibration.ts', {
      does: 'Chấm Fit cho các cặp CV – JD đã được người gán điểm sẵn, rồi so điểm máy với điểm người để biết bộ chấm lệch bao nhiêu.',
      children: [
        service('Tính sai số engine vs người chấm', 'services/fit/FitCalibration.ts', {
          symbols: ['calibrationReport', 'spearman'],
          does: 'Tính sai số giữa điểm máy và điểm người, và hệ số tương quan thứ hạng Spearman (máy có xếp hạng các cặp giống người không).',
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
