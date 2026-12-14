// Tác dụng: Luồng "Lớp gọi AI" trên sơ đồ: hợp đồng IAiProvider và 3 provider, các lớp bảo vệ (bọc prompt, kiểm tra
//   output, thử lại, phân loại lỗi, cầu dao, ghi token) và danh sách prompt kèm hằng số phiên bản.
import { FeatureFlowSpec } from '../../flow-types';
import { ai, domain, group, model, service } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'ai-layer',
  title: 'Lớp gọi AI',
  group: 'SYSTEM',
  summary:
    'Mọi lời gọi AI trong dự án đi qua một giao diện chung `IAiProvider` (Gemini mặc định, Ollama để thử chạy local, Mock khi test). Xung quanh là các lớp bảo vệ: dữ liệu người dùng được bọc và làm sạch trước khi gửi, kết quả AI phải qua kiểm tra zod mới được dùng, lỗi tạm thời được thử lại có giới hạn, AI lỗi liên tục thì "cầu dao" ngắt để hệ thống chuyển sang phương án không cần AI, và mỗi lần gọi được ghi token để đo chi phí. Nguyên tắc chung: AI có thể sai hoặc không có mặt, hệ thống vẫn phải chạy.',
  children: [
    domain('Hợp đồng IAiProvider', 'domain/interview/types.ts', {
      does: 'Interface `IAiProvider`: `generateQuestions`, `evaluateAnswers`, `extractDocument` (tuỳ chọn: bóc tách, cá nhân hoá, probe…) và kiểu dữ liệu vào / ra.',
      note: 'Code nghiệp vụ chỉ biết interface này, không biết đang dùng Gemini hay Ollama; đổi provider ở `config/di.ts` bằng env `AI_PROVIDER`.'
    }),
    group(
      'Provider',
      [
        ai('Gemini (mặc định)', 'services/ai/providers/GeminiAiProvider.ts', {
          symbols: ['generateQuestions', 'evaluateAnswers', 'extractDocument', 'maxOutputTokensFor'],
          does: 'Gọi Google Gemini (AI Studio hoặc Vertex AI); mỗi loại request (sinh câu, chấm điểm, bóc tách…) có nhiệt độ, số token tối đa riêng lấy từ env.',
          how: [
            'Dựng model qua `gemini-client` với hướng dẫn hệ thống + yêu cầu trả JSON.',
            'Gọi qua `providerRetry` (giới hạn thời gian, thử lại), đọc JSON, kèm thông tin token đã dùng (`audit`).',
            '`maxOutputTokensFor(loại)`: chọn trần token trả về theo loại request, cộng thêm `GEMINI_THINKING_BUDGET` (token "suy nghĩ" của model cũng bị tính vào trần; thiếu thì JSON bị cắt, C3).',
            'Kết quả bị chặn hoặc dừng không phải `STOP` (vd `MAX_TOKENS`) → log mã lý do `PROVIDER_FINISH_*` (không ghi nội dung) rồi báo output không hợp lệ.'
          ]
        }),
        ai('Chọn đường gọi Gemini', 'services/ai/providers/gemini-client.ts', {
          symbols: ['createGeminiClient'],
          does: 'Đổi dòng `GEMINI_BACKEND` trong `.env` để chọn nơi trả tiền: `aistudio` (số dư trả trước AI Studio) hoặc `vertex` (Google Cloud, dùng được credit GCP).',
          how: [
            '`aistudio`: dùng `GEMINI_API_KEY`. Cả hai đường cùng đi qua thư viện `@google/genai` (SDK-1 gom về một thư viện, trước đây aistudio dùng `@google/generative-ai`).',
            '`vertex`: dùng thư viện `@google/genai` với `VERTEX_PROJECT_ID`, `VERTEX_LOCATION` (mặc định `global`) và file khoá service account `VERTEX_KEY_FILE`.',
            'Model đổi theo đường gọi: `aistudio` dùng `GEMINI_MODEL` (gemini-3.6-flash), `vertex` dùng `VERTEX_GEMINI_MODEL` (gemini-3.8-flash; project mới trên Vertex không gọi được 3.6). `getEnv()` tự thay nên mọi nơi đọc `GEMINI_MODEL` đều đúng.',
            'Kết quả Vertex được đóng gói lại đúng dạng của thư viện cũ, nên phần kiểm tra output, đếm token, thử lại phía sau không phải sửa.'
          ],
          note: 'Cùng model, cùng prompt; chỉ khác cách xác thực và nơi tính tiền. Provider giọng nói (STT) cũng đi qua file này.'
        }),
        ai('Ollama (local, thử nghiệm)', 'services/ai/providers/OllamaAiProvider.ts', {
          symbols: ['OllamaAiProvider'],
          does: 'Cùng interface nhưng gọi model chạy trên máy (Ollama), thời gian chờ dài hơn; dùng khi muốn thử không cần API key.'
        }),
        ai('Mock (NODE_ENV=test)', 'services/ai/providers/MockAiProvider.ts', {
          symbols: ['MockAiProvider'],
          does: 'Provider giả trả dữ liệu cố định, tự được dùng khi chạy test, nên test không gọi AI thật và không tốn token.'
        })
      ],
      { does: 'Ba cài đặt của cùng một interface; chọn bằng biến môi trường.' }
    ),
    group(
      'Bảo vệ & kiểm soát',
      [
        ai('Bảo vệ prompt', 'services/ai/prompt-security.ts', {
          symbols: ['delimit', 'minimizeText', 'PROMPT_VERSION', 'parseProviderJson', 'repairUnquotedKeyStart'],
          does: 'Chống "prompt injection" và lộ dữ liệu: làm sạch chữ người dùng, rồi bọc nó trong thẻ `UNTRUSTED_USER_CONTENT` để AI coi là dữ liệu chứ không phải lệnh.',
          how: [
            '`minimizeText`: chuẩn hoá Unicode (NFKC), bỏ ký tự ẩn / đảo chiều, thay dòng kiểu "Email: …", "Điện thoại: …" bằng `[REDACTED]`.',
            '`delimit`: mã hoá JSON dữ liệu, escape các ký tự `<`, `>`, `&` (người dùng không thể tự "đóng thẻ" để chèn lệnh), giới hạn 100.000 ký tự.',
            'Hướng dẫn hệ thống của mọi prompt nhắc: chỉ tin phần hướng dẫn, mọi thứ trong thẻ là dữ liệu.',
            '`parseProviderJson`: đọc JSON AI trả về (bỏ rào ```json). Không đọc được thì thử `repairUnquotedKeyStart` (F-20.4: thêm lại dấu " mở bị model bỏ ở tên khoá, vd `],benefits":`), parse lại, ghi log `ai.output_repaired`; vẫn hỏng thì từ chối. Kết quả nào cũng phải qua zod.'
          ],
          note: '`PROMPT_VERSION` (hiện `SEC03-v4`) là phiên bản của prompt sinh câu / chấm điểm trong file này; sửa prompt thì tăng nó.'
        }),
        ai('Kiểm tra output', 'services/ai/output-validation.ts', {
          symbols: ['validateGeneratedQuestions', 'validateEvaluationResult'],
          does: 'Schema zod cho kết quả AI: đúng trường, đúng kiểu, đúng số lượng, đúng id; sai bất kỳ điều gì thì coi là lỗi AI (không dùng dữ liệu hỏng).'
        }),
        ai('Thử lại', 'services/ai/provider-retry.ts', {
          symbols: ['providerRetry', 'isDailyQuotaExhausted'],
          does: 'Gọi provider tối đa 3 lần, mỗi lần tối đa 60 giây, tổng tối đa 150 giây, nghỉ ngắn tăng dần giữa các lần; quá hạn thì báo AI không khả dụng (503).',
          note: 'Lỗi 429 do hết hạn mức THEO NGÀY (VD free tier của Gemini) không thử lại vì vài giây sau vẫn hết; 429 theo phút thì vẫn thử lại.'
        }),
        ai('Phân loại lỗi provider', 'services/ai/provider-errors.ts', {
          symbols: ['classifyProviderError'],
          does: 'Gắn nhãn cho lỗi: có nên thử lại không, và mã lỗi an toàn để lưu / hiển thị (không lộ thông báo gốc của provider).',
          how: [
            'Output sai khuôn → `AI_OUTPUT_INVALID`, không thử lại.',
            '429 → `AI_RATE_LIMITED`; timeout mạng → `AI_TIMEOUT`; lỗi 5xx của provider → thử lại.'
          ]
        }),
        service('Cầu dao theo thao tác', 'services/ai/AiAvailabilityService.ts', {
          symbols: ['isAvailable', 'recordFailure', 'recordSuccess'],
          does: 'Mỗi loại thao tác AI có một "cầu dao": lỗi liên tiếp 3 lần thì ngắt 2 phút; trong lúc ngắt, nơi gọi dùng ngay phương án không cần AI.',
          how: [
            'CLOSED (bình thường) → 3 lỗi liên tiếp → OPEN (ngắt) → sau 2 phút → HALF_OPEN (cho thử một lần) → thành công thì CLOSED, lỗi thì OPEN lại.',
            'VD: cầu dao `transcribe` mở thì ẩn nút micro; cầu dao sinh câu mở thì chọn câu mẫu từ CV.'
          ],
          children: [
            model('Trạng thái cầu dao', 'models/ai-settings.model.ts', {
              symbols: ['AiSettingsModel'],
              does: 'Một bản ghi cấu hình AI dùng chung, chứa trạng thái cầu dao của từng loại thao tác (lưu DB nên mọi server dùng chung).'
            })
          ]
        }),
        model('Ghi mỗi lần gọi AI (token, thời gian)', 'models/provider-usage-attempt.model.ts', {
          symbols: ['ProviderUsageAttemptModel'],
          does: 'Một dòng cho mỗi lần gọi AI: loại thao tác, model, token vào / ra, thời gian, thành công hay lỗi. Là nguồn số liệu chi phí.',
          note: 'Báo cáo bằng `npm run metrics:token-baseline`.'
        })
      ],
      { does: 'Các lớp đặt quanh provider để AI sai / chậm / sập không làm hỏng hệ thống và không bị lợi dụng.' }
    ),
    group(
      'Các prompt (mỗi prompt một hằng phiên bản)',
      [
        ai('Bóc tách JD/CV', 'services/ai/extraction-prompt.ts', {
          symbols: ['EXTRACTION_PROMPT_VERSION'],
          does: 'Prompt + schema biến JD / CV thành dữ liệu có cấu trúc. Phiên bản này cũng là phiên bản bộ bóc tách: tăng nó thì CV / JD cũ được bóc tách lại khi tải lên.'
        }),
        ai('Cá nhân hoá câu hỏi', 'services/ai/interview-personalize-prompt.ts', {
          symbols: ['INTERVIEW_PERSONALIZE_PROMPT_VERSION'],
          does: 'Prompt viết câu mở đầu / đào sâu dự án CV / tình huống theo JD + CV, trong một lần gọi cho cả phiên.'
        }),
        ai('Câu hỏi nối tiếp (probe)', 'services/ai/interview-probe-prompt.ts', {
          symbols: ['INTERVIEW_PROBE_PROMPT_VERSION'],
          does: 'Prompt viết MỘT câu hỏi nối tiếp ngắn khi câu trả lời còn thiếu ý; tối đa 2 lần mỗi phiên.'
        }),
        ai('Làm rõ câu hỏi khi ứng viên hỏi lại', 'services/ai/interview-clarify-prompt.ts', {
          symbols: ['INTERVIEW_CLARIFY_PROMPT_VERSION'],
          does: 'Prompt phân loại tin nhắn hỏi lại và viết lời làm rõ ngắn, không đưa đáp án / gợi ý; có hậu kiểm 0 token chặn lộ ý chính.'
        }),
        ai('Kiểm tra câu trả lời lạc đề', 'services/ai/interview-relevance-prompt.ts', {
          symbols: ['INTERVIEW_RELEVANCE_PROMPT_VERSION'],
          does: 'Prompt hỏi AI câu trả lời có đúng chủ đề câu hỏi không (ON_TOPIC / PARTIAL / OFF_TOPIC); lời kéo lại là câu mẫu, AI không viết gì cho ứng viên.'
        }),
        ai('Trả lời câu hỏi của ứng viên cuối buổi', 'services/ai/interview-closing-prompt.ts', {
          symbols: ['INTERVIEW_CLOSING_PROMPT_VERSION'],
          does: 'Prompt trả lời câu hỏi ứng viên đặt ở câu kết, chỉ dựa vào thông tin JD; có hậu kiểm 0 token chặn số liệu bịa và lời nhận xét kết quả.'
        }),
        ai('Viết lại bullet CV', 'services/ai/cv-rewrite-prompt.ts', {
          symbols: ['CV_REWRITE_PROMPT_VERSION'],
          does: 'Prompt viết lại câu trong CV cho khớp JD: chỉ đổi câu chữ, số liệu không có thì để `[placeholder]`.'
        }),
        ai('Soạn nháp câu hỏi', 'services/ai/question-draft-prompt.ts', {
          symbols: ['QUESTION_DRAFT_PROMPT_VERSION'],
          does: 'Prompt soạn hàng loạt câu nháp cho ngân hàng câu hỏi (admin).'
        }),
        ai('Rà soát câu hỏi', 'services/ai/question-review-prompt.ts', {
          symbols: ['QUESTION_REVIEW_PROMPT_VERSION'],
          does: 'Prompt nhận xét phạm vi và độ rõ ràng của một câu nháp (admin).'
        }),
        ai('Chép lời giọng nói', 'services/speech/transcribe-prompt.ts', {
          symbols: ['TRANSCRIBE_PROMPT_VERSION'],
          does: 'Prompt chép nguyên văn file ghi âm thành chữ cho tính năng trả lời bằng giọng nói.'
        })
      ],
      {
        does: 'Nơi chứa nội dung các prompt. Quy ước: sửa nội dung prompt nào thì tăng hằng số phiên bản của prompt đó.',
        note: 'Phiên bản được ghi kèm kết quả / log, nên sau này biết kết quả nào sinh ra từ prompt nào khi so sánh chất lượng.'
      }
    )
  ]
};
