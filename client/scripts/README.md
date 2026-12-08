# `client/scripts/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Script Node chạy trên máy dev / máy build của client (không nằm trong bundle gửi cho trình duyệt).

## Các file

| File | Tác dụng |
|---|---|
| [`copy-vad-assets.mjs`](copy-vad-assets.mjs) | Chép tài nguyên Silero VAD (CALL-1 C5) từ node_modules sang `public/vad/` để tự host: worklet, `silero_vad_v5.onnx`, ONNX Runtime Web (`.mjs` + `.wasm`). Tự chạy trước `npm run dev` / `npm run build`; `public/vad/` nằm trong `.gitignore` (~17 MB). |

**Giấy phép tài nguyên VAD:** `@ricky0123/vad-web` 0.0.31 (ISC), `onnxruntime-web` 1.31 (MIT, Microsoft), model Silero VAD v5 (MIT, snakers4/silero-vad, đi kèm gói vad-web). Đều cho dùng thương mại (giấy phép khai trong package.json của từng gói; Silero VAD: MIT theo kho gốc).
