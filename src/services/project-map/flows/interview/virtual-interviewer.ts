// Tác dụng: Luồng "Người phỏng vấn ảo (gọi video)" trên sơ đồ: backend chuyển SDP sang máy dựng hình LiveTalking
//   trên VM GPU, đọc câu đang hỏi bằng Cloud TTS rồi gửi giọng cho avatar nhép môi; máy tắt thì client dùng dự phòng.
import { FeatureFlowSpec } from '../../flow-types';
import { config, controller, group, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'virtual-interviewer',
  title: 'Người phỏng vấn ảo (gọi video)',
  group: 'INTERVIEW',
  summary:
    'CALL-1: phòng gọi kiểu Google Meet. Một người phỏng vấn hư cấu do AI tạo xuất hiện qua video WebRTC từ máy GPU (Ditto: một ảnh → môi, biểu cảm, đầu, mắt sinh cùng lúc từ giọng nói; bản cũ LiveTalking + MuseTalk cùng API), đọc câu hỏi bằng giọng Cloud TTS và nhép môi theo. Trình duyệt chỉ gửi SDP và id câu hỏi; văn bản câu hỏi do backend tự lấy. Máy GPU chỉ bật khi code/demo; máy tắt thì phòng gọi dùng ảnh tĩnh + giọng trình duyệt, phỏng vấn vẫn chạy và chấm điểm như cũ.',
  children: [
    group(
      'Kiểm tra & kết nối video',
      [
        route('interview.route.ts', '/interviews', 'GET', '/:id/avatar/status', {
          does: 'Cho client biết có video người phỏng vấn không (máy GPU đang bật, cầu dao đóng) và ICE server để tạo kết nối.',
          children: [
            controller('Trạng thái', 'controllers/avatar.controller.ts', {
              symbols: ['status'],
              does: 'Gọi `AvatarService.status` và trả `{provider, available, iceServers, connected}`.'
            })
          ]
        }),
        route('interview.route.ts', '/interviews', 'POST', '/:id/avatar/session', {
          does: 'Nhận SDP offer của trình duyệt, chuyển sang máy GPU, trả SDP answer để trình duyệt nhận video người phỏng vấn.',
          children: [
            validator('Kiểm SDP', 'validators/interview.validator.ts', {
              symbols: ['avatarOpenSchema'],
              does: 'Chỉ nhận `{type: "offer", sdp}`, SDP bắt đầu bằng `v=0`, tối đa 20.000 ký tự, không nhận trường lạ.'
            }),
            controller('Mở kết nối', 'controllers/avatar.controller.ts', {
              symbols: ['open', 'close'],
              does: 'Gọi `AvatarService.open`; DELETE cùng đường dẫn thì đóng kết nối (client gọi khi rời phòng).'
            })
          ]
        })
      ],
      { does: 'Trình duyệt hỏi trạng thái, rồi bắt tay WebRTC với máy GPU thông qua backend.' }
    ),
    group(
      'Người phỏng vấn nói',
      [
        route('interview.route.ts', '/interviews', 'POST', '/:id/avatar/speak', {
          does: 'Yêu cầu người phỏng vấn đọc câu đang hỏi (hoặc lời làm rõ mới nhất, `part`). Trình duyệt chỉ gửi `questionId` (+ ngôn ngữ), không gửi văn bản.',
          children: [
            controller('Đọc câu hỏi', 'controllers/avatar.controller.ts', {
              symbols: ['speak', 'interrupt'],
              does: 'Gọi `AvatarService.speak`; route `/avatar/interrupt` thì bảo người phỏng vấn dừng nói khi ứng viên nói chen.'
            })
          ]
        })
      ],
      { does: 'Câu hỏi hiện tại → giọng nói → video nhép môi.' }
    ),
    group(
      'Người phỏng vấn lắng nghe',
      [
        route('interview.route.ts', '/interviews', 'POST', '/:id/avatar/nod', {
          does: 'Ứng viên ngừng một ý (mic tự động báo hết nói) thì người phỏng vấn gật đầu một lần, cho thấy đang lắng nghe.',
          children: [
            controller('Gật đầu', 'controllers/avatar.controller.ts', {
              symbols: ['nod'],
              does: 'Gọi `AvatarService.nod`, trả `{nodded}`. Hạn mức riêng 30 lần/phút, không ăn vào hạn mức đọc câu hỏi.'
            })
          ]
        })
      ],
      {
        does: 'Cử chỉ phụ: chỉ gật đầu (không cười, không đoán cảm xúc), có giới hạn tần suất ở cả client, backend và máy GPU.',
        how: [
          'Client gọi khi VAD báo ứng viên ngừng nói, chỉ khi đang có video thật và người phỏng vấn không nói; cách nhau ít nhất 4 giây.',
          'Máy GPU cộng độ lệch pitch (0 → 6° → 0 trong 0,72 s) vào khâu motion_stitch của Ditto; đang nói hoặc vừa gật thì bỏ qua.'
        ]
      }
    ),
    group(
      'Lõi xử lý',
      [
        service('Người phỏng vấn ảo', 'services/avatar/AvatarService.ts', {
          symbols: ['status', 'open', 'speak', 'interrupt', 'nod', 'close', 'spokenText'],
          does: 'Giữ bản đồ phiên phỏng vấn ↔ phiên trên máy GPU, chỉ đọc câu đang hỏi, đổi lỗi máy GPU thành mã để client chuyển dự phòng.',
          how: [
            'open: phiên phải là hội thoại (ADAPTIVE) chưa kết thúc; đóng kết nối cũ của phiên / người dùng trước khi mở mới để máy GPU không giữ phiên "ma".',
            'speak: `questionId` phải là `conversation.currentQuestionId`; văn bản = lời dẫn + câu hỏi theo ngôn ngữ (giống chữ trên màn hình), giọng được cache theo văn bản.',
            'speak với `part: CLARIFICATION` (CLARIFY-1): đọc lời làm rõ mới nhất của câu đang hỏi, cũng lấy từ DB; câu chưa có lần hỏi lại → 409.',
            'speak với `part: FAREWELL` (CLOSE-1): đọc lời cuối đã lưu ở câu kết vừa trả lời; phiên lúc này đã EVALUATING nên không đòi IN_PROGRESS, chỉ đòi câu kết của chính phiên, trả lời trong 5 phút.',
            'Máy GPU không gọi được → 503 `AVATAR_UNAVAILABLE` + ghi lỗi cho cầu dao `avatar`; máy GPU mất phiên → 409 `AVATAR_SESSION_NOT_OPEN`; client nhận lỗi thì chuyển dự phòng (ảnh tĩnh + giọng trình duyệt).',
            'nod: cách nhau ≥ 3 giây (`NOD_MIN_INTERVAL_MS`); lỗi máy GPU (kể cả bản cũ chưa có /nod) trả `nodded: false`, không bật cầu dao và không 503, vì cái gật chỉ là phụ.',
            'Log chỉ ghi độ dài + hash văn bản, thời lượng audio; không ghi câu hỏi hay SDP.'
          ],
          note: 'Bản đồ phiên nằm trong bộ nhớ (một tiến trình backend). Backend khởi động lại thì lần đọc câu kế tiếp nhận 409, client chuyển dự phòng; ứng viên vào lại phòng gọi (chuyển sang chat rồi "Gọi video") để mở kết nối mới.',
          children: [
            service('Gọi máy dựng hình (API kiểu LiveTalking)', 'services/avatar/providers/LiveTalkingAvatarRenderer.ts', {
              symbols: ['LiveTalkingAvatarRenderer'],
              does: 'Gọi HTTP tới máy GPU: /offer, /humanaudio, /interrupt_talk, /nod, /close_session, /api/admin/sessions, kèm header X-Avatar-Token.',
              how: [
                'Thời gian chờ `AVATAR_TIMEOUT_MS`; phân loại lỗi: UNREACHABLE (máy tắt / sai token), BUSY (hết chỗ), SESSION_NOT_FOUND, REJECTED.',
                'Máy GPU chạy bằng `scripts/avatar-server/` (bật/tắt, tự tắt khi rảnh, token, route đóng phiên); server Ditto `vm/ditto_server.py` giữ đúng API này nên backend không đổi.'
              ],
              note: 'Chọn bằng env `AVATAR_PROVIDER` (livetalking / disabled; test dùng Mock).'
            }),
            service('Giọng đọc Cloud TTS', 'services/avatar/tts/GoogleCloudTextToSpeechProvider.ts', {
              symbols: ['GoogleCloudTextToSpeechProvider'],
              does: 'Đọc văn bản thành WAV 16 kHz bằng Google Cloud Text-to-Speech (giọng nam Chirp3-HD Charon, khớp người phỏng vấn nam), tính vào credit GCP.',
              note: 'Xác thực bằng service account (`AVATAR_TTS_KEY_FILE` hoặc `VERTEX_KEY_FILE`); giọng đổi bằng `AVATAR_TTS_VOICE_VI/EN`.'
            })
          ]
        }),
        config('Cấu hình người phỏng vấn ảo', 'config/env.ts', {
          symbols: ['AVATAR_PROVIDER', 'AVATAR_SERVER_URL', 'AVATAR_SERVER_TOKEN'],
          does: 'Bật/tắt người phỏng vấn ảo, địa chỉ + token máy GPU, giọng đọc, hạn mức gọi (`RATE_LIMIT_AVATAR_*`).'
        })
      ],
      { does: 'Phần backend dùng chung cho mọi lệnh của phòng gọi.' }
    )
  ]
};
