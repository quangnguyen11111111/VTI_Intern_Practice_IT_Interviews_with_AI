# Gửi phiếu cho người chấm (nhãn người cho P6-1, P6-2)

Mục đích: có **ít nhất 2 người chấm độc lập** (ngoài `nguoi_cham_1` đã chấm 30/11) để tính độ đồng thuận người–người và AI–người. Đây là bằng chứng chính cho ADR 006 ("AI chấm gần người") và cho hiệu chuẩn điểm Fit.

## 1. Chọn người chấm

- 2 người, mỗi người chấm **cả hai phiếu** nếu được; tối thiểu mỗi phiếu 2 người.
- Phù hợp: giảng viên, anh chị đang đi làm dev / QA, bạn khoá trên đã đi thực tập. Không chọn thành viên nhóm đã đọc bộ dữ liệu.
- Ước lượng thời gian: phiếu chấm điểm 40 câu khoảng 40–60 phút; phiếu Fit 18 cặp khoảng 60–90 phút.

## 2. File gửi đi

| Phiếu | File gửi | File mẫu để điền |
|---|---|---|
| Chấm câu trả lời phỏng vấn (40 câu, thang 0–10) | `docs/metrics/scoring-eval-phieu-cham.md` | `docs/metrics/scoring-eval-human-ratings.template.csv` |
| Độ phù hợp CV – JD (18 cặp, thang 0–100) | `docs/metrics/fit-calibration-phieu-cham.md` | `docs/metrics/fit-calibration-human-ratings.template.csv` |

Không gửi: file `*-results*.json`, `scoring-eval.md`, `fit-calibration.md`, `scoring-eval-human-ratings.csv` (có điểm của AI và của người chấm 1, sẽ làm người chấm bị ảnh hưởng).

Có thể đổi `.md` sang PDF / Google Docs cho dễ đọc; người chấm ghi điểm vào CSV, hoặc ghi ngay dưới mỗi câu rồi gửi lại file.

## 3. Tin nhắn mẫu

> Chào anh/chị, em đang làm đồ án "Luyện phỏng vấn IT bằng AI" và cần người chấm độc lập để kiểm tra AI chấm có sát người không.
>
> Em gửi 2 phiếu (anh/chị làm được phiếu nào cũng rất quý):
> 1. **40 câu trả lời phỏng vấn**, chấm 0–10 (khoảng 45 phút).
> 2. **18 cặp CV – JD**, chấm mức phù hợp 0–100 (khoảng 1 tiếng).
>
> Hướng dẫn chấm có ở đầu mỗi phiếu. Mọi tên người, công ty đều giả. Anh/chị chấm độc lập, không cần tra mạng, không trao đổi với người khác. Anh/chị ghi điểm vào file CSV mẫu đi kèm (cột `rater` ghi tên viết tắt) hoặc ghi thẳng dưới từng câu rồi gửi lại file cho em.
>
> Em cần trước ngày …… Em cảm ơn anh/chị nhiều!

## 4. Nhận kết quả về

**Phiếu chấm điểm:**
- Người chấm gửi CSV: nối các dòng vào `docs/metrics/scoring-eval-human-ratings.csv` (giữ dòng tiêu đề, cột `rater` khác `nguoi_cham_1`).
- Người chấm ghi điểm thẳng trong phiếu: `npm run metrics:scoring-eval -- --import-sheet <file-phieu-da-cham.md> --rater <ten>`.
- Dựng lại báo cáo, không gọi AI: `npm run metrics:scoring-eval -- --report` (bản `SEC03-v4`) và thêm `--prompt v5-draft` cho bản nháp v5. Mục "So với nhãn người" có kappa trọng số bậc hai, ICC(2,1), MAE AI–người và người–người.

**Phiếu Fit:**
- Ghi điểm vào `docs/metrics/fit-calibration-human-ratings.csv` (chép từ file template, mỗi dòng `pairId,rater,score,note`, mã cặp `FC01`…`FC18`).
- `npm run metrics:fit-calibration -- --report` dựng lại `docs/metrics/fit-calibration.md` với cột "So với nhãn người" và "Lệch giữa người chấm".

## 5. Ngưỡng dùng để kết luận

| Chỉ số | Ngưỡng | Nguồn |
|---|---|---|
| Chấm điểm: AI lệch trung vị người (MAE) không lớn hơn hai người lệch nhau | "AI ngang người" | F-09 |
| Chấm điểm: kappa trọng số giữa người với người | ≥ 0,6 | F-09b |
| Chấm điểm: MAE AI–người | < 1,2 | P6-2 |
| Fit: MAE engine–người | < 12 điểm | P6-1 |
| Fit: Spearman engine–người | > 0,8 | P6-1 |

Bộ Fit có 18 cặp, kế hoạch P6-1 ghi 20. Giữ 18 cặp để không phải bóc tách lại bằng AI; ghi chênh lệch này trong báo cáo.
