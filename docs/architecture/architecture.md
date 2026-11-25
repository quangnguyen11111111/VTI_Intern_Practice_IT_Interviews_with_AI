# ME AI Interview - Kiến Trúc Hệ Thống (Architecture)

Tài liệu này mô tả kiến trúc tổng quan của dự án `ME AI Interview`, giúp các lập trình viên nhanh chóng nắm bắt được luồng dữ liệu (Data Flow) và ranh giới các Module (Module Boundaries).

## 1. Sơ đồ Kiến Trúc Tổng Quan (High-Level Architecture)

Dự án tuân theo mô hình Client-Server kết hợp kết nối ngoài với AI Provider.

```mermaid
graph TD
    Client[Client (React/Vite)]
    API[Backend API (Express/Node.js)]
    DB[(MongoDB Replica Set)]
    AI[AI Provider (Google Gemini)]

    Client -- "REST (JSON) / SSE" --> API
    API -- "Mongoose (Multi-Doc Transactions)" --> DB
    API -- "REST / SDK (Gemini API)" --> AI
```

### Thành phần chính:

1. **Client**: Chịu trách nhiệm hiển thị UI/UX. Được thiết kế như một Single Page Application (SPA), gọi API về backend và lắng nghe Server-Sent Events (SSE) để cập nhật real-time khi AI đang sinh dữ liệu.
2. **Backend API**: RESTful server, là cầu nối xử lý logic nghiệp vụ, quản lý trạng thái máy (State Machine), đảm bảo an toàn giao dịch.
3. **MongoDB**: Cơ sở dữ liệu NoSQL, bắt buộc phải bật Replica Set để sử dụng Transactions (đảm bảo tính toàn vẹn khi cập nhật trạng thái phỏng vấn).
4. **AI Provider**: Google Gemini API, phân tích kỹ năng, chấm điểm và tạo câu hỏi tự động dựa trên prompt hệ thống.

## 2. Ranh Giới Module (Module Boundaries) ở Backend

Backend được thiết kế chặt chẽ theo **Layered Architecture** và áp dụng nguyên tắc SOLID (cụ thể là Dependency Inversion qua thư viện `tsyringe`).

```mermaid
graph LR
    subgraph Controllers
        AuthCtrl[AuthController]
        IntCtrl[InterviewController]
    end

    subgraph Services
        AuthSvc[AuthService]
        IntSvc[InterviewService]
        AISvc[AI Integration Service]
    end

    subgraph Repositories
        UserRepo[UserRepository]
        IntRepo[InterviewRepository]
    end

    subgraph External
        DB[(MongoDB)]
        Gemini[Gemini SDK]
    end

    AuthCtrl --> AuthSvc
    IntCtrl --> IntSvc

    AuthSvc --> UserRepo
    IntSvc --> IntRepo
    IntSvc --> AISvc

    UserRepo --> DB
    IntRepo --> DB
    AISvc --> Gemini
```

### Mô tả từng lớp:

- **Router/Controller Layer**: Nhận Request từ Client, validate input (bằng `zod`), và gọi Service.
- **Service Layer (Domain Logic)**: Chứa toàn bộ nghiệp vụ (Core logic). Lớp này hoàn toàn không biết gì về HTTP (Req/Res) hay Database query trực tiếp. Nó tương tác với DB qua Repository Interfaces.
- **Repository Layer**: Đóng gói các câu lệnh truy vấn tới MongoDB bằng Mongoose, đảm bảo dễ dàng thay thế CSDL trong tương lai.
- **AI Service Layer**: Trừu tượng hoá logic giao tiếp với AI thành các Interface. `GeminiAiProvider` hoặc `MockAiProvider` có thể được inject lúc runtime.

## 3. Máy Trạng Thái (State Machine)

Phiên phỏng vấn có vòng đời trạng thái chặt chẽ để tránh tình trạng Client spam request hoặc gọi sai bước. Từ 25/11/2026 (M1) vòng đời được đảm bảo bằng **điều kiện CAS theo `status` + `version` trong transaction** của luồng Outbox (ADR 003), thay cho State pattern cũ (ADR 002, đã gỡ).

```mermaid
stateDiagram-v2
    [*] --> PENDING : Create Interview
    PENDING --> GENERATING : Request Generate Questions
    GENERATING --> IN_PROGRESS : AI Generated
    GENERATING --> FAILED : AI Error / Timeout
    IN_PROGRESS --> EVALUATING : Submit Answers
    EVALUATING --> COMPLETED : AI Evaluated
    EVALUATING --> FAILED : Evaluation Error
    FAILED --> EVALUATING : Chấm lại (chỉ khi failedStage = EVALUATION)
    PENDING --> ABANDONED : Bỏ phiên / quá hạn không hoạt động (M2)
    IN_PROGRESS --> ABANDONED : Bỏ phiên / quá hạn không hoạt động (M2)
    IN_PROGRESS --> EVALUATING : Kết thúc sớm, chấm phần đã trả lời (M2)
    COMPLETED --> [*]
    FAILED --> [*]
    ABANDONED --> [*]
```

Mỗi bước chuyển là một câu `updateOne({ _id, status: cũ, version }, …)`; lệnh gọi không hợp lệ trong trạng thái hiện tại (vd gọi `/generate` khi đang ở `IN_PROGRESS`) hoặc hai request ghi đồng thời đều nhận 409 `STATE_CONFLICT`. Bảng "bước chuyển → hàm thực hiện" ở chú thích kiểu `InterviewStatus` (`src/domain/interview/types.ts`) và ADR 002 mục 4.

### 3.1 Phỏng vấn hội thoại theo lượt (strategy `ADAPTIVE`)

Phiên hội thoại dùng cùng vòng đời trạng thái ở trên; khác biệt nằm trong `IN_PROGRESS`, được chia thành nhiều lượt và lưu ở `InterviewSession.conversation`:

```mermaid
sequenceDiagram
    participant C as Client (ConversationRoom)
    participant API as POST /interviews/:id/turns
    participant CS as ConversationService
    participant QS as QuestionSelectionService
    C->>API: câu trả lời (expectedVersion, questionId, Idempotency-Key)
    API->>CS: answerTurn
    CS->>CS: AnswerAssessor + DemonstratedSkillDetector (0 token)
    CS->>CS: TurnDecider → FOLLOW_UP | NEXT | CLOSING | FINISH
    alt FOLLOW_UP
        CS->>CS: follow-up trong kho → AI probe (≤2/phiên) → câu mẫu
    else NEXT
        CS->>CS: AdaptivePlanner.replan (độ khó)
        CS->>QS: pickAdaptiveBankQuestion (chọn trễ, theo tín hiệu kỹ năng)
    else FINISH
        CS->>CS: enqueueEvaluation (outbox) → EVALUATING
    end
    CS-->>C: câu hỏi kế tiếp + lời dẫn của người phỏng vấn
```

- **Generate** (outbox như cũ): chỉ lập kế hoạch 5 chủ đề + tạo câu mở đầu; câu cá nhân hoá (dự án CV, tình huống) sinh sẵn trong 1 lần gọi AI và lưu làm bản nháp của ô.
- **Mỗi lượt** chạy đồng bộ, ghi trong một transaction có CAS trên `{status, version, conversation.currentQuestionId}`; gửi lặp cùng `Idempotency-Key` trả lại kết quả cũ (`OperationRecord.action = ANSWER_TURN`).
- **Chấm điểm** một lần cuối buổi qua outbox (1–8 câu: câu chính + câu nối tiếp, bỏ câu kết).
- Phiên cũ (`conversation = null`) giữ nguyên luồng 5 câu + `submit`.
