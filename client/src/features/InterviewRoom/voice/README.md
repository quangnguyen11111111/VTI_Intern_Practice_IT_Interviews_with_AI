# `client/src/features/InterviewRoom/voice/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Trả lời bằng giọng nói: đọc câu hỏi, ghi âm, chuyển thành chữ.

## Các file

| File | Tác dụng |
|---|---|
| [`speechText.ts`](speechText.ts) | splitSentences: cắt văn bản câu hỏi thành đoạn ≤ 200 ký tự để speechSynthesis đọc lần lượt (Chrome hay cắt câu dài). |
| [`testFakes.ts`](testFakes.ts) | Đối tượng giả (MediaRecorder, speechSynthesis) dùng trong test giọng nói. |
| [`useAudioRecorder.ts`](useAudioRecorder.ts) | Hook ghi âm từ micro bằng MediaRecorder. |
| [`useSpeechSynthesis.ts`](useSpeechSynthesis.ts) | Hook đọc to câu hỏi bằng speechSynthesis của trình duyệt. |
| [`useVoiceAnswer.ts`](useVoiceAnswer.ts) | Hook ghép các bước: ghi âm → gửi lên server chuyển thành chữ → đổ chữ vào ô trả lời. |
| [`useVoicePrefs.ts`](useVoicePrefs.ts) | Hook lưu tuỳ chọn giọng nói (bật/tắt đọc câu hỏi, đồng ý dùng mic) vào localStorage. |
| [`VoiceControls.tsx`](VoiceControls.tsx) | Nút micro, hộp thoại xin đồng ý dùng micro và các tuỳ chọn giọng nói. |
| [`voiceSupport.ts`](voiceSupport.ts) | Phát hiện khả năng speechSynthesis/MediaRecorder, chọn mimetype ghi âm, hằng MAX_RECORDING_MS (180s), tốc độ đọc, cờ VITE_VOICE_ENABLED. |
| [`voice.test.ts`](voice.test.ts) | Kiểm thử các hook và hàm xử lý giọng nói. |
