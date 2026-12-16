// Tác dụng: Luồng "Báo cáo độ phù hợp CV ↔ JD" trên sơ đồ: giao diện báo cáo, tạo đánh giá (chấm điểm 0 token,
//   phân loại lỗ hổng, lint CV), xem, xác nhận đã đọc, xác nhận có / không có kỹ năng và so sánh với lần trước.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, component, controller, group, hook, model, page, repository, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'fit-report',
  title: 'Báo cáo độ phù hợp CV ↔ JD',
  group: 'USER',
  summary:
    'Trang /fit/:id (bước cuối của "Đối chiếu CV & JD"): so CV với từng yêu cầu của JD để ra điểm 0–100, mức (STRONG / MODERATE / STRETCH / MISMATCH), các lỗ hổng kèm hành động sửa CV, lỗi chất lượng CV (11 luật) và chế độ luyện tập nên chọn. Toàn bộ phép chấm là code thuần, không gọi AI (0 token).',
  children: [
    group(
      'Giao diện',
      [
        page('Trang báo cáo /fit/:id', 'pages/FitReportPage.tsx', {
          symbols: ['FitReportPage'],
          does: 'Trang báo cáo theo id trên URL: mở ngay sau stepper /fit, hoặc từ danh sách "CV theo JD đã soạn".',
          how: [
            'Breadcrumb: Trang chủ / Đối chiếu CV & JD (/fit) / Báo cáo độ phù hợp.',
            'Nút "Luyện phỏng vấn": chưa xác nhận đọc thì gọi `acknowledge` trước, rồi chuyển sang /setup.'
          ],
          children: [
            hook('Tải báo cáo, xác nhận', 'features/FitReport/useFitReport.ts', {
              symbols: ['useFitReport'],
              does: 'Tải báo cáo theo id cùng JD tương ứng (để có tên yêu cầu), và cung cấp hàm xác nhận đã đọc.',
              how: [
                'Gọi song song `fitApi.getById(id)` và `intakeApi.listJobProfiles()`, rồi tìm JD có id trùng `jobProfileId` của báo cáo.',
                'Lỗi thì hiện thông báo "Không thể tải báo cáo độ phù hợp".'
              ]
            }),
            component('Hiển thị báo cáo', 'features/FitReport/FitReportView.tsx', {
              symbols: ['FitReportView'],
              does: 'Vẽ toàn bộ báo cáo: điểm và mức, yêu cầu đạt / một phần / thiếu, 3 lỗ hổng nên sửa trước, gợi ý sửa CV, so sánh với lần trước.',
              how: [
                'Dùng `buildFitSummary` để gom dữ liệu thành các nhóm dễ đọc.',
                'Nếu trang cha không truyền hàm cập nhật thì tự giữ bản báo cáo mới nhất sau khi người dùng xác nhận kỹ năng.',
                'Có cảnh báo khi CV / JD được bóc tách bằng chế độ dự phòng (độ chính xác thấp hơn).'
              ],
              children: [
                component('Gom nhóm yêu cầu, chọn 3 gap ưu tiên', 'features/FitReport/fitSummary.ts', {
                  symbols: ['buildFitSummary'],
                  does: 'Hàm thuần: ghép từng dòng chấm điểm với tên yêu cầu trong JD, chia nhóm theo trạng thái, xếp MUST trước, chọn tối đa 3 lỗ hổng nên sửa trước.'
                }),
                component('Gợi ý sửa CV', 'features/FitReport/CvImprovementPanel.tsx', {
                  symbols: ['CvImprovementPanel'],
                  does: 'Liệt kê từng hành động sửa CV cho mỗi lỗ hổng; với hành động cần xác nhận thì hỏi "Bạn có kỹ năng này không?", có nút nhờ AI gợi ý câu viết lại.',
                  how: [
                    'Lấy `gapActions` của báo cáo (lọc theo một yêu cầu nếu được truyền `requirementId`).',
                    'Trả lời Có / Không gọi API confirmations → báo cáo được tính lại hành động.',
                    'Nút gợi ý viết lại gọi API rewrite-suggestions (xem chức năng "CV theo JD").'
                  ]
                }),
                component('So sánh hai lần chấm', 'features/FitReport/FitComparisonPanel.tsx', {
                  symbols: ['FitComparisonPanel'],
                  does: 'Nếu cùng JD đã từng được chấm trước đó (VD: sau khi sửa CV và tải lại), hiện điểm trước / sau và yêu cầu nào tốt lên, tệ đi.',
                  note: 'Lỗi khi tải so sánh thì chỉ ẩn khối này, báo cáo vẫn dùng bình thường.'
                })
              ]
            })
          ]
        })
      ],
      { does: 'Phần người dùng nhìn thấy: báo cáo ở trang /fit/:id (trang /setup không hiện báo cáo).' }
    ),
    group(
      'Tạo đánh giá',
      [
        apiClient('Gọi API Fit', 'services/api/fitApi.ts', {
          symbols: ['create', 'getById'],
          does: '`create` gửi POST /fit-assessments với id CV và id JD; `getById` lấy một báo cáo đã có.',
          children: [
            route('fit.route.ts', '/fit-assessments', 'POST', '/', {
              does: 'Cửa vào tạo đánh giá độ phù hợp (bắt buộc đăng nhập).',
              children: [
                validator('Kiểm tra body', 'validators/fit.validator.ts', {
                  symbols: ['createFitAssessmentSchema'],
                  does: 'Body phải có đúng hai trường `candidateProfileId` và `jobProfileId` là ObjectId hợp lệ.'
                }),
                controller('Tạo đánh giá', 'controllers/fit.controller.ts', {
                  symbols: ['create'],
                  does: 'Gọi `fitAssessmentService.assess`, rồi đọc lại bản ghi kèm tên kỹ năng để trả 201.',
                  note: 'Phải đọc lại qua `findOwned` vì khi trúng cache, service trả bản ghi thô chưa có tên kỹ năng.',
                  children: [
                    service('Điều phối chấm Fit', 'services/fit/FitAssessmentService.ts', {
                      symbols: ['assess', 'loadInputs', 'buildContext', 'ENGINE_VERSION', 'listedOnlySkillIds'],
                      does: 'Gom đầu vào (CV, JD, bộ trọng số), tra cache, gọi bộ chấm, phân loại lỗ hổng, lint CV, rồi lưu thành một `FitAssessment`.',
                      how: [
                        '`loadInputs`: lấy CV và JD đang ACTIVE của chính người dùng + `FitPolicy` đang công bố; thiếu → 404 / 500.',
                        'Tính `inputsHash` = sha256(hash CV + hash JD + phiên bản policy + `ENGINE_VERSION`), hash mỗi bên là `editHash` (đã sửa) hoặc `sourceHash`; đã có đánh giá cùng hash → trả luôn.',
                        '`buildContext`: dựng đồ thị kỹ năng (cha / liên quan) và đổi CV, JD sang dạng đầu vào của `FitEngine`; yêu cầu không phải kỹ năng đi qua `RequirementEvidenceMatcher`.',
                        '`listedOnlySkillIds` (F-05): đánh dấu kỹ năng chỉ được liệt kê (không có trong kinh nghiệm, dự án, học vấn, chứng chỉ) để `FitEngine` tính giảm.',
                        'Chạy `compute` → `classifyGaps` → `CvQualityLinter`, dựng kế hoạch học, ghi lại đánh giá trước đó của cùng JD (`previousAssessmentId`) để so sánh.'
                      ],
                      note: 'Cache theo `inputsHash`, nên đổi logic chấm thì PHẢI tăng `ENGINE_VERSION` (hiện `FIT-v2.4`), nếu không người dùng vẫn thấy kết quả cũ.',
                      children: [
                        repository('Bộ trọng số đang công bố', 'repositories/fit-policy.repository.ts', {
                          symbols: ['findPublished'],
                          does: 'Lấy `FitPolicy` trạng thái PUBLISHED có phiên bản cao nhất: trọng số nhóm, ngưỡng band, hệ số khớp… do admin chỉnh.'
                        }),
                        repository('Tra cache theo inputsHash', 'repositories/fit-assessment.repository.ts', {
                          symbols: ['findByUserAndInputsHash'],
                          does: 'Tìm đánh giá đã có của người dùng với cùng `inputsHash` (cùng CV, JD, policy, phiên bản bộ chấm).'
                        }),
                        service('Chấm điểm thuần (0 token)', 'services/fit/FitEngine.ts', {
                          symbols: ['compute'],
                          does: 'Hàm thuần chấm từng yêu cầu của JD theo CV, ra điểm 0–100, mức (band) và chế độ luyện tập gợi ý. Cùng đầu vào luôn ra cùng kết quả.',
                          how: [
                            'Mỗi yêu cầu kỹ năng: tìm kỹ năng CV khớp tốt nhất — EXACT (đúng kỹ năng), HIERARCHY (cha / con trong cây), RELATED (liên quan).',
                            'FITAND-1: yêu cầu nhiều kỹ năng kiểu "và" (`skillMatch: ALL`, "JavaScript và ReactJS") chấm từng kỹ năng rồi lấy trung bình, mục báo cáo chỉ vào kỹ năng yếu nhất (`targetSkillId`); kiểu "hoặc" ("Redux hoặc Zustand") lấy kỹ năng khớp tốt nhất như cũ.',
                            'Độ khớp m = hệ số kiểu khớp × hệ số bằng chứng × độ mới (năm dùng gần nhất) × đủ số năm × (0.5 + 0.5 × độ mạnh). m ≥ 0.8 là MET, ≥ 0.5 PARTIAL, > 0 WEAK_EVIDENCE, 0 là MISSING.',
                            'F-05: kỹ năng chỉ được liệt kê ở mục Kỹ năng thì m × 0.5, tối đa 0.49 (nên tối đa WEAK_EVIDENCE, lý do `LISTED_ONLY`). Nhồi tên kỹ năng không còn được điểm như dùng thật.',
                            'Điểm = (trọng số MUST × độ phủ MUST + trọng số NICE × độ phủ NICE + trọng số domain × khớp lĩnh vực) × hệ số cấp độ + điểm cộng PLUS, tối đa 100. JD không có MUST nào tính được thì độ phủ MUST lấy bằng độ phủ NICE (F-17.1), và ngược lại, không có NICE thì NICE lấy bằng độ phủ MUST (FITNICE-1); nhóm rỗng không còn tính là phủ đủ.',
                            'Band theo ngưỡng của policy; thiếu hẳn một MUST nặng ký (hoặc MUST đó chỉ được liệt kê, F-05) thì hạ band một bậc.',
                            'Chế độ: MISMATCH → CALIBRATED; STRETCH hoặc chưa đạt một nửa số MUST → GAP_FOCUSED; còn lại → TARGET.'
                          ],
                          children: [
                            service('Bằng chứng cho yêu cầu không phải kỹ năng', 'services/fit/RequirementEvidenceMatcher.ts', {
                              symbols: ['matchNonSkillRequirement', 'computeDomainMatch'],
                              does: 'Chấm yêu cầu không phải kỹ năng (số năm, ngoại ngữ, bằng cấp, lĩnh vực) bằng bằng chứng trong CV; không có bằng chứng thì ghi "không kiểm chứng được".',
                              how: [
                                'Phân loại theo `category`: EXPERIENCE so số năm, LANGUAGE / EDUCATION tìm trong CV, TECH / OTHER tìm cụm từ.',
                                'Kỹ năng mềm (SOFT) luôn là UNVERIFIABLE, không cộng không trừ điểm.',
                                '`computeDomainMatch`: 1 nếu CV có lĩnh vực JD cần, 0 nếu CV có lĩnh vực khác, 0.5 nếu CV không nói gì, null nếu JD không đòi.'
                              ],
                              note: 'Nguyên tắc: không đoán. Không có đường đi tới bằng chứng thì không chấm 0 mà ghi UNVERIFIABLE.'
                            }),
                            service('Yêu cầu "và" hay "hoặc"', 'services/fit/requirement-skill-match.ts', {
                              symbols: ['requirementSkillMatch'],
                              does: 'Đọc câu gốc của yêu cầu JD để biết các kỹ năng trong đó là cần cả (ALL) hay chỉ cần một (ANY). Không tốn token.',
                              how: [
                                'Có "hoặc", "or", "một trong", "ít nhất một", "một framework / ngôn ngữ…" hoặc dấu "/" giữa hai kỹ năng (trừ HTML/CSS, CI/CD…) → ANY.',
                                'Còn lại → ALL. Câu gốc rỗng (hồ sơ cũ) → ANY như trước.',
                                '`FitAssessmentService.buildContext` gắn kết quả vào yêu cầu. Kỹ năng mềm lẫn trong yêu cầu "và" (Teamwork, Mentoring) thành `optionalSkillIds`: CV có thì được tính, thiếu thì không bị trừ.'
                              ],
                              note: 'Vì sao: AI bóc "JavaScript và ReactJS" thành một yêu cầu hai kỹ năng; trước đây CV dùng Vue (có JavaScript, không có React) vẫn đạt yêu cầu đó.'
                            })
                          ]
                        }),
                        service('Phân loại lỗ hổng → hành động', 'services/fit/GapClassifier.ts', {
                          symbols: ['classifyGaps'],
                          does: 'Với mỗi yêu cầu chưa đạt, quyết định nên làm gì với CV và ước tính điểm tăng thêm nếu làm.',
                          how: [
                            'SURFACE: có kỹ năng nhưng chưa thể hiện rõ → đưa lên CV. RENAME: CV ghi kỹ năng cha / con → ghi đúng tên JD dùng.',
                            'CONFIRM: không chắc người dùng có kỹ năng không → hỏi; trả lời "Có" thành SURFACE, "Không" thành LEARN (cần học thật).',
                            'QUANTIFY: tối đa 3 gạch đầu dòng thiếu con số cụ thể.',
                            'Ước tính điểm tăng bằng cách chấm lại với yêu cầu đó coi như đã đạt.',
                            'Kỹ năng đích của hành động: yêu cầu "và" lấy kỹ năng yếu nhất (`targetSkillId`, FITAND-1); yêu cầu "hoặc" lấy kỹ năng đã khớp, không có thì kỹ năng đầu danh sách.'
                          ],
                          note: 'Nguyên tắc trung thực: thiếu số năm hay chỉ có kỹ năng liên quan là sự thật, sửa câu chữ không xoá được, nên phải hỏi xác nhận chứ không gợi ý "viết thêm".'
                        }),
                        service('Lint chất lượng CV', 'services/fit/CvQualityLinter.ts', {
                          symbols: ['CvQualityLinter'],
                          does: 'Chạy các luật kiểm tra chất lượng CV đang bật; mỗi lỗi trừ điểm theo mức nghiêm trọng, ra điểm chất lượng CV (100 − tổng phạt).',
                          children: [
                            service('Danh sách 11 luật cv-r01..r11', 'services/fit/rules/index.ts', {
                              symbols: ['CV_LINT_RULES'],
                              does: 'Bảng tra mã luật → hàm kiểm tra: thiếu mục kỹ năng, kỹ năng không được chứng minh, gạch đầu dòng thiếu số liệu, thiếu kỹ năng MUST…',
                              how: [
                                'R01 thiếu mục kỹ năng · R02 kỹ năng chỉ liệt kê, không có trong kinh nghiệm / dự án · R03 thiếu số liệu.',
                                'R04 kỹ năng MUST không có ở mục kỹ năng · R05 ghi tên kỹ năng khác JD · R06 khoảng trống thời gian không giải thích.',
                                'R07 thiếu link portfolio · R08 file không có lớp chữ · R09 thiếu số năm cho kỹ năng bắt buộc · R10 quá dài so với kinh nghiệm · R11 thiếu phần lớn MUST.'
                              ],
                              note: 'Admin bật / tắt từng luật trong Fit policy.'
                            })
                          ]
                        }),
                        model('Kết quả đánh giá', 'models/fit-assessment.model.ts', {
                          does: 'Collection `FitAssessment`: điểm, band, chi tiết từng yêu cầu, lỗ hổng + hành động, lỗi CV, kế hoạch học, xác nhận, bản nháp CV theo JD.'
                        })
                      ]
                    })
                  ]
                })
              ]
            }),
            route('fit.route.ts', '/fit-assessments', 'GET', '/:id', {
              does: 'Cửa vào xem một báo cáo theo id.',
              children: [
                controller('Xem đánh giá', 'controllers/fit.controller.ts', {
                  symbols: ['getById'],
                  does: 'Lấy báo cáo của chính người dùng; không có hoặc của người khác → 404.',
                  children: [
                    repository('Chỉ lấy bản của chủ sở hữu', 'repositories/fit-assessment.repository.ts', {
                      symbols: ['findOwned'],
                      does: 'Tìm theo `_id` + `userId` (không lấy được báo cáo người khác) và gắn sẵn tên kỹ năng cho mọi chỗ cần hiển thị.'
                    })
                  ]
                })
              ]
            })
          ]
        })
      ],
      { does: 'Từ một cặp CV + JD ra một báo cáo `FitAssessment` đầy đủ, không tốn token AI.' }
    ),
    group(
      'Xác nhận & so sánh',
      [
        route('fit.route.ts', '/fit-assessments', 'POST', '/:id/acknowledge', {
          does: 'Cửa vào "tôi đã đọc báo cáo": trang /fit/:id gọi khi người dùng bấm "Luyện phỏng vấn" để sang /setup.',
          children: [
            controller('Xác nhận đã xem', 'controllers/fit.controller.ts', {
              symbols: ['acknowledge'],
              does: 'Gọi service ghi mốc đã đọc rồi trả báo cáo kèm tên kỹ năng.',
              children: [
                service('Ghi acknowledgedAt', 'services/fit/FitAssessmentService.ts', {
                  symbols: ['acknowledge'],
                  does: 'Kiểm tra báo cáo thuộc người dùng rồi đặt `acknowledgedAt` = thời điểm hiện tại.',
                  note: 'Server vẫn có cổng kiểm tra trường này khi tạo phiên có `fitAssessmentId` (`assertFitAssessmentAcknowledged`), nhưng từ 08/12/2026 trang /setup không hiện báo cáo nên luôn gửi `skipFitReport: true` để bỏ qua cổng đó.'
                })
              ]
            })
          ]
        }),
        route('fit.route.ts', '/fit-assessments', 'POST', '/:id/confirmations', {
          does: 'Cửa vào trả lời câu hỏi "bạn có kỹ năng X không?" cho một yêu cầu trong báo cáo.',
          children: [
            controller('Xác nhận có kỹ năng', 'controllers/fit.controller.ts', {
              symbols: ['confirmRequirement'],
              does: 'Nhận `{ requirementId, answer: HAVE | NOT_HAVE }`, gọi `cvTailoringService.confirm` và trả báo cáo mới.',
              children: [
                service('Ghi xác nhận, chấm lại', 'services/fit/CvTailoringService.ts', {
                  symbols: ['confirm'],
                  does: 'Lưu câu trả lời (thay câu trả lời cũ của cùng yêu cầu) và tính lại danh sách hành động sửa CV theo câu trả lời mới.',
                  how: [
                    'Yêu cầu không có trong báo cáo → 404 `REQUIREMENT_NOT_FOUND`.',
                    'Dựng lại ngữ cảnh chấm, chạy `compute` rồi `gapActionsFor` với các xác nhận mới.',
                    'Chỉ cập nhật `confirmations` và `gapActions`; điểm số của báo cáo không đổi.'
                  ]
                })
              ]
            })
          ]
        }),
        route('fit.route.ts', '/fit-assessments', 'GET', '/:id/compare', {
          does: 'Cửa vào so sánh báo cáo này với báo cáo trước đó của cùng JD.',
          children: [
            controller('So sánh', 'controllers/fit.controller.ts', {
              symbols: ['compare'],
              does: 'Gọi `cvTailoringService.compare`; không có lần trước thì trả `null`.',
              children: [
                service('So với lần chấm trước', 'services/fit/CvTailoringService.ts', {
                  symbols: ['compare'],
                  does: 'Lấy báo cáo trước (`previousAssessmentId`) và tên các yêu cầu trong JD, rồi nhờ `compareAssessments` tính chênh lệch.',
                  children: [
                    service('Tính chênh lệch', 'services/fit/FitComparison.ts', {
                      symbols: ['compareAssessments'],
                      does: 'Hàm thuần: so từng yêu cầu trước / sau, gắn nhãn tốt lên / tệ đi / không đổi, xếp các thay đổi lên đầu, kèm điểm hai lần.'
                    })
                  ]
                })
              ]
            })
          ]
        })
      ],
      { does: 'Sau khi có báo cáo: xác nhận đã đọc, trả lời có / không có kỹ năng, và so với lần chấm trước.' }
    )
  ]
};
