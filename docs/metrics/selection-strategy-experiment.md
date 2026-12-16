# Thực nghiệm so sánh chiến lược chọn câu hỏi: Random / Fixed / Adaptive (P6-B)

> File sinh tự động bởi `npm run metrics:selection-experiment` (code: `src/scripts/selection-experiment/`). Không sửa tay. 0 token, không cần DB; chạy lại cùng tham số ra y hệt.

## Thiết kế

- **Kho câu hỏi:** 45 câu biên soạn đã duyệt (C2), chạy riêng từng vị trí: FRONTEND_DEVELOPER 15 câu / 20 kỹ năng; BACKEND_DEVELOPER 15 câu / 19 kỹ năng; QA_ENGINEER 15 câu / 23 kỹ năng.
- **Ứng viên mô phỏng:** 50 ứng viên mỗi vị trí, năng lực θ[kỹ năng] ∈ [0,1] (nền ~ U(0,2; 0,9) + N(0; 0,2) mỗi kỹ năng); lỗ hổng = θ < 0,4; CV tự khai kỹ năng khi θ + N(0; 0,15) ≥ 0,5.
- **Điểm câu trả lời:** `score = kẹp(10 · σ(8 · (θ[câu] − b(độ khó))) + N(0; 1), 0, 10)`, `b(d) = 0,15 + 0,175·(d − 1)`. Nhiễu cố định theo (seed, ứng viên, câu, buổi) nên cùng câu ra cùng điểm dù chiến lược nào hỏi.
- **Một ứng viên** làm **3 buổi liên tiếp**, mỗi buổi `QUESTION_COUNT` = 5 câu (vòng luyện tập).
- **Chiến lược:** RANDOM (xáo trộn kho); FIXED (một bộ cố định theo ô độ khó của blueprint mặc định, buổi nào cũng vậy); ADAPTIVE (**đúng hàm chọn câu của phỏng vấn hội thoại**: `computeScoredCandidates` + `fillOneSlot` + `AdaptivePlanner.replan`, có điểm yếu từ lịch sử, phạt câu đã hỏi gần đây, ngữ cảnh JD/CV).
- **Lặp:** 20 lần (seed 20261216…20261235), cả 3 chiến lược trên cùng ứng viên. Mỗi lần lặp cho một giá trị trung bình trên 150 ứng viên; bảng dưới là trung bình ± độ lệch chuẩn của 20 giá trị đó.

## Kết quả

| Chỉ số | Tốt hơn khi | RANDOM | FIXED | ADAPTIVE | Tốt nhất |
|---|---|---|---|---|---|
| Độ phủ kỹ năng (Skill coverage) | cao | 0.786 ± 0.012 | 0.416 ± 0.000 | 0.799 ± 0.013 | ADAPTIVE |
| Tỉ lệ lặp câu giữa các buổi (Repetition rate) | thấp | 0.442 ± 0.013 | 1.000 ± 0.000 | 0.461 ± 0.013 | RANDOM |
| Lệch độ khó so với năng lực (Difficulty fit) | thấp | 0.252 ± 0.005 | 0.227 ± 0.007 | 0.191 ± 0.004 | ADAPTIVE |
| Phát hiện lỗ hổng (Gap detection) | cao | 0.606 ± 0.026 | 0.300 ± 0.021 | 0.656 ± 0.019 | ADAPTIVE |
| Sai số ước lượng năng lực (Estimation error) | thấp | 0.159 ± 0.003 | 0.186 ± 0.004 | 0.154 ± 0.003 | ADAPTIVE |

### Chênh lệch theo cặp (ADAPTIVE − chiến lược khác, cùng seed), khoảng tin cậy 95%

| Chỉ số | ADAPTIVE − RANDOM | ADAPTIVE − FIXED |
|---|---|---|
| Độ phủ kỹ năng (Skill coverage) | 0.012 [0.006; 0.019] (ADAPTIVE tốt hơn) | 0.382 [0.376; 0.388] (ADAPTIVE tốt hơn) |
| Tỉ lệ lặp câu giữa các buổi (Repetition rate) | 0.019 [0.012; 0.026] (ADAPTIVE kém hơn) | -0.539 [-0.545; -0.533] (ADAPTIVE tốt hơn) |
| Lệch độ khó so với năng lực (Difficulty fit) | -0.062 [-0.064; -0.059] (ADAPTIVE tốt hơn) | -0.036 [-0.039; -0.033] (ADAPTIVE tốt hơn) |
| Phát hiện lỗ hổng (Gap detection) | 0.050 [0.041; 0.060] (ADAPTIVE tốt hơn) | 0.356 [0.345; 0.367] (ADAPTIVE tốt hơn) |
| Sai số ước lượng năng lực (Estimation error) | -0.005 [-0.006; -0.004] (ADAPTIVE tốt hơn) | -0.032 [-0.033; -0.030] (ADAPTIVE tốt hơn) |

### Phân tích độ nhạy: ADAPTIVE với phạt câu đã hỏi gần đây = 1.5 (production: 0.7)

Trong công thức ưu tiên, trọng số "kỹ năng yếu" (1) lớn hơn phạt "câu đã hỏi gần đây" (0.7), nên câu trả lời kém dễ bị hỏi lại **nguyên câu** ở buổi sau. Chạy lại ADAPTIVE trên cùng ứng viên, cùng seed, chỉ đổi trọng số phạt (không đổi production):

| Chỉ số | ADAPTIVE (production) | ADAPTIVE (phạt lặp cao hơn) | Chênh lệch [KTC 95%] |
|---|---|---|---|
| Độ phủ kỹ năng (Skill coverage) | 0.799 | 0.866 | 0.068 [0.065; 0.070] |
| Tỉ lệ lặp câu giữa các buổi (Repetition rate) | 0.461 | 0.318 | -0.143 [-0.147; -0.138] |
| Lệch độ khó so với năng lực (Difficulty fit) | 0.191 | 0.200 | 0.009 [0.008; 0.009] |
| Phát hiện lỗ hổng (Gap detection) | 0.656 | 0.673 | 0.017 [0.012; 0.022] |
| Sai số ước lượng năng lực (Estimation error) | 0.154 | 0.147 | -0.007 [-0.007; -0.006] |

## Cách đọc và giới hạn

- Các chỉ số tính trên **cả vòng luyện** của một ứng viên (độ phủ, lỗ hổng, sai số ước lượng tính sau buổi cuối; lặp câu tính từ buổi 2).
- Khoảng tin cậy không chứa 0 thì coi là khác biệt rõ. Độ lệch chuẩn đo độ dao động giữa các lần lặp (seed khác → ứng viên khác).
- **Ứng viên là mô phỏng**: hàm sinh điểm là giả định (IRT đơn giản), không phải người thật. Thực nghiệm so sánh **thuật toán chọn câu** khi biết đáp án đúng (θ), không đo chất lượng câu hỏi hay trải nghiệm.
- ADAPTIVE ở đây thiếu hai phần của luồng thật: câu nối tiếp và tín hiệu "kỹ năng đã thể hiện" lấy từ văn bản câu trả lời; độ phủ ý chính được thay bằng điểm / 10.
- Kho mỗi vị trí chỉ 15 câu, 3 buổi × 5 câu = vừa hết kho, nên về lý thuyết có thể không lặp câu nào; ADAPTIVE vẫn lặp ~46% vì trọng số điểm yếu thắng phạt lặp (xem phân tích độ nhạy), và ở độ khó cao kho chỉ có 1–2 câu mỗi mức. Kho lớn hơn sẽ làm tỉ lệ lặp của mọi chiến lược giảm.
