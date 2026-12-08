// Tác dụng: Luồng "Admin: ngân hàng câu hỏi" trên sơ đồ: trang /admin/question-bank thêm / sửa câu hỏi song ngữ, AI soạn
//   nháp, AI rà soát 5 tiêu chí, công bố (kiểm tra điều kiện) và cho nghỉ; mọi thao tác ghi có audit log.
import { FeatureFlowSpec } from '../../flow-types';
import { ai, apiClient, component, controller, hook, model, page, repository, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'admin-question-bank',
  title: 'Admin: ngân hàng câu hỏi',
  group: 'ADMIN',
  summary:
    'Ngân hàng câu hỏi là nguồn chính của câu hỏi phỏng vấn (AI chỉ cá nhân hoá hoặc dự phòng). Trang /admin/question-bank cho admin tạo câu hỏi song ngữ kèm ý chính (có trọng số) và câu hỏi nối tiếp, nhờ AI soạn nháp hàng loạt, nhờ AI rà soát chất lượng, rồi công bố. Vòng đời: DRAFT → (IN_REVIEW) → PUBLISHED → RETIRED. Chỉ câu PUBLISHED mới được chọn vào phiên. Phạm vi hiện tại: 3 vị trí Frontend / Backend / Tester-QA.',
  children: [
    page('Trang /admin/question-bank', 'pages/AdminQuestionBankPage.tsx', {
      does: 'Màn hình ngân hàng câu hỏi: bộ lọc, bảng câu hỏi có phân trang, nút thêm, nút "AI soạn nháp", và các hộp thoại sửa / báo cáo rà soát.',
      children: [
        component('Bộ lọc', 'features/AdminQuestionBank/components/QuestionBankFilterBar.tsx', {
          symbols: ['QuestionBankFilterBar'],
          does: 'Tìm theo nội dung; lọc theo vị trí, cấp độ, công nghệ, loại câu, trạng thái. Đổi lọc thì quay về trang 1.'
        }),
        component('Bảng câu hỏi', 'features/AdminQuestionBank/components/QuestionBankTable.tsx', {
          symbols: ['QuestionBankTable'],
          does: 'Bảng câu hỏi: mã, nội dung, loại, độ khó, nguồn (soạn tay / AI), trạng thái; nút Sửa, Rà soát AI, Công bố, Cho nghỉ tuỳ trạng thái.'
        }),
        component('Form thêm / sửa', 'features/AdminQuestionBank/components/QuestionBankFormModal.tsx', {
          symbols: ['QuestionBankFormModal'],
          does: 'Form đầy đủ một câu hỏi: nội dung vi / en, đáp án mẫu, vị trí / cấp độ / công nghệ / kỹ năng, loại, độ khó, ý chính (trọng số), câu nối tiếp (ngưỡng độ phủ).'
        }),
        component('AI soạn nháp', 'features/AdminQuestionBank/components/AiDraftModal.tsx', {
          symbols: ['AiDraftModal'],
          does: 'Hộp thoại chọn vị trí, cấp độ, các kỹ năng và số câu (mặc định 5) để AI soạn hàng loạt câu nháp.'
        }),
        component('Báo cáo rà soát', 'features/AdminQuestionBank/components/ReviewReportModal.tsx', {
          symbols: ['ReviewReportModal'],
          does: 'Hiện kết quả AI rà soát: khuyến nghị chung (có thể duyệt / cần sửa / nên từ chối) và kết quả từng tiêu chí, kèm lưu ý "đây chỉ là gợi ý".'
        }),
        hook('Tải danh sách', 'features/AdminQuestionBank/hooks/useQuestionBankList.ts', {
          symbols: ['useQuestionBankList'],
          does: 'Tải danh sách câu hỏi + phân trang theo bộ lọc.'
        }),
        hook('Thêm / sửa / duyệt / AI', 'features/AdminQuestionBank/hooks/useQuestionBankMutations.ts', {
          symbols: ['useQuestionBankMutations'],
          does: 'Gói các thao tác ghi (thêm, sửa, AI soạn, rà soát, công bố, cho nghỉ) qua một hàm `run` chung lo trạng thái đang xử lý và lỗi.',
          children: [
            apiClient('API ngân hàng câu hỏi', 'services/api/adminQuestionBankApi.ts', {
              symbols: ['list', 'create', 'update', 'aiDraft', 'review', 'publish', 'retire'],
              does: 'Bảy hàm gọi /admin/question-bank: danh sách, thêm, sửa, AI soạn nháp, rà soát, công bố, cho nghỉ.',
              children: [
                route('admin-question-bank.route.ts', '/admin/question-bank', 'POST', '/', {
                  does: 'Cửa vào thêm một câu hỏi soạn tay (chỉ ADMIN).',
                  children: [
                    validator('Kiểm tra câu hỏi', 'validators/question-bank.validator.ts', {
                      symbols: ['questionBankCreateSchema'],
                      does: 'Kiểm tra đủ nội dung song ngữ, vị trí / cấp độ, loại, độ khó 1–5, các ý chính và câu nối tiếp đúng khuôn.'
                    }),
                    controller('Thêm', 'controllers/admin-question-bank.controller.ts', {
                      symbols: ['create'],
                      does: 'Gọi `questionBankAdminService.create(body, adminId, requestId)`, trả 201 "Đã tạo câu hỏi (DRAFT)".'
                    })
                  ]
                }),
                route('admin-question-bank.route.ts', '/admin/question-bank', 'POST', '/ai-draft', {
                  does: 'Cửa vào nhờ AI soạn nhiều câu nháp cùng lúc.',
                  children: [
                    controller('AI soạn nháp', 'controllers/admin-question-bank.controller.ts', {
                      symbols: ['aiDraft'],
                      does: 'Nhận mã vị trí, mã cấp độ, mã kỹ năng, số câu; gọi `questionAuthoringService.draftWithAI`.',
                      children: [
                        service('Soạn nháp', 'services/question/QuestionAuthoringService.ts', {
                          symbols: ['draftWithAI'],
                          does: 'Kiểm tra vị trí / cấp độ / kỹ năng tồn tại, nhờ AI soạn câu, rồi lưu từng câu ở trạng thái DRAFT với nguồn `AI_DRAFT`.',
                          how: [
                            'Chuẩn hoá mã (viết hoa, bỏ trùng); không có kỹ năng nào → 400; vị trí / cấp độ không có → 404; mã kỹ năng lạ → 400.',
                            'Gọi `draftQuestionsSafely` chỉ với các mã kỹ năng hợp lệ.',
                            'Lưu các câu nháp kèm audit log; admin vẫn phải xem lại và công bố thủ công.'
                          ],
                          children: [
                            ai('Prompt soạn nháp', 'services/ai/question-draft-prompt.ts', {
                              symbols: ['draftQuestionsSafely', 'QUESTION_DRAFT_PROMPT_VERSION'],
                              does: 'Prompt yêu cầu AI viết đúng số câu, mỗi câu song ngữ có ý chính và câu nối tiếp; kiểm tra JSON, số câu và mã kỹ năng trước khi dùng.',
                              note: 'Sửa prompt thì tăng `QUESTION_DRAFT_PROMPT_VERSION` (hiện `QDRAFT-v1`).'
                            })
                          ]
                        })
                      ]
                    })
                  ]
                }),
                route('admin-question-bank.route.ts', '/admin/question-bank', 'POST', '/:id/review', {
                  does: 'Cửa vào nhờ AI rà soát chất lượng một câu nháp.',
                  children: [
                    controller('AI rà soát', 'controllers/admin-question-bank.controller.ts', {
                      symbols: ['review'],
                      does: 'Gọi `questionReviewService.reviewDraft(id)` và trả báo cáo rà soát.',
                      children: [
                        service('Rà soát 5 tiêu chí', 'services/question/QuestionReviewService.ts', {
                          symbols: ['reviewDraft'],
                          does: 'Chấm câu hỏi theo 5 tiêu chí rồi đưa khuyến nghị chung. AI chỉ lo 2 tiêu chí cần hiểu ngữ nghĩa, 3 tiêu chí còn lại kiểm bằng code.',
                          how: [
                            'SCOPE (đúng tầm vị trí / cấp độ) và CLARITY (rõ ràng): theo nhận định của AI.',
                            'SKILL_ALIGNMENT: câu có gắn kỹ năng phù hợp không. KEY_POINTS_WEIGHT: tổng trọng số ý chính có bằng 1.',
                            'DUPLICATE: tìm câu khác quá giống trong ngân hàng.',
                            'Tổng hợp: có lỗi mức BLOCKER → "nên từ chối"; có lỗi WARNING → "cần sửa trước khi duyệt"; không có → "có thể duyệt". AI lỗi thì chỉ dùng phần kiểm bằng code.'
                          ],
                          note: 'Báo cáo chỉ mang tính gợi ý; quyết định công bố vẫn là của admin.',
                          children: [
                            ai('Prompt rà soát', 'services/ai/question-review-prompt.ts', {
                              symbols: ['reviewQuestionWithAi', 'QUESTION_REVIEW_PROMPT_VERSION'],
                              does: 'Gửi nội dung câu hỏi, đáp án mẫu, vị trí, cấp độ cho AI để nhận xét phạm vi và độ rõ ràng; lỗi bất kỳ thì trả `null`.',
                              note: 'Sửa prompt thì tăng `QUESTION_REVIEW_PROMPT_VERSION` (hiện `QREVIEW-v1`).'
                            })
                          ]
                        })
                      ]
                    })
                  ]
                }),
                route('admin-question-bank.route.ts', '/admin/question-bank', 'POST', '/:id/publish', {
                  does: 'Cửa vào công bố một câu hỏi để nó được chọn vào các phiên phỏng vấn.',
                  children: [
                    controller('Công bố', 'controllers/admin-question-bank.controller.ts', {
                      symbols: ['publish'],
                      does: 'Gọi `questionBankAdminService.publish(id, adminId, requestId)`.'
                    })
                  ]
                }),
                route('admin-question-bank.route.ts', '/admin/question-bank', 'POST', '/:id/retire', {
                  does: 'Cửa vào cho một câu hỏi "nghỉ hưu" (không chọn vào phiên mới nữa).',
                  children: [
                    controller('Cho nghỉ', 'controllers/admin-question-bank.controller.ts', {
                      symbols: ['retire'],
                      does: 'Gọi `questionBankAdminService.retire(id, adminId, requestId)`.'
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    }),
    service('CRUD / công bố / cho nghỉ', 'services/question/QuestionBankAdminService.ts', {
      symbols: ['create', 'update', 'publish', 'retire', 'assertPublishInvariants'],
      does: 'Quy tắc vòng đời câu hỏi: tạo luôn là DRAFT, chỉ sửa được khi chưa công bố, công bố phải đạt điều kiện, cho nghỉ là cuối; mọi thao tác ghi kèm audit log.',
      how: [
        '`create`: sinh mã nếu không nhập, nguồn `CURATED`, trạng thái DRAFT, phiên bản 1.',
        '`update`: câu PUBLISHED / RETIRED không sửa được (409): muốn đổi nội dung đã công bố thì cho nghỉ và tạo câu mới.',
        '`publish` + `assertPublishInvariants`: tổng trọng số ý chính phải bằng 1.0 và phải có ≥ 2 câu nối tiếp; câu đã nghỉ không công bố lại được.',
        '`retire`: chuyển RETIRED.'
      ],
      note: 'Không sửa câu đã công bố để kết quả các phiên cũ vẫn khớp với đúng nội dung câu hỏi đã hỏi.',
      children: [
        repository('Repo câu hỏi', 'repositories/question-bank-item.repository.ts', {
          symbols: ['QuestionBankItemRepository'],
          does: 'Đọc / ghi collection câu hỏi: tìm theo mã, theo trạng thái, và lấy câu PUBLISHED cho bộ chọn câu hỏi.'
        }),
        model('Câu hỏi ngân hàng', 'models/question-bank-item.model.ts', {
          does: 'Collection câu hỏi: mã, nội dung vi / en, đáp án mẫu, vị trí / cấp độ / công nghệ / kỹ năng, loại, độ khó, ý chính, câu nối tiếp, nguồn, trạng thái.'
        })
      ]
    })
  ]
};
