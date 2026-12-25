# ME AI Interview - Data Model (MongoDB Schema Diagram)

Dưới đây là sơ đồ Mermaid mô tả các Entity (Collection) chính trong hệ thống và mối quan hệ giữa chúng, khớp với Implementation cuối ở Phase 0.

```mermaid
erDiagram
    USERS ||--o{ INTERVIEWS : "creates"

    USERS {
        ObjectId _id PK
        String email "Unique, Indexed"
        String passwordHash
        String fullName
        String role "Enum: ADMIN, INTERVIEWER, CANDIDATE"
        String status "Enum: ACTIVE, INACTIVE, BANNED"
        String avatarUrl "Optional"
        String currentLevel "Optional"
        String githubUrl "Optional"
        String linkedinUrl "Optional"
        String bio "Optional"
        Date lastLoginAt "Optional"
        Date createdAt
        Date updatedAt
    }

    INTERVIEWS {
        ObjectId _id PK
        String title
        String description "Optional"
        ObjectId candidateId FK "Ref: Users"
        String status "Enum: PENDING, GENERATING, IN_PROGRESS, EVALUATING, COMPLETED, FAILED, ABANDONED (M2)"
        Array requiredSkills "List of skills (String)"
        String targetLevel "Enum: FRESHER, JUNIOR, MIDDLE, SENIOR"
        Date startedAt "Optional"
        Date completedAt "Optional"
        Number score "Optional, 0-100"
        String failureReason "Optional"
        String failedStage "Optional: GENERATION, EVALUATION (C1: EVALUATION = cham lai duoc)"
        Object provisionalEvaluation "Optional (C1): diem so bo 0 token {overallScore, items[], computedAt}"
        Date abandonedAt "Optional (M2): luc phien bi bo"
        String abandonReason "Optional (M2): USER (nguoi dung bo) | INACTIVE (job dong sau INTERVIEW_INACTIVITY_HOURS)"
        Boolean endedEarly "M2: ket thuc som, chi cham phan da tra loi; khong vao analytics"
        Object aiPromptVersions "M1: phien ban prompt that trong code {generation, evaluation}"
        Date createdAt
        Date updatedAt

        %% Nhúng Sub-documents
        Array questions "Sub-document: InterviewQuestion"
    }

    %% Sub-document trong Interviews
    INTERVIEWS_QUESTIONS {
        String id "UUID"
        String content "English question"
        String contentVi "Vietnamese translation"
        String expectedAnswer "English expectation"
        String expectedAnswerVi "Vietnamese expectation"
        String candidateAnswer "Optional"
        Number score "Optional"
        String feedback "Optional"
        String feedbackVi "Optional"
    }

    INTERVIEWS ||--o{ INTERVIEWS_QUESTIONS : "contains"
```

## Các Lưu Ý Về Thiết Kế Dữ Liệu:

1. **Denormalization (Phi Chuẩn Hóa)**:
   - Thay vì tạo một Collection `Questions` riêng biệt, hệ thống nhúng (embed) mảng các `questions` trực tiếp vào tài liệu `Interview`. Do số lượng câu hỏi trong mỗi phiên phỏng vấn là cố định và nhỏ (thường là 5 câu), thiết kế nhúng giúp giảm số lượng truy vấn và giảm chi phí Transaction.

2. **Indexes (Chỉ Mục)**:
   - `Users`: Đánh chỉ mục Unique trên trường `email`.
   - `Interviews`: Đánh chỉ mục trên trường `candidateId` để tăng tốc độ truy xuất lịch sử phỏng vấn của một người dùng. Đánh chỉ mục trên `status` cho mục đích thống kê và dọn dẹp các phiên bị treo.

3. **Cơ chế Soft Delete**:
   - Hiện tại hệ thống ưu tiên cập nhật trạng thái `status: 'INACTIVE'` cho Users thay vì xoá cứng (hard delete).
   - Collection `systemprompts` (trang admin quản lý system prompt) đã gỡ ở PROMPT-1 (16/12/2026): prompt dùng thật nằm trong code, mỗi prompt có hằng số phiên bản, phiên ghi lại ở `aiPromptVersions`. DB cũ còn collection này thì có thể xoá tay.

## Phase 1 — JD_CV Fit Assessment (bổ sung)

Các Collection mới phục vụ luồng tải JD + CV lên để nhận báo cáo độ phù hợp (`mode = JD_CV`), bổ sung vào sơ đồ ở trên. `FitPolicy` không gắn với User — nó là cấu hình chấm điểm dùng chung do Admin publish.

```mermaid
erDiagram
    USERS ||--o{ CANDIDATE_PROFILES : "uploads CV"
    USERS ||--o{ JOB_REQUIREMENT_PROFILES : "uploads JD"
    USERS ||--o{ FIT_ASSESSMENTS : "requests"
    CANDIDATE_PROFILES ||--o{ FIT_ASSESSMENTS : "scored against"
    JOB_REQUIREMENT_PROFILES ||--o{ FIT_ASSESSMENTS : "scored against"
    SKILL_NODES ||--o{ CANDIDATE_PROFILES : "skills[].skillId"
    SKILL_NODES ||--o{ JOB_REQUIREMENT_PROFILES : "requirements[].skillIds"
    SKILL_NODES ||--o{ SKILL_NODES : "parentId / relatedIds"
    FIT_POLICIES ||--o{ FIT_ASSESSMENTS : "fitPolicyVersion"

    CANDIDATE_PROFILES {
        ObjectId _id PK
        ObjectId userId FK "Ref: Users"
        String label
        String sourceHash "SHA-256 of sanitized text, Indexed — cache key (P1-8)"
        String editHash "null until PATCH; chained hash of edits — Fit cache key only (P6-14)"
        String sourceFormat "Enum: PDF, DOCX, PASTED"
        Object parseQuality "hasTextLayer, interleavingScore, confidence, warnings"
        Number totalYears "Optional"
        Boolean hasPortfolioLink
        ObjectId seniorityGuess FK "Ref: Level, optional"
        Array skills "Sub-document: skillId, evidence, source, yearsUsed, lastUsedYear, strength, mentions, textVerified (H3: true/false/null), listedInSkillsSection (F-05: có ở mục Kỹ năng không; chỉ bản LEXICAL điền, null = dựa vào source)"
        Array experiences "Sub-document: title, company(=[REDACTED]), fromYear, toYear, skillIds"
        Array projects "Sub-document: title, summary, skillIds, role"
        Array educations
        Array certifications
        Object cvQuality "score, findings"
        Array unmappedTerms "String[]"
        String extractorVersion
        String extractionMode "Enum: AI, LEXICAL — LEXICAL when the AI provider is unavailable (P1-7)"
        Date rawTextTtlAt "Optional — raw text is not retained, see privacy policy §9 S2"
        String status "Enum: ACTIVE, ARCHIVED"
        Date createdAt
        Date updatedAt
    }

    JOB_REQUIREMENT_PROFILES {
        ObjectId _id PK
        ObjectId userId FK "Ref: Users"
        String label
        String sourceHash "SHA-256 of sanitized text, Indexed"
        String editHash "null until PATCH; chained hash of edits — Fit cache key only (P6-14)"
        String sourceFormat "Enum: PDF, DOCX, PASTED"
        Object parseQuality
        ObjectId roleId FK "Ref: Role, optional"
        ObjectId levelId FK "Ref: Level, optional"
        String domain "Optional"
        String employmentType "Optional"
        String location "Optional"
        Array requirements "Sub-document: id, rawLabel, skillIds[], necessity(MUST/NICE/PLUS), minYears, weight, category"
        Array responsibilities "String[]"
        Array benefits "String[]"
        Array unmappedTerms "String[]"
        String extractorVersion
        String extractionMode "Enum: AI, LEXICAL"
        String status "Enum: ACTIVE, ARCHIVED"
        Date createdAt
        Date updatedAt
    }

    FIT_ASSESSMENTS {
        ObjectId _id PK
        ObjectId userId FK "Ref: Users"
        ObjectId candidateProfileId FK "Ref: CandidateProfiles"
        ObjectId jobProfileId FK "Ref: JobRequirementProfiles"
        Number fitPolicyVersion "Ref: FitPolicies.version"
        String inputsHash "SHA-256(cv.editHash??sourceHash:jd.editHash??sourceHash:policyVersion:engineVersion:judgeKey), unique per (userId, inputsHash) — recompute cache; judgeKey = NOJUDGE or FITJUDGE-v1:model:tTemperature (FITJ-3)"
        Number score "0-100"
        String band "Enum: STRONG, MODERATE, STRETCH, MISMATCH"
        Number mustCoverage "0-1"
        Number niceCoverage "0-1"
        Number seniorityDelta
        Boolean hasBlocker
        Array breakdown "Sub-document: requirementId, status(MET/PARTIAL/WEAK_EVIDENCE/MISSING), matchedSkillId, matchVia, matchStrength, contribution, reasonCode, judgeLevel(DU/MOT_PHAN/CHUYEN_DOI/KHONG_CO/null, FITJ-3) — one row per JD requirement (P1 traceability)"
        Array requirementJudgments "FITJ-3 sub-document: requirementId, level, listedOnly, quote (verbatim from the extracted CV profile, ≤ 200 chars, null for KHONG_CO), reason (≤ 240 chars, Vietnamese), votes — LLM judge, median of 3 calls"
        Object judge "FITJ-3, nullable: mode(AI/FALLBACK/OFF), reasonCode, runs, validRuns, promptVersion"
        Array extraStrengths "SkillNode[] ids — CV skills beyond what the JD asked for"
        Array cvFindings "Sub-document: ruleId(CV-R01..R11), severity, message, suggestion"
        Array learningPlan "Sub-document: skillId, priority(High/Medium/Low), gapScore, resourceIds"
        String recommendedMode "Enum: TARGET, CALIBRATED, GAP_FOCUSED"
        Boolean degradedInputs "true when CV or JD extraction fell back to LEXICAL (P1-7 banner)"
        Date acknowledgedAt "Optional — NULL blocks creating an interview session with mode=JD_CV (409 FIT_NOT_ACKNOWLEDGED, P1-24)"
        Date computedAt
        String engineVersion
        Date createdAt
        Date updatedAt
    }

    FIT_POLICIES {
        ObjectId _id PK
        Number version "Unique"
        String status "Enum: DRAFT, PUBLISHED, ARCHIVED"
        Object groupWeights "must, nice, domain"
        Object necessityDefaultWeight "MUST, NICE, PLUS"
        Object matchStrength "EXACT, HIERARCHY, RELATED"
        Object recencyFactor "withinYears1, withinYears3, older, unknown"
        Object evidenceFactor "EXPLICIT, INFERRED"
        Object seniorityFactor "atOrAbove, below1, below2OrMore"
        Object bands "STRONG, MODERATE, STRETCH thresholds"
        Number blockerWeightThreshold
        Number plusBonusMax "Default 5"
        Number mustWeakestWeight "0..1, default 0 (FITJ-5)"
        String blockerMode "Enum: DOWNGRADE_BAND, NONE (FITJ-5)"
        Object judgeLevelMatch "DU, MOT_PHAN, CHUYEN_DOI (FITJ-5)"
        Array enabledCvRules "String[] of CV-R01..R11"
        ObjectId createdBy FK "Ref: Users, optional"
        Date publishedAt "Optional"
        Date createdAt
        Date updatedAt
    }

    SKILL_NODES {
        ObjectId _id PK
        String code "Unique, uppercase"
        Object name "en, vi"
        String kind "Enum: LANGUAGE, FRAMEWORK, LIBRARY, TOOL, PLATFORM, CONCEPT, DATABASE, METHODOLOGY, SOFT_SKILL, DOMAIN"
        Array aliases "String[] — matched by SkillNormalizer (exact / n-gram / fuzzy)"
        ObjectId parentId FK "Ref: SkillNodes, optional — hierarchy for HIERARCHY matches"
        Array relatedIds "SkillNode[] ids, symmetric — RELATED matches"
        Number marketWeight "0-1"
        String status "Enum: ACTIVE, PENDING_REVIEW, INACTIVE"
        Date createdAt
        Date updatedAt
    }
```

### Lưu ý thiết kế riêng cho JD_CV

- **Cache theo nội dung, không theo nhãn (P1-8):** `sourceHash` là SHA-256 của văn bản _sau sanitize_, không phải theo `label` — tải lại đúng cùng nội dung CV/JD sẽ trúng cache (`findByUserAndHash`) và không gọi lại AI provider. `FitAssessment.inputsHash` áp dụng cùng nguyên tắc ở tầng chấm điểm, khóa theo `(cv.editHash ?? cv.sourceHash, jd.editHash ?? jd.sourceHash, fitPolicyVersion, engineVersion, judgeKey)` (judgeKey FITJ-3: tắt người phán = `NOJUDGE`, bật = phiên bản prompt + model + nhiệt độ; lượt người phán lỗi (`judge.mode = FALLBACK`) vẫn được lưu dưới khoá này, tính lại khi đầu vào đổi). Sửa hồ sơ (PATCH) chỉ ghi `editHash`, không đổi `sourceHash` (P6-14: trước đây đổi `sourceHash` làm cache bóc tách không bao giờ trúng sau bước xác nhận).
- **Không lưu văn bản CV/JD gốc:** chỉ `rawTextTtlAt` (hiện luôn `null` — chưa bật TTL retention) được giữ lại làm placeholder; nội dung thô không được persist (xem `docs/data-retention.md`).
- **Cascade delete (P1-3):** xóa `CandidateProfile` hoặc `JobRequirementProfile` phải xóa theo mọi `FitAssessment` tham chiếu tới nó — xem `IntakeController.deleteCandidateProfile/deleteJobProfile` và `tests/intake/intake-cascade-delete.integration.test.ts`.
- **Cổng acknowledge (P1-20/P1-24):** `InterviewSession` với `setupData.fitAssessmentId` chỉ được tạo khi `FitAssessment.acknowledgedAt != null` — thực thi tại `InterviewService.assertFitAssessmentAcknowledged`, trả 409 `FIT_NOT_ACKNOWLEDGED`.
- **Phỏng vấn mô phỏng bám JD+CV:** `setupData.mode` (`TARGET`/`CALIBRATED`/`GAP_FOCUSED`, mặc định `FitAssessment.recommendedMode`, chỉ hợp lệ khi có `fitAssessmentId`) và `setupData.targetJobTitle` (chức danh trích từ JD, chỉ để hiển thị). Mỗi `InterviewQuestion` của phiên này có `phase` (`OPENING` → `CV_DEEP_DIVE` → `JD_TECHNICAL` → `SCENARIO`) và `provenance.contextLabel {en,vi}` (vd "Dự án: X", "Yêu cầu JD: Y") — hai trường này được trả về client; `expectedKeyPoints` thì **không** trả về client, chỉ gửi cho bước chấm điểm. `provenance.cvClaimKey` (MATCH-5): 16 ký tự đầu mã băm SHA-256 của câu mới viết trong "CV theo JD" mà câu hỏi kiểm chứng, dùng để buổi sau hỏi câu khác; không trả về client. Logic chọn câu: `QuestionSelectionService.selectJdCvSession` + `InterviewPlanBuilder`.
- **Bản chụp JD (4.5, Phase 4):** `setupData.jdSnapshot {jobTitle, seniority, mustHaveSkills ≤ 15, capturedAt}` chụp lúc tạo phiên (`InterviewService.toJdSnapshot`). Chấm điểm dùng bản chụp này nên xoá / sửa JD sau đó không làm phiên mất ngữ cảnh; phiên tạo trước 4.5 không có trường này và vẫn tra JD sống. `expectedKeyPoints` chỉ được trả về dưới dạng `keyPointReview` (ý đã nêu / còn thiếu / có dấu hiệu nói sai) **sau khi** phiên COMPLETED.
- **Phát biểu sai hay gặp (F-01, 30/11/2026):** mỗi phần tử `expectedKeyPoints` của `QuestionBankItem` và `InterviewQuestion` (bản sao lúc tạo phiên) có thêm `misconceptions: String[]` (mặc định `[]`), cú pháp cụm không dấu nối bằng " + " (vd `"state do + cha"`). `AnswerAssessor` dùng để nhận ra câu đủ từ khoá nhưng nói sai. Dữ liệu cho 45 câu C2 ở `seeds/question-bank-misconceptions.data.ts`; form admin chưa sửa được trường này (khi sửa câu thì giữ nguyên).
- **Mục đích câu nối tiếp (F-06, 30/11/2026):** mỗi phần tử `followUps` của `QuestionBankItem` và `InterviewQuestion` (bản sao lúc hỏi) có thêm `purpose: 'GAP' | 'DEEPEN'` (mặc định `GAP`) và `targetKeyPointId: String | null` (id ý chính, vd `"KP-2"`, mà câu GAP nhắm tới). `TurnDecider` dùng để chọn câu nối tiếp theo ý còn thiếu (GAP) hoặc đào sâu khi trả lời STRONG (DEEPEN). Dữ liệu cũ không có hai trường này = GAP chưa gắn ý, chọn theo `whenCoverageBelow` như trước. Gắn cho 45 câu C2 ở tham số thứ 3 của `fu(...)` trong `seeds/question-bank-curated.data.ts`; form admin chưa sửa được (khi sửa câu thì giữ nguyên).
- **Tín hiệu kỹ năng (F-03):** `conversation.skillSignals[] {skillId, disposition: CONFIRMED|INFLATED|HIDDEN, signal, onCv}` (quy tắc ở `services/discovery/skill-evidence.ts`) và `conversation.cvSkillIds[]` (kỹ năng CV chụp lúc tạo phiên JD+CV; không có = phiên không có CV, không có HIDDEN). Phiên COMPLETED có `cvSkillIds` → GET `/interviews/:id` trả `skillEvidence {notShown, hidden}` (tên kỹ năng en/vi). Phiên tạo trước F-03 không có `cvSkillIds` nên không có khối này.
- **Bộ đệm kết quả chấm (SCORE-1, 15/12/2026, ADR 006):** collection `evaluationcaches` (`models/evaluation-cache.model.ts`): `{userId, cacheKey, promptVersion, result, hits, expiresAt}`, unique `(userId, cacheKey)`, TTL index trên `expiresAt` (30 ngày). `cacheKey` = sha256 của nội dung chấm (prompt, model, nhiệt độ, ngữ cảnh JD, từng câu: nội dung, giai đoạn, loại, ý chính, câu trả lời), không có id câu nên dùng lại được giữa các phiên của cùng người. `result` lưu kết quả AI đã kiểm tra với câu đánh số theo thứ tự (`questionIndex`); không lưu câu trả lời thô. Xoá cùng tài khoản (`account-deletion.ts`). Phiên COMPLETED: GET `/interviews/:id` trả thêm `scoreCheckFlag` mỗi câu (tính lại khi đọc, không lưu DB).
