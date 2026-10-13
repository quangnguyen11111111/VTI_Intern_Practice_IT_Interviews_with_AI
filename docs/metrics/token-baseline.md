# Token baseline (P0-7)

**Mục đích:** chụp lại số token tiêu thụ thật (từ `ProviderUsageAttempt` cho luồng Outbox, từ `InterviewSession.metadata` cho luồng legacy) **trước khi** P0-1 (bớt log), P0-2 (model/temperature qua env) và P0-6 (hạ `maxOutputTokens` theo loại request) đi vào `main`. Không có bảng "trước" thì không thể chứng minh các thay đổi đó có thực sự giảm token hay không.

## Cách thu thập
1. Chạy 10 phiên phỏng vấn thật theo **cùng một kịch bản cố định** (cùng role/level/techStacks, cùng câu trả lời mẫu) để số liệu so sánh được với nhau giữa lần "trước" và "sau".
2. Chạy `npm run metrics:token-baseline` (script tại `src/scripts/token-baseline-report.ts`) — in ra bảng markdown lấy từ `ProviderUsageAttempt` (luồng `OUTBOX`, có idempotency key) và `InterviewSession.metadata` (luồng `LEGACY`).
3. Dán kết quả vào mục **Baseline (trước khi sửa)** dưới đây. Giữ nguyên bảng này khi mở PR cho P0-1/P0-2/P0-6.
4. Sau khi các PR đó merge, chạy lại đúng 10 kịch bản ở bước 1, dán kết quả vào mục **Sau khi sửa**.

## Baseline (trước khi sửa)
> ⚠️ **Chưa chạy** — cần 10 phiên thật trước khi điền. Dán output của `npm run metrics:token-baseline` vào đây.

_(trống)_

## Sau khi sửa (điền sau khi P0-1/P0-2/P0-6 merge)
_(trống)_

## So sánh
| Chỉ số | Trước | Sau | Chênh lệch |
|---|--:|--:|--:|
| Trung bình tổng token / lần gọi | — | — | — |
