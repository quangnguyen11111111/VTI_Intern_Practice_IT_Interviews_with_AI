# `src/scripts/selection-experiment/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Thực nghiệm P6-B so sánh 3 chiến lược chọn câu hỏi (RANDOM / FIXED / ADAPTIVE) trên ứng viên mô phỏng. 0 token, không cần DB. Điểm vào: [`../selection-experiment.ts`](../selection-experiment.ts) (`npm run metrics:selection-experiment`), báo cáo ở `docs/metrics/selection-strategy-experiment.md`.

## Các file

| File | Tác dụng |
|---|---|
| [`harness.ts`](harness.ts) | Chạy cả 3 chiến lược trên CÙNG ứng viên mô phỏng, cùng kho câu, cùng seed, lặp nhiều lần; gộp 5 chỉ số (trung bình ± độ lệch chuẩn, chênh lệch cặp có khoảng tin cậy 95%), chạy thêm phân tích độ nhạy trọng số `recencyPenalty` và dựng báo cáo. |
| [`metrics.ts`](metrics.ts) | 5 chỉ số tính trên các buổi của MỘT ứng viên mô phỏng: độ phủ kỹ năng, tỉ lệ lặp câu, độ khớp độ khó, phát hiện lỗ hổng, sai số ước lượng năng lực. |
| [`simulated-candidates.ts`](simulated-candidates.ts) | Ứng viên mô phỏng (vector năng lực θ[kỹ năng] ∈ [0,1], CV tự khai) và hàm sinh điểm score(q) = 10 · σ(k · (θ[q] − b(độ khó))) + nhiễu Gauss. Mọi số ngẫu nhiên lấy từ seed nên chạy lại ra y hệt. |
| [`strategies.ts`](strategies.ts) | Ba chiến lược chọn câu cho một buổi `QUESTION_COUNT` câu. ADAPTIVE gọi đúng hàm chọn câu của phỏng vấn hội thoại (`fillOneSlot`, `AdaptivePlanner.replan`), không viết lại thuật toán. |
