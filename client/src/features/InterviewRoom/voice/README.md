# `client/src/features/InterviewRoom/voice/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Trả lời bằng giọng nói: đọc câu hỏi, ghi âm, chuyển thành chữ. Từ CALL-1 C5 có thêm **thay phiên nói tự động** ở phòng gọi: Silero VAD nghe micro (chạy hoàn toàn trong trình duyệt), ứng viên ngừng nói ≥ 1,5 s thì gửi đoạn âm thanh đi chuyển chữ, đếm ngược 3 s rồi tự gửi (hoặc chỉ đổ chữ khi chọn "xem lại chữ"), nói chen khi người phỏng vấn ảo đang đọc thì ngắt lời.

**Luồng mic tự động:** `useVad` (cấp phòng, một VAD cho cả buổi) → `setListener` → `useTurnTaking` (ô trả lời của câu đang hỏi) → `wav.encodeWav` → `interviewApi.transcribe` → chữ vào ô → đếm ngược → gửi lượt. Tài nguyên VAD (`/vad/`: worklet, `silero_vad_v5.onnx`, ONNX Runtime WebAssembly) tự host, chép từ node_modules bằng `client/scripts/copy-vad-assets.mjs`; CSP chỉ thêm `'wasm-unsafe-eval'`. Âm thanh chỉ rời trình duyệt khi gửi /transcribe (như nút mic), server không lưu.

## Các file

| File | Tác dụng |
|---|---|
| [`speechText.ts`](speechText.ts) | splitSentences: cắt văn bản câu hỏi thành đoạn ≤ 200 ký tự để speechSynthesis đọc lần lượt (Chrome hay cắt câu dài). |
| [`testFakes.ts`](testFakes.ts) | Đối tượng giả (MediaRecorder, speechSynthesis) dùng trong test giọng nói. |
| [`useAudioRecorder.ts`](useAudioRecorder.ts) | Hook ghi âm từ micro bằng MediaRecorder. |
| [`useSpeechSynthesis.ts`](useSpeechSynthesis.ts) | Hook đọc to câu hỏi bằng speechSynthesis của trình duyệt. |
| [`useVoiceAnswer.ts`](useVoiceAnswer.ts) | Hook ghép các bước: ghi âm → gửi lên server chuyển thành chữ → đổ chữ vào ô trả lời. |
| [`useVoicePrefs.ts`](useVoicePrefs.ts) | Hook lưu tuỳ chọn giọng nói (bật/tắt đọc câu hỏi, đồng ý dùng mic, mic tự động + cách gửi ở phòng gọi) vào localStorage. |
| [`VoiceControls.tsx`](VoiceControls.tsx) | Nút micro, hộp thoại xin đồng ý dùng micro và các tuỳ chọn giọng nói. |
| [`TurnTakingBar.tsx`](TurnTakingBar.tsx) | Thanh trạng thái thay phiên nói ở ô trả lời của phòng gọi: đang nghe / bạn đang nói / đang chuyển chữ / đếm ngược (Gửi ngay, Sửa trước khi gửi), công tắc mic tự động và cách gửi. |
| [`useTurnTaking.ts`](useTurnTaking.ts) | Thay phiên nói cho một câu: sự kiện VAD → WAV → chuyển chữ → đếm ngược 3 s → tự gửi; nói tiếp / gõ phím huỷ đếm; ngắt lời người phỏng vấn ảo; lỗi STT 2 lần liền mới tắt mic tự động; ngừng một ý (≥ 1 s) thì `onPause` → người phỏng vấn gật đầu (C5b). |
| [`useVad.ts`](useVad.ts) | Hook giữ một VAD cho cả buổi gọi: bật micro + Silero VAD khi cần, tắt hẳn khi không, chuyển sự kiện cho câu đang hỏi. |
| [`vadEngine.ts`](vadEngine.ts) | Lớp bọc @ricky0123/vad-web (nạp động, tài nguyên /vad/, 1 luồng WASM, micro bật khử tiếng vọng); `vadSupported()`. |
| [`wav.ts`](wav.ts) | Đổi đoạn âm thanh VAD (Float32 16 kHz) thành WAV PCM 16-bit; cắt đoạn dài ≤ 50 s (giới hạn 2 MB của backend). |
| [`voiceSupport.ts`](voiceSupport.ts) | Phát hiện khả năng speechSynthesis/MediaRecorder, chọn mimetype ghi âm, hằng MAX_RECORDING_MS (180s), tốc độ đọc, cờ VITE_VOICE_ENABLED. |
| [`voice.test.ts`](voice.test.ts) | Kiểm thử các hook và hàm xử lý giọng nói. |
| [`turnTaking.test.ts`](turnTaking.test.ts) | Kiểm thử thay phiên nói: WAV, useVad, useTurnTaking (đếm ngược, nói tiếp, xem lại chữ, ngắt lời, bỏ tiếng loa, lỗi STT, onPause gật đầu). |
