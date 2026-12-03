import { defineConfig } from "vitest/config";
import { tmpdir } from "node:os";
import { join } from "node:path";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    testTimeout: 30000,
    hookTimeout: 30000,
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      reportsDirectory: join(tmpdir(), "ME-ai-interview-backend-coverage"),
      // Coverage DO CHON LOC: chi cac file/thu muc liet ke duoi day duoc do va chiu nguong.
      // Chua do (03/12/2026): services/speech, quota, admin, retention, audit, taxonomy,
      // InterviewBlueprintService, phan lon controllers/routes/models. "Dat nguong" chi dung
      // voi danh sach nay, khong phai toan bo src/ (F-15).
      include: [
        "src/controllers/auth.controller.ts",
        "src/controllers/interview.controller.ts",
        "src/controllers/level.controller.ts",
        "src/controllers/profile.controller.ts",
        "src/controllers/role.controller.ts",
        "src/controllers/technology.controller.ts",
        "src/domain/interview/**/*.ts",
        "src/middlewares/auth.middleware.ts",
        "src/middlewares/ownership.middleware.ts",
        "src/middlewares/validate.middleware.ts",
        "src/models/interview-session.model.ts",
        "src/models/level.model.ts",
        "src/models/role.model.ts",
        "src/models/technology.model.ts",
        "src/models/user.model.ts",
        "src/models/refresh-token.model.ts",
        "src/models/password-reset-otp.model.ts",
        "src/models/password-reset-rate-limit.model.ts",
        "src/repositories/interview.repository.ts",
        "src/repositories/base.repository.ts",
        "src/repositories/level.repository.ts",
        "src/repositories/role.repository.ts",
        "src/repositories/technology.repository.ts",
        "src/services/auth/{AuthService,auth-shared,register-login,refresh-logout,account-security,password-reset,google-login}.ts",
        "src/services/email/EmailService.ts",
        "src/services/interview/InterviewService.ts",
        "src/services/catalog/LevelService.ts",
        "src/services/auth/ProfileService.ts",
        "src/services/interview/InterviewWorkflowService.ts",
        "src/services/interview/InterviewOperationProcessor.ts",
        "src/services/ai/output-validation.ts",
        "src/services/ai/provider-errors.ts",
        "src/infrastructure/jobs/OutboxDispatcher.ts",
        "src/services/catalog/RoleService.ts",
        "src/services/catalog/TechnologyService.ts",
        "src/utils/token.ts",
        "src/validators/auth.validator.ts",
        "src/validators/common.validator.ts",
        "src/validators/interview.validator.ts",
        "src/validators/profile.validator.ts",
        "src/validators/taxonomy.validator.ts",
        "src/services/fit/**/*.ts",
        "src/services/intake/**/*.ts",
        "src/services/selection/**/*.ts",
        // F-15 (03/12/2026): hai module loi cua phong van theo luot.
        "src/services/conversation/**/*.ts",
        "src/services/discovery/**/*.ts",
        // InterviewBlueprintService (doi vao question/ 20/11/2026) chua co test, chua tinh vao nguong.
        "src/services/question/{QuestionBankAdminService,QuestionAuthoringService,QuestionReviewService}.ts",
      ],
      thresholds: {
        lines: 70,
        statements: 70,
        functions: 70,
        branches: 70,
        "src/services/auth/{AuthService,auth-shared,register-login,refresh-logout,account-security,password-reset,google-login}.ts": {
          branches: 85,
        },
        "src/middlewares/auth.middleware.ts": {
          branches: 85,
        },
        "src/middlewares/ownership.middleware.ts": {
          branches: 85,
        },
        "src/validators/**/*.ts": {
          branches: 85,
        },
        "src/services/fit/**/*.ts": {
          branches: 90,
        },
        "src/services/intake/**/*.ts": {
          branches: 90,
        },
        // Current measured branch coverage: selection ~65% (QuestionSelectionService's
        // 5-tier fallback chain is only partly exercised), question ~67%. Thresholds are
        // pinned near today's real numbers so CI stays honest instead of silently passing
        // on an inflated target; raise them as more fallback-tier tests land.
        "src/services/selection/**/*.ts": {
          branches: 60,
        },
        "src/services/question/{QuestionBankAdminService,QuestionAuthoringService,QuestionReviewService}.ts": {
          branches: 65,
        },
        // F-15 (03/12/2026), do tren ca suite: conversation 82,23% nhanh (ConversationService
        // 74%), discovery 100%. Nguong dat sat so that, khong phai muc tieu ao.
        "src/services/conversation/**/*.ts": {
          branches: 80,
        },
        "src/services/discovery/**/*.ts": {
          branches: 90,
        },
      },
    },
  },
});
