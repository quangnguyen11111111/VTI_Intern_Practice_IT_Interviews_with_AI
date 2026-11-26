// Tác dụng: Luồng "Luyện chủ đề yếu" trên sơ đồ (4.4): trang kết quả lấy các kỹ năng làm kém của phiên, nút
//   "Luyện chủ đề này" tạo phiên mới kèm focusSkillIds, bộ chọn câu ưu tiên câu thuộc kỹ năng đó.
import { FeatureFlowSpec } from '../../flow-spec';
import { apiClient, component, controller, domain, route, service } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'practice-weak-topics',
  title: 'Luyện chủ đề yếu',
  group: 'INTERVIEW',
  summary:
    'Nối kết quả với hành động: sau khi chấm xong, trang kết quả liệt kê tối đa 3 kỹ năng có điểm trung bình < 6 (tính từ các câu trong ngân hàng câu hỏi gắn kỹ năng đó). Bấm "Luyện chủ đề này" tạo phiên mới cùng vị trí / cấp độ / công nghệ nhưng ưu tiên câu thuộc kỹ năng đã chọn. Chủ đề chưa đủ 3 câu trong kho thì gợi ý chủ đề gần trong taxonomy. 0 token.',
  children: [
    component('Mục "Luyện chủ đề yếu"', 'features/InterviewResult/components/PracticeTopics.tsx', {
      symbols: ['PracticeTopics'],
      does: 'Tải chủ đề yếu của phiên; mỗi chủ đề có điểm TB, số câu, nút "Luyện chủ đề này" hoặc các chủ đề gần nếu thiếu câu. Lỗi tải thì ẩn mục, không hỏng trang.',
      children: [
        apiClient('API chủ đề yếu', 'services/api/interviewApi.ts', {
          symbols: ['fetchPracticeTopics'],
          does: 'Gọi GET /interviews/:id/practice-topics.',
          children: [
            route('interview.route.ts', '/interviews', 'GET', '/:id/practice-topics', {
              does: 'Cửa vào chỉ đọc: đăng nhập, đúng chủ phiên.',
              children: [
                controller('Chủ đề yếu', 'controllers/interview.controller.ts', {
                  symbols: ['getPracticeTopics'],
                  does: 'Gọi `computePracticeTopics(id, userId)` và trả kết quả.',
                  children: [
                    service('Tính chủ đề yếu', 'services/interview/practice-topics.ts', {
                      symbols: ['computePracticeTopics', 'nearbyTopics'],
                      does: 'Phiên COMPLETED → kỹ năng của các câu trong kho có điểm → điểm TB theo kỹ năng → lấy < 6, yếu nhất trước, tối đa 3.',
                      how: [
                        'Phiên chưa chấm xong → 409 PRACTICE_TOPICS_NOT_READY.',
                        'Mỗi chủ đề đếm số câu PUBLISHED dùng được cho lượt chính (bỏ DISCOVERY / MCQ); ≥ 3 câu mới luyện được.',
                        'Thiếu câu → `nearbyTopics`: kỹ năng cha, anh em cùng cha, con, liên quan đang ACTIVE và đủ câu (tối đa 2).',
                        'Trả kèm cấu hình phiên cũ (vị trí, cấp độ, công nghệ, ngôn ngữ, thời gian) để client tạo phiên mới.'
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        }),
        apiClient('Tạo phiên luyện chủ đề', 'services/api/interviewApi.ts', {
          symbols: ['setupInterview'],
          does: 'Gọi POST /interviews với cấu hình phiên cũ + `focusSkillIds: [kỹ năng]`, rồi chuyển vào phòng phỏng vấn mới.',
          children: [
            service('Kiểm tra chủ đề', 'services/interview/InterviewService.ts', {
              symbols: ['createInterviewSession'],
              does: 'Chủ đề phải có ≥ 3 câu trong kho (không đủ → 409 FOCUS_TOPIC_TOO_FEW_QUESTIONS); lưu `setupData.focusSkillIds`.',
              how: ['Validator: tối đa 3 chủ đề, không trùng, không dùng chung với `fitAssessmentId` (luyện chủ đề là luồng thủ công).'],
              children: [
                domain('Ngưỡng chủ đề', 'domain/interview/constants.ts', {
                  symbols: ['MIN_FOCUS_TOPIC_QUESTIONS', 'MAX_FOCUS_SKILLS', 'WEAK_TOPIC_SCORE'],
                  does: 'Tối thiểu 3 câu trong kho, tối đa 3 chủ đề một phiên, điểm TB < 6 là chủ đề yếu.'
                })
              ]
            })
          ]
        })
      ]
    }),
    service('Chọn câu ưu tiên chủ đề', 'services/selection/focus-topic.ts', {
      symbols: ['loadFocusAwareCandidates', 'countFocusQuestions'],
      does: 'Lúc sinh kế hoạch (`selectForSession`) và mỗi lượt hội thoại (`AdaptiveQuestionPicker.pick`): câu thuộc kỹ năng trọng tâm đứng trước.',
      how: [
        'Đủ số câu cần (bỏ câu đã hỏi) → chỉ dùng câu chủ đề; thiếu → nối thêm câu của bộ lọc thường (vị trí / cấp độ / công nghệ), bỏ trùng.',
        'Nhờ vậy phiên luôn đủ 5 chủ đề dù kho mới có 3 câu cho kỹ năng đó; điểm yếu của người dùng (UserSkillProfile) vẫn được cộng ưu tiên như cũ.'
      ],
      note: 'Phiên không có `focusSkillIds` đi đúng đường cũ (chỉ một truy vấn bộ lọc thường).'
    })
  ]
};
