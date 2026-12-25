// Tác dụng: Luồng "Đối chiếu CV ↔ JD" trên sơ đồ: màn hình một trang /fit/:id, tạo đánh giá (chấm điểm 0 token,
//   phân loại lỗ hổng, lint CV), xem, xác nhận đã đọc, xác nhận có / không có kỹ năng và so sánh với lần trước.
import { FeatureFlowSpec } from '../../flow-types';
import { ai, apiClient, component, controller, group, model, page, repository, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'fit-report',
  title: 'Đối chiếu CV ↔ JD (màn hình /fit/:id)',
  group: 'USER',
  summary:
    'Màn hình /fit/:id (bước cuối của "Đối chiếu CV & JD"): so CV với từng yêu cầu của JD để ra điểm 0–100, mức (STRONG / MODERATE / STRETCH / MISMATCH), các lỗ hổng kèm hành động sửa CV, lỗi chất lượng CV (11 luật) và chế độ luyện tập nên chọn. Mặc định toàn bộ phép chấm là code thuần, không gọi AI (0 token); người phán AI từng yêu cầu (FITJ-3) có sẵn nhưng đang tắt (FIT_JUDGE_ENABLED).',
  children: [
    group(
      'Giao diện',
      [
        page('Màn hình đối chiếu /fit/:id', 'pages/CvJdWorkspacePage.tsx', {
          symbols: ['CvJdWorkspacePage'],
          does: 'Một màn hình duy nhất (MATCH-2): thanh điểm ở trên, danh sách yêu cầu JD bên trái, CV đang soạn bên phải, sửa xong thấy điểm đổi ngay.',
          how: [
            'Mở ngay sau stepper /fit, hoặc từ danh sách "CV theo JD đã soạn"; đường cũ /fit/:id/cv tự chuyển về đây.',
            'Dữ liệu lấy qua `useTailoredCv(id)` (bản nháp, gợi ý, điểm ước tính, báo cáo Fit, JD) rồi `buildRequirementRows` dựng danh sách.',
            'Bấm một dòng yêu cầu thì cuộn CV tới mục liên quan và tô sáng 2,5 giây (`focusTarget`); `?req=<id>` mở sẵn dòng đó.',
            '"Áp dụng vào CV" gọi `applySuggestion` (`placeAll`) đưa câu gợi ý vào đúng kinh nghiệm / dự án (thay câu gốc nếu AI viết lại câu đó), thành câu đề xuất chờ Giữ / Bỏ, rồi tô sáng chỗ vừa chèn.',
            '"✨ Gợi ý sửa tất cả": gửi các dòng SUGGEST cho `useTailoredCv.suggestAll`, rồi đưa đúng các câu AI vừa viết (`aiKeys`) vào CV một lượt; dòng AI không viết được giữ câu mẫu.',
            'Trang giữ id dòng đang mở (`defaultOpenId` một lần khi vào trang): bấm "Đề xuất cho …" trong CV thì mở dòng đó và cuộn danh sách tới.',
            'Nút "Luyện phỏng vấn": chưa xác nhận đọc thì gọi `acknowledge`, lưu nốt bản nháp, rồi mở `/setup?fit=<id>` (vào thẳng bước chọn chế độ với JD + CV này).'
          ],
          note: 'Thay hai trang cũ (báo cáo /fit/:id và trình soạn /fit/:id/cv) vì người dùng phải đi qua lại giữa hai trang, cùng một yêu cầu hiện ở hai chỗ.',
          children: [
            component('Thanh điểm', 'features/CvJdWorkspace/MatchHeader.tsx', {
              symbols: ['MatchHeader'],
              does: 'Thanh dính trên cùng: điểm khớp /100, thanh tiến độ tới mốc mục tiêu, "CV đã thể hiện x/y yêu cầu", trạng thái lưu, nút DOCX / PDF / Luyện phỏng vấn.',
              how: [
                'Điểm là `projection.score` server tính lại sau mỗi lần lưu (0 token); phần xám là điểm CV gốc, vạch đen là mốc mục tiêu.',
                'Mốc mục tiêu = `projection.targetScore` = ngưỡng STRONG của Fit policy (không viết cứng trong giao diện).'
              ]
            }),
            component('Nút "Gợi ý sửa tất cả"', 'features/CvJdWorkspace/SuggestAllBar.tsx', {
              symbols: ['SuggestAllBar'],
              does: 'Một nút trên danh sách yêu cầu: AI viết lại một lần cho mọi dòng "Có gợi ý sửa", rồi báo đã đưa bao nhiêu câu vào CV.',
              how: ['Lời giải thích dưới nút: chỉ dùng thông tin có trong CV, tốn 1 lượt hạn mức tải JD/CV mỗi ngày.'],
              note: 'Ẩn khi không còn dòng SUGGEST. Lỗi (AI hỏng, hết lượt) hiện ở khung lỗi chung của trang.'
            }),
            component('Danh sách yêu cầu JD', 'features/CvJdWorkspace/RequirementList.tsx', {
              symbols: ['RequirementList'],
              does: 'Mỗi yêu cầu một dòng có chấm màu (xanh có, cam chưa rõ, đỏ thiếu, xám kỹ năng mềm); mở một dòng thì thấy đúng một việc cần làm tiếp.',
              how: [
                'Chỉ mở một dòng một lúc (trang giữ id dòng mở); mặc định mở dòng `?req=` hoặc dòng đầu tiên còn việc.',
                'Hỏi "bạn có kỹ năng này chưa?" (Có / Chưa) nằm ngay trong dòng, không còn tab xác nhận riêng.',
                'Dòng có câu gợi ý: "Áp dụng vào CV", "AI viết lại", "Viết lại từ câu của tôi"; dòng còn [..] nhắc điền thông tin thật.',
                'FITJ-3: yêu cầu có phán quyết của người phán AI thì dòng mở ra hiện mức, câu trích "Bằng chứng trong CV" và lý do (lý do chỉ có tiếng Việt).'
              ],
              children: [
                component('Dựng dòng yêu cầu', 'features/CvJdWorkspace/requirementRows.ts', {
                  symbols: ['buildRequirementRows', 'defaultOpenId'],
                  does: 'Hàm thuần: ghép kết quả chấm, việc của Fit và câu gợi ý thành mỗi yêu cầu một dòng có màu và một bước tiếp theo, rồi xếp việc cần làm lên trước.',
                  how: [
                    'Bước: ASK (hỏi có / chưa) → SUGGEST / FILL / REVIEW (chờ Giữ) / CHECKING (câu gợi ý) → MANUAL (tự viết rõ) → LEARN (nên học) → SOFT → DONE.',
                    'Server đã tính yêu cầu là đạt (`appliedRequirementIds`) thì dòng thành xanh "đã sửa trong bản này".',
                    'Đếm "x/y yêu cầu" không tính kỹ năng mềm vì CV không kiểm được.'
                  ]
                }),
                component('Trạng thái từng câu gợi ý', 'features/TailoredCv/taskStatus.ts', {
                  symbols: ['taskStatus', 'isScorable', 'targetBullets', 'isDoneStatus'],
                  does: 'Hàm thuần: câu gợi ý đã được server tính điểm, còn chỗ [...] chưa điền, đang lưu, hay chưa làm.',
                  how: [
                    'Điểm chỉ lấy từ server (`projection.appliedRequirementIds`); hàm này không tự cộng điểm.',
                    'Câu còn [..] bị server bỏ qua (cùng biểu thức PLACEHOLDER), nên dòng nhắc "điền thông tin thật thì mới được tính".',
                    'QUANTIFY không đổi điểm: coi là xong khi mục đích đã có số liệu.'
                  ]
                })
              ]
            }),
            component('Mục phụ thu gọn', 'features/CvJdWorkspace/WorkspaceExtras.tsx', {
              symbols: ['WorkspaceExtras'],
              does: 'Các khối thu gọn dưới danh sách: lỗi trình bày CV, điểm nên chuẩn bị khi phỏng vấn, công việc trong JD, so sánh với lần chấm trước.',
              children: [
                component('So sánh hai lần chấm', 'features/CvJdWorkspace/FitComparisonPanel.tsx', {
                  symbols: ['FitComparisonPanel'],
                  does: 'Nếu cùng JD đã từng được chấm trước đó (VD: sau khi sửa CV và tải lại), hiện điểm trước / sau và yêu cầu nào tốt lên, tệ đi.',
                  note: 'Lỗi khi tải so sánh thì chỉ ẩn khối này, màn hình vẫn dùng bình thường.'
                })
              ]
            })
          ]
        })
      ],
      { does: 'Phần người dùng nhìn thấy: màn hình đối chiếu /fit/:id (trang /setup không hiện kết quả này).' }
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
                      symbols: ['assess', 'loadInputs', 'buildContext', 'ENGINE_VERSION', 'listedOnlySkillIds', 'judgeCacheKey'],
                      does: 'Gom đầu vào (CV, JD, bộ trọng số), tra cache, gọi bộ chấm, phân loại lỗ hổng, lint CV, rồi lưu thành một `FitAssessment`.',
                      how: [
                        '`loadInputs`: lấy CV và JD đang ACTIVE của chính người dùng + `FitPolicy` đang công bố; thiếu → 404 / 500.',
                        'Tính `inputsHash` = sha256(hash CV + hash JD + phiên bản policy + `ENGINE_VERSION` + khoá người phán), hash mỗi bên là `editHash` (đã sửa) hoặc `sourceHash`; khoá người phán là `NOJUDGE` hoặc phiên bản prompt + model + nhiệt độ; đã có đánh giá cùng hash → trả luôn.',
                        '`buildContext`: dựng đồ thị kỹ năng (cha / liên quan; đi ngược lên cha có chặn vòng, dữ liệu lỗi không làm treo) và đổi CV, JD sang dạng đầu vào của `FitEngine`; yêu cầu không phải kỹ năng đi qua `RequirementEvidenceMatcher`.',
                        '`listedOnlySkillIds` (F-05): đánh dấu kỹ năng chỉ được liệt kê (không có trong kinh nghiệm, dự án, học vấn, chứng chỉ) để `FitEngine` tính giảm.',
                        'Người phán (nếu bật) chạy sau `buildContext`; phán quyết gắn vào yêu cầu bằng `applyJudgments` rồi mới `compute` → `classifyGaps` → `CvQualityLinter`, dựng kế hoạch học, ghi lại đánh giá trước đó của cùng JD (`previousAssessmentId`) để so sánh.',
                        'Lưu kèm `requirementJudgments` (mức, câu trích, lý do) và `judge` (AI / FALLBACK / OFF + mã lý do).'
                      ],
                      note: 'Cache theo `inputsHash`, nên đổi logic chấm thì PHẢI tăng `ENGINE_VERSION` (hiện `FIT-v3.0`), nếu không người dùng vẫn thấy kết quả cũ.',
                      children: [
                        repository('Bộ trọng số đang công bố', 'repositories/fit-policy.repository.ts', {
                          symbols: ['findPublished'],
                          does: 'Lấy `FitPolicy` trạng thái PUBLISHED có phiên bản cao nhất: trọng số nhóm, ngưỡng band, hệ số khớp… do admin chỉnh.'
                        }),
                        repository('Tra cache theo inputsHash', 'repositories/fit-assessment.repository.ts', {
                          symbols: ['findByUserAndInputsHash'],
                          does: 'Tìm đánh giá đã có của người dùng với cùng `inputsHash` (cùng CV, JD, policy, phiên bản bộ chấm).'
                        }),
                        service('Người phán từng yêu cầu (FITJ-3)', 'services/fit/FitRequirementJudge.ts', {
                          symbols: ['judge', 'cacheKey', 'FIT_JUDGE_RUNS'],
                          does: 'AI đọc hồ sơ CV đã bóc tách và cho mỗi yêu cầu JD một mức (đủ / một phần / tương đương / không có) kèm câu trích từ CV. Mặc định tắt.',
                          how: [
                            'Không phán (mode OFF) khi `FIT_JUDGE_ENABLED=false`, CV hoặc JD bóc tách LEXICAL, hoặc JD chỉ còn kỹ năng mềm (kỹ năng mềm không gửi).',
                            'Gọi AI 3 lần song song cùng một prompt; dưới 2 lần đạt hoặc cầu dao `fitJudge` mở → FALLBACK, mọi yêu cầu dùng công thức.',
                            'Log chỉ có số lần gọi, số yêu cầu được phán, thời gian, mã lỗi; không log câu trích hay lý do.'
                          ],
                          note: 'Tắt vì đo 23/12/2026: với trọng số Fit policy hiện tại, bật người phán làm điểm lệch người chấm nhiều hơn (MAE 8,4 → 10,8–11,0). Bật lại sau khi học trọng số (FITJ-5).',
                          children: [
                            service('Dựng CV, kiểm câu trích, lấy trung vị', 'services/fit/requirement-judgment.ts', {
                              symbols: ['renderCvForJudge', 'locateQuote', 'combineJudgeRuns', 'applyJudgments'],
                              does: 'Hàm thuần: đổi hồ sơ CV thành các mục có nhãn, kiểm câu trích AI đưa có thật trong CV, gộp 3 lần gọi thành một phán quyết mỗi yêu cầu.',
                              how: [
                                'Mục CV: tổng quan, kỹ năng, từng kinh nghiệm (chức danh, thời gian, gạch đầu dòng), dự án, học vấn, chứng chỉ, ngoại ngữ; không gửi bản tóm tắt của AI.',
                                'Phán quyết DU / MOT_PHAN / CHUYEN_DOI mà câu trích không tìm thấy trong CV thì bỏ; cần ít nhất 2 phiếu hợp lệ, lấy trung vị (chẵn thì lấy mức thấp hơn).',
                                'Mọi câu trích ở mức đó đều thuộc mục Kỹ năng → `listedOnly`: chỉ tính một phần như F-05.'
                              ]
                            }),
                            ai('Prompt người phán', 'services/ai/fit-judge-prompt.ts', {
                              symbols: ['fitJudgePrompt', 'validateFitJudge', 'judgeFitOnce', 'FIT_JUDGE_PROMPT_VERSION'],
                              does: 'Prompt `FITJUDGE-v1`: thang mức giống phiếu chấm của người, luật "và / hoặc", số năm tính từ ngày tháng kinh nghiệm, câu trích chép nguyên văn.',
                              how: ['CV và yêu cầu nằm trong khối dữ liệu không tin cậy; phán quyết sai khuôn bị bỏ riêng lẻ, không hỏng cả lần gọi.']
                            })
                          ]
                        }),
                        service('Chấm điểm thuần (0 token)', 'services/fit/FitEngine.ts', {
                          symbols: ['compute'],
                          does: 'Hàm thuần chấm từng yêu cầu của JD theo CV, ra điểm 0–100, mức (band) và chế độ luyện tập gợi ý. Cùng đầu vào luôn ra cùng kết quả.',
                          how: [
                            'Mỗi yêu cầu kỹ năng: tìm kỹ năng CV khớp tốt nhất — EXACT (đúng kỹ năng), HIERARCHY (cha / con trong cây), RELATED (liên quan).',
                            'FITAND-1: yêu cầu nhiều kỹ năng kiểu "và" (`skillMatch: ALL`, "JavaScript và ReactJS") chấm từng kỹ năng rồi lấy trung bình, mục báo cáo chỉ vào kỹ năng yếu nhất (`targetSkillId`); kiểu "hoặc" ("Redux hoặc Zustand") lấy kỹ năng khớp tốt nhất như cũ.',
                            'Độ khớp m = hệ số kiểu khớp × hệ số bằng chứng × độ mới (năm dùng gần nhất) × đủ số năm × (0.5 + 0.5 × độ mạnh). m ≥ 0.8 là MET, ≥ 0.5 PARTIAL, > 0 WEAK_EVIDENCE, 0 là MISSING.',
                            'F-05: kỹ năng chỉ được liệt kê ở mục Kỹ năng thì m × 0.5, tối đa 0.49 (nên tối đa WEAK_EVIDENCE, lý do `LISTED_ONLY`). Nhồi tên kỹ năng không còn được điểm như dùng thật.',
                            'FITJ-3: yêu cầu có phán quyết của người phán thì m lấy theo mức (DU 1, MOT_PHAN 0.6, CHUYEN_DOI 0.45, KHONG_CO 0) thay cho công thức; các bước cộng điểm phía sau giữ nguyên. FITJ-5: ba số đầu lấy từ `FitPolicy.judgeLevelMatch` nếu có.',
                            'Điểm = (trọng số MUST × độ phủ MUST + trọng số NICE × độ phủ NICE + trọng số domain × khớp lĩnh vực) × hệ số cấp độ + điểm cộng PLUS, tối đa 100. JD không có MUST nào tính được thì độ phủ MUST lấy bằng độ phủ NICE (F-17.1), và ngược lại, không có NICE thì NICE lấy bằng độ phủ MUST (FITNICE-1); nhóm rỗng không còn tính là phủ đủ.',
                            'FITJ-5: độ phủ MUST = (1 − w) × trung bình + w × m nhỏ nhất, w = `mustWeakestWeight` (mặc định 0 là như cũ).',
                            'Band theo ngưỡng của policy; thiếu hẳn một MUST nặng ký (hoặc MUST đó chỉ được liệt kê, F-05) thì hạ band một bậc, trừ khi `blockerMode` = NONE (chỉ cảnh báo).',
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
                            'SURFACE: có kỹ năng nhưng chưa thể hiện rõ → đưa lên CV. RENAME: CV ghi kỹ năng con của kỹ năng JD cần (PostgreSQL → SQL) → ghi đúng tên JD dùng.',
                            'CONFIRM: không chắc người dùng có kỹ năng không (gồm cả khi CV chỉ ghi kỹ năng cha: React nhưng JD cần Next.js, FIT-v2.8) → hỏi; trả lời "Có" thành SURFACE, "Không" thành LEARN (cần học thật).',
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
          does: 'Cửa vào "tôi đã đọc báo cáo": màn hình /fit/:id gọi khi người dùng bấm "Luyện phỏng vấn" để sang /setup.',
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
