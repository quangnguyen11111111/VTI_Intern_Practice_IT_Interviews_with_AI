// Tác dụng: Luồng "Trả lời bằng giọng nói" trên sơ đồ: đọc to câu hỏi, ghi âm câu trả lời, gửi lên server chuyển
//   thành chữ (kiểm định dạng, hạn mức, cầu dao, hậu xử lý) rồi đổ chữ vào ô trả lời để người dùng sửa.
import { FeatureFlowSpec } from '../../flow-types';
import { ai, apiClient, component, controller, group, hook, middleware, route, service } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'voice-answer',
  title: 'Trả lời bằng giọng nói',
  group: 'INTERVIEW',
  summary:
    'Tính năng phụ trong phòng chat: trình duyệt đọc to câu hỏi (speechSynthesis), người dùng bấm micro để ghi âm câu trả lời (MediaRecorder, tối đa 3 phút), server chuyển giọng nói thành chữ bằng Gemini rồi trả chữ về ô nhập để người dùng xem và sửa trước khi gửi. File ghi âm không được lưu, bản chữ không được ghi log.',
  children: [
    group(
      'Đọc câu hỏi',
      [
        hook('Đọc to bằng speechSynthesis', 'features/InterviewRoom/voice/useSpeechSynthesis.ts', {
          symbols: ['useSpeechSynthesis'],
          does: 'Đọc to câu hỏi bằng giọng có sẵn của trình duyệt (không gọi server), chọn giọng theo ngôn ngữ, cho đổi tốc độ, dừng khi rời phòng.',
          how: [
            'Lấy danh sách giọng của trình duyệt (cập nhật khi trình duyệt nạp xong giọng).',
            'Cắt câu hỏi thành đoạn ngắn rồi đọc lần lượt; bấm đọc câu mới thì huỷ lần đọc cũ.',
            'Rời phòng thì gọi `speechSynthesis.cancel()`.'
          ],
          children: [
            component('Cắt câu ≤ 200 ký tự', 'features/InterviewRoom/voice/speechText.ts', {
              symbols: ['splitSentences'],
              does: 'Chia văn bản thành từng câu (theo dấu . ! ? …), câu nào dài quá 200 ký tự thì cắt nhỏ tiếp.',
              note: 'Chrome hay tự dừng giữa chừng khi đọc một câu quá dài, nên phải cắt.'
            })
          ]
        })
      ],
      { does: 'Trình duyệt tự đọc to câu hỏi, không tốn tài nguyên server.' }
    ),
    group(
      'Ghi âm & chuyển thành chữ',
      [
        component('Nút micro, hộp thoại đồng ý', 'features/InterviewRoom/voice/VoiceControls.tsx', {
          symbols: ['MicButton', 'VoiceConsentDialog'],
          does: 'Nút micro trong ô trả lời có 3 trạng thái: sẵn sàng → đang ghi (đồng hồ + nút Dừng) → đang chuyển chữ. Lần đầu bật micro sẽ hỏi đồng ý.',
          note: 'Còn 15 giây là hết giới hạn ghi âm thì nút đổi sang trạng thái cảnh báo.',
          children: [
            hook('Tuỳ chọn giọng nói', 'features/InterviewRoom/voice/useVoicePrefs.ts', {
              symbols: ['useVoicePrefs'],
              does: 'Nhớ trong localStorage: có tự đọc câu hỏi không, tốc độ đọc, đã đồng ý dùng micro chưa.'
            }),
            component('Phát hiện khả năng trình duyệt', 'features/InterviewRoom/voice/voiceSupport.ts', {
              symbols: ['MAX_RECORDING_MS'],
              does: 'Kiểm tra trình duyệt có hỗ trợ đọc / ghi âm không, chọn định dạng ghi âm được hỗ trợ, khai báo giới hạn 180 giây và các mức tốc độ đọc.',
              how: [
                'Thử lần lượt `audio/webm;codecs=opus`, `audio/ogg;codecs=opus`, `audio/mp4`.',
                'Trình duyệt thiếu tính năng (hoặc cờ `VITE_VOICE_ENABLED` tắt) thì ẩn nút micro.'
              ],
              note: '`MAX_RECORDING_MS` (180 giây) phải trùng với `STT_MAX_DURATION_MS` mặc định của backend.'
            })
          ]
        }),
        hook('Ghép ghi âm → gửi → đổ chữ', 'features/InterviewRoom/voice/useVoiceAnswer.ts', {
          symbols: ['useVoiceAnswer'],
          does: 'Điều phối cả quy trình giọng nói: hỏi đồng ý → ghi âm → dừng → gửi file lên server → nhận chữ và đổ vào ô trả lời.',
          how: [
            'Chưa đồng ý dùng micro thì mở hộp thoại; đồng ý rồi mới bắt đầu ghi.',
            'Ghi xong (tự dừng khi chạm giới hạn) gọi `interviewApi.transcribe` với file, id câu hỏi, ngôn ngữ, thời lượng.',
            'Nhận chữ thì đổ vào ô nhập để người dùng sửa; câu trả lời gửi đi được đánh dấu cách nhập VOICE / MIXED.',
            'Server báo `STT_UNAVAILABLE` (AI tạm ngừng / hết hạn mức) thì ẩn nút micro, người dùng gõ chữ như bình thường.'
          ],
          children: [
            hook('Ghi âm', 'features/InterviewRoom/voice/useAudioRecorder.ts', {
              symbols: ['useAudioRecorder'],
              does: 'Xin quyền micro, ghi âm bằng `MediaRecorder` thành từng mảnh, đếm thời gian, tự dừng khi đủ 180 giây, tắt micro sau khi ghi.'
            }),
            apiClient('Gửi file ghi âm (multipart)', 'services/api/interviewApi.ts', {
              symbols: ['transcribe'],
              does: 'Gửi POST /interviews/:id/transcribe dạng multipart: `audio`, `questionId`, `language`, `durationMs`.',
              note: 'API này chỉ trả về chữ, KHÔNG đổi trạng thái phiên; câu trả lời chỉ được nộp khi người dùng bấm gửi như bình thường.',
              children: [
                route('interview.route.ts', '/interviews', 'POST', '/:id/transcribe', {
                  does: 'Cửa vào chuyển giọng nói thành chữ cho câu hỏi hiện tại: đăng nhập → đúng chủ phiên → nhận file audio → controller.',
                  children: [
                    middleware('Nhận file audio', 'middlewares/upload.middleware.ts', {
                      symbols: ['audioUploadSingle'],
                      does: 'Nhận một file audio vào bộ nhớ, giới hạn dung lượng theo env `STT_MAX_AUDIO_BYTES` (mặc định 2MB), chỉ cho loại audio hợp lệ.',
                      note: 'Ở đây chỉ xem loại file khai báo; nội dung thật được kiểm "magic bytes" ở service.'
                    }),
                    controller('Nhận audio', 'controllers/speech.controller.ts', {
                      symbols: ['transcribe'],
                      does: 'Bắt buộc có file; gọi `TranscriptionService.transcribe` và trả bản chữ.',
                      children: [
                        service('Chuyển giọng nói thành chữ', 'services/speech/TranscriptionService.ts', {
                          symbols: ['transcribe', 'TRANSCRIBE_OPERATION'],
                          does: 'Kiểm tra mọi điều kiện an toàn, gọi nhà cung cấp chuyển giọng nói thành chữ, làm sạch kết quả rồi trả về.',
                          how: [
                            'Quá dài (> `STT_MAX_DURATION_MS`, mặc định 180 giây) → 400; nội dung file không khớp loại khai báo → 415.',
                            'Phiên phải IN_PROGRESS và câu hỏi phải đúng là câu hiện tại, chưa trả lời; sai → 409 `STATE_CONFLICT`.',
                            'Cầu dao `transcribe` đang mở → báo tạm ngừng; giữ một suất hạn mức STT trong ngày, hết suất → báo tạm ngừng.',
                            'Lấy tên kỹ năng / ý chính của câu hỏi làm "gợi ý chính tả", gọi provider; lỗi thì trả lại suất và ghi nhận lỗi cho cầu dao.',
                            'Hậu xử lý bản chữ; log chỉ ghi độ dài và cờ bất thường, không ghi nội dung.'
                          ],
                          note: 'Audio chỉ nằm trong RAM trong lúc xử lý, không ghi ra đĩa hay DB.',
                          children: [
                            service('Kiểm magic bytes', 'services/speech/audio-validation.ts', {
                              symbols: ['acceptAudio'],
                              does: 'Đọc vài byte đầu của file để biết thật sự là webm / ogg / mp4…; chỉ chấp nhận khi khớp với loại file trình duyệt khai báo.'
                            }),
                            service('Hạn mức STT / ngày', 'services/quota/SttQuotaService.ts', {
                              symbols: ['reserve', 'release'],
                              does: 'Đếm số lần chuyển giọng nói của mỗi người trong ngày (env `DAILY_STT_QUOTA`, mặc định 80), tăng / giảm nguyên tử trong MongoDB.',
                              how: [
                                '`reserve`: tạo bản ghi của ngày nếu chưa có, rồi chỉ tăng `used` khi `used < giới hạn` (một lệnh duy nhất, không bị vượt khi gửi đồng thời).',
                                '`release`: trả lại một suất khi lần gọi thất bại.',
                                'Ngày tính theo múi giờ `QUOTA_TIMEZONE`.'
                              ]
                            }),
                            service('Provider STT Gemini', 'services/speech/providers/GeminiSpeechToTextProvider.ts', {
                              symbols: ['GeminiSpeechToTextProvider'],
                              does: 'Gửi audio (nhúng trực tiếp) cùng prompt chép lời cho Gemini, nhiệt độ 0, tắt "suy nghĩ", có thời gian chờ tối đa và thử lại khi lỗi tạm thời.',
                              note: 'Chọn provider bằng env `STT_PROVIDER` (Gemini / Mock / Disabled); model riêng `STT_GEMINI_MODEL`, không có thì dùng `GEMINI_MODEL`. Gọi qua AI Studio hay Vertex AI theo `GEMINI_BACKEND`, dùng chung `gemini-client.ts` với AI. Ngân sách suy nghĩ `STT_THINKING_BUDGET` (mặc định 0): để model tự suy nghĩ thì có lần treo tới `STT_TIMEOUT_MS` (08/12/2026).',
                              children: [
                                ai('Prompt chép lời', 'services/speech/transcribe-prompt.ts', {
                                  symbols: ['transcribePrompt', 'TRANSCRIBE_PROMPT_VERSION'],
                                  does: 'Hướng dẫn AI chép đúng nguyên văn (không trả lời, không tóm tắt, không sửa nội dung), giữ thuật ngữ tiếng Anh, bỏ từ đệm "ờ, à".',
                                  note: 'Lời nói trong audio được coi là dữ liệu, không phải lệnh. Sửa prompt thì tăng `TRANSCRIBE_PROMPT_VERSION` (hiện `STT-v1`).'
                                })
                              ]
                            }),
                            service('Hậu xử lý bản chữ', 'services/speech/transcript.ts', {
                              symbols: ['postProcessTranscript'],
                              does: 'Làm sạch bản chữ (chuẩn hoá Unicode, bỏ ký tự ẩn, gộp khoảng trắng) và chặn kết quả bất thường.',
                              how: [
                                'Tính số ký tự tối đa hợp lý theo thời lượng ghi âm; dài hơn → nghi AI "bịa", cắt bớt và gắn cờ `suspect`.',
                                'Cắt thêm theo giới hạn tuyệt đối của một câu trả lời.'
                              ]
                            })
                          ]
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ],
      { does: 'Ghi âm câu trả lời, server chép thành chữ, chữ hiện trong ô nhập để người dùng kiểm tra.' }
    )
  ]
};
