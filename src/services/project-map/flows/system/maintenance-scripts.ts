// Tác dụng: Luồng "Script bảo trì & đo lường" trên sơ đồ: các lệnh npm chạy tay (seed, báo cáo token, hiệu chỉnh Fit,
//   thực nghiệm chọn câu hỏi, sửa câu seed, gỡ lỗi AI) và phần dọn dữ liệu cũ chưa gắn vào runtime.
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
      does: 'Đo độ chính xác điểm Fit: chấm 30 cặp CV – JD mẫu trên DB tạm (AI thật, LEXICAL, hoặc bản bóc tách đóng băng) rồi so với nhãn, xuất báo cáo và phiếu chấm.',
      how: [
        '`-- --set`: dựng MongoDB tạm, seed kỹ năng + Fit policy, bóc tách JD / CV như khi người dùng dán chữ, gọi `FitAssessmentService.assess`; lưu kết quả sau mỗi JD. `--model` / `--temperature` (FITJ-1) thử cấu hình bóc tách khác `.env`.',
        '`--save-frozen` (FITJ-2) lưu hồ sơ vừa bóc tách; `-- --frozen` nạp lại để chấm trên cùng đầu vào, 0 token bóc tách.',
        'FITJ-3: `--frozen --no-judge` (chỉ công thức) hoặc `--judge-model` / `--judge-temperature` (thử người phán), mỗi cấu hình một file; báo cáo có bảng "So sánh cách chấm trên bản đóng băng".',
        'FITJ-5: `--frozen ... --save-inputs` lưu đầu vào `FitEngine` của từng cặp (kèm phán quyết) vào `docs/metrics/fit-calibration-engine-inputs.json` cho script học trọng số.',
        '`-- --report` dựng lại `docs/metrics/fit-calibration.md`; `-- --export-sheet` xuất phiếu chấm mù tổng điểm, `-- --export-requirement-sheet` phiếu chấm từng yêu cầu.'
      ],
      note: 'Nhãn `draftScore` trong bộ dữ liệu do Claude soạn, chưa phải nhãn người; nhãn người đọc từ `fit-calibration-human-ratings.csv` (tổng điểm) và `fit-calibration-requirement-ratings.csv` (từng yêu cầu).',
      children: [
        script('Bộ 30 cặp JD – CV mẫu', 'scripts/fit-calibration-set.ts', {
          symbols: ['CALIBRATION_JDS', 'CALIBRATION_PAIRS'],
          does: '6 JD (Frontend / Backend / Tester × Junior / Senior): 18 cặp từ rất hợp đến lệch hẳn + 12 ca khó (đổi stack, thiếu thâm niên, nhồi từ khoá), kèm nhãn nháp.'
        }),
        script('Đóng băng bản bóc tách', 'scripts/fit-calibration-frozen.ts', {
          symbols: ['freezeProfile', 'thawProfile'],
          does: 'Lưu hồ sơ JD / CV đã bóc tách ra file (id kỹ năng đổi thành mã) và nạp lại vào DB tạm, để so các cách chấm trên cùng đầu vào.'
        }),
        service('Tính sai số engine vs người chấm', 'services/fit/FitCalibration.ts', {
          symbols: ['calibrationReport', 'spearman', 'parseHumanRatings', 'withinJdOrderAgreement', 'requirementAgreement'],
          does: 'Sai số điểm máy so với điểm người, tương quan Spearman, tỉ lệ trùng band, xếp đúng thứ tự hai CV cùng JD, độ đồng ý theo từng yêu cầu.',
          note: 'Dùng để kiểm chứng trước khi đổi trọng số trong Fit policy hoặc đổi logic `FitEngine`.'
        })
      ]
    }),
    script('npm run metrics:fit-learn-weights', 'scripts/fit-learn-weights.ts', {
      does: 'Học trọng số Fit policy từ nhãn của bộ 30 cặp, 0 token, không cần DB: so 6 cách chấm, kiểm chéo bỏ-một-JD, xuất báo cáo và bản đề xuất.',
      how: [
        'Đọc `fit-calibration-engine-inputs.json` (cần chạy `metrics:fit-calibration -- --frozen --save-inputs` trước) và nhãn người / nhãn nháp.',
        'Mỗi cách: dò từng tham số trên lưới có ràng buộc (MUST > NICE, khớp đúng ≥ cha/con ≥ liên quan…), mục tiêu MAE + phạt đi xa policy hiện tại, nhiều điểm xuất phát với hạt giống cố định.',
        'Ghi `docs/metrics/fit-weights.md` và `docs/metrics/fit-policy-proposal.json` (bản vá dùng cho PATCH /admin/fit-policy/:id). Chỉ đề xuất khi tốt hơn policy hiện tại ≥ 1 điểm MAE kiểm chéo.'
      ],
      note: 'Không ghi DB, không publish. Dữ liệu hiện là nhân tạo và 12 ca khó chỉ có nhãn nháp do Claude soạn, nên đề xuất chỉ để chạy thử quy trình.',
      children: [
        service('Lõi học trọng số', 'services/fit/fit-weight-learning.ts', {
          symbols: ['learnPolicy', 'crossValidateByJd', 'policyFromTheta', 'feasible', 'metricsOf'],
          does: 'Hàm thuần: đổi tham số ↔ policy, kiểm ràng buộc, chấm lại bằng `FitEngine.compute` thật, dò lưới từng tham số và kiểm chéo bỏ-một-JD.'
        })
      ]
    }),
    script('npm run metrics:selection-experiment', 'scripts/selection-experiment.ts', {
      does: 'Thực nghiệm P6-B: so 3 cách chọn câu hỏi RANDOM / FIXED / ADAPTIVE trên ứng viên mô phỏng, xuất báo cáo 5 chỉ số. 0 token, không cần DB.',
      how: [
        'Mỗi vị trí (FE / BE / QA) dùng 15 câu biên soạn C2; 50 ứng viên mô phỏng × 3 buổi × 20 lần lặp, cả 3 chiến lược trên cùng ứng viên, cùng seed.',
        'ADAPTIVE gọi đúng hàm chọn câu của phỏng vấn hội thoại (`fillOneSlot`, `AdaptivePlanner.replan`), không viết lại thuật toán.',
        'Ghi `docs/metrics/selection-strategy-experiment.md` (+ `.json`): trung bình ± độ lệch chuẩn, chênh lệch cặp có khoảng tin cậy 95%, phân tích độ nhạy trọng số phạt câu gần đây.'
      ],
      note: 'Ứng viên là mô phỏng (hàm sinh điểm kiểu IRT), chỉ so thuật toán chọn câu khi biết năng lực thật.',
      children: [
        script('Ứng viên mô phỏng + hàm sinh điểm', 'scripts/selection-experiment/simulated-candidates.ts', {
          symbols: ['generateCandidates', 'simulateScore', 'expectedScore'],
          does: 'Sinh ứng viên có năng lực θ theo từng kỹ năng, và điểm câu trả lời = 10·σ(8·(θ − độ khó)) + nhiễu; mọi số ngẫu nhiên lấy từ seed.'
        }),
        script('Ba chiến lược chọn câu', 'scripts/selection-experiment/strategies.ts', {
          symbols: ['runSession', 'fixedSet'],
          does: 'RANDOM xáo trộn kho; FIXED một bộ cố định theo ô độ khó; ADAPTIVE dùng engine chọn câu thật với điểm yếu, phạt câu gần đây, ngữ cảnh JD/CV.'
        }),
        script('Năm chỉ số', 'scripts/selection-experiment/metrics.ts', {
          symbols: ['candidateMetrics', 'estimateTheta'],
          does: 'Độ phủ kỹ năng, tỉ lệ lặp câu, lệch độ khó so với năng lực, phát hiện lỗ hổng, sai số ước lượng năng lực của một ứng viên.'
        }),
        script('Chạy và dựng báo cáo', 'scripts/selection-experiment/harness.ts', {
          symbols: ['runExperiment', 'buildExperimentReport', 'pairedDiff'],
          does: 'Chạy mọi chiến lược trên cùng ứng viên, gộp theo lần lặp, tính chênh lệch cặp và khoảng tin cậy, viết báo cáo markdown.'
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
