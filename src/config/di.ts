// Tác dụng: Container tsyringe: đăng ký repository/service theo token chuỗi (`IRoleRepository`,
//   `IAiProvider`…), chọn AI provider (test→Mock, `AI_PROVIDER=ollama`→Ollama, mặc định Gemini) và STT
//   provider (`STT_PROVIDER`: gemini/disabled; whisper ném lỗi khi khởi động), người phỏng vấn ảo
//   (`AVATAR_PROVIDER`: livetalking/disabled + Cloud TTS; test→Mock), singleton cho scheduler, outbox,
//   processor, event bus.
import { container } from 'tsyringe';
import { getEnv } from './env';
import { AgendaJobScheduler } from '../infrastructure/jobs/AgendaJobScheduler';

import { GenerateQuestionJobHandler } from '../domain/jobs/handlers/GenerateQuestionJobHandler';

import { InterviewEventBus } from '../infrastructure/events/InterviewEventBus';

// Repositories

import { RoleRepository } from '../repositories/role.repository';

import { LevelRepository } from '../repositories/level.repository';

import { TechnologyRepository } from '../repositories/technology.repository';

import { MongoInterviewRepository } from '../repositories/interview.repository';

import { UserRepository } from '../repositories/user.repository';

import { AuditRepository } from '../repositories/audit.repository';

import { SystemPromptRepository } from '../repositories/system-prompt.repository';

import { AdminMetricsRepository } from '../repositories/admin-metrics.repository';

import { ApiRateLimitRepository } from '../repositories/api-rate-limit.repository';

import { InterviewQuotaRepository } from '../repositories/interview-quota.repository';
import { IntakeQuotaRepository } from '../repositories/intake-quota.repository';

import { SkillNodeRepository } from '../repositories/skill-node.repository';

import { CandidateProfileRepository } from '../repositories/candidate-profile.repository';

import { JobRequirementProfileRepository } from '../repositories/job-requirement-profile.repository';

import { FitPolicyRepository } from '../repositories/fit-policy.repository';

import { FitAssessmentRepository } from '../repositories/fit-assessment.repository';

import { QuestionBankItemRepository } from '../repositories/question-bank-item.repository';

import { InterviewBlueprintRepository } from '../repositories/interview-blueprint.repository';

// Services

import { RoleService } from '../services/catalog/RoleService';
import { SkillNodeService } from '../services/taxonomy/SkillNodeService';

import { LevelService } from '../services/catalog/LevelService';

import { TechnologyService } from '../services/catalog/TechnologyService';

import { SystemPromptService } from '../services/ai/SystemPromptService';

import { AdminMetricsService } from '../services/admin/AdminMetricsService';

import { InterviewQuotaService } from '../services/quota/InterviewQuotaService';
import { IntakeQuotaService } from '../services/quota/IntakeQuotaService';

import { SkillNormalizer } from '../services/taxonomy/SkillNormalizer';

import { DocumentExtractionService } from '../services/intake/DocumentExtractionService';

import { CvQualityLinter } from '../services/fit/CvQualityLinter';

import { FitAssessmentService } from '../services/fit/FitAssessmentService';

import { DemonstratedSkillDetector } from '../services/discovery/DemonstratedSkillDetector';

import { InterviewBlueprintService } from '../services/question/InterviewBlueprintService';
import { QuestionReviewService } from '../services/question/QuestionReviewService';
import { QuestionAuthoringService } from '../services/question/QuestionAuthoringService';
import { QuestionBankAdminService } from '../services/question/QuestionBankAdminService';
import { AiAvailabilityService } from '../services/ai/AiAvailabilityService';

import { UserSkillProfileService } from '../services/selection/UserSkillProfileService';
import { CvGroundedQuestionBuilder } from '../services/selection/CvGroundedQuestionBuilder';
import { QuestionSelectionService } from '../services/selection/QuestionSelectionService';
import { InterviewSetupSuggestionService } from '../services/selection/InterviewSetupSuggestionService';
import { AdaptivePlanner } from '../services/selection/AdaptivePlanner';
import { ConversationService } from '../services/conversation/ConversationService';


// AI Providers

import { MockAiProvider } from '../services/ai/providers/MockAiProvider';
import { MockSpeechToTextProvider } from '../services/speech/providers/MockSpeechToTextProvider';
import { DisabledSpeechToTextProvider } from '../services/speech/providers/DisabledSpeechToTextProvider';
import { GeminiSpeechToTextProvider } from '../services/speech/providers/GeminiSpeechToTextProvider';
import { LiveTalkingAvatarRenderer } from '../services/avatar/providers/LiveTalkingAvatarRenderer';
import { DisabledAvatarRenderer } from '../services/avatar/providers/DisabledAvatarRenderer';
import { MockAvatarRenderer } from '../services/avatar/providers/MockAvatarRenderer';
import { GoogleCloudTextToSpeechProvider } from '../services/avatar/tts/GoogleCloudTextToSpeechProvider';
import { MockTextToSpeechProvider } from '../services/avatar/tts/MockTextToSpeechProvider';
import { GoogleComputeAvatarVmGateway } from '../services/avatar/vm/GoogleComputeAvatarVmGateway';
import { MockAvatarVmGateway } from '../services/avatar/vm/MockAvatarVmGateway';

import { GeminiAiProvider } from '../services/ai/providers/GeminiAiProvider';
import { OllamaAiProvider } from '../services/ai/providers/OllamaAiProvider';

import { AdminUserService } from '../services/admin/AdminUserService';

import { AuditService } from '../services/audit/AuditService';

import { EvaluateAnswersJobHandler } from '../domain/jobs/handlers/EvaluateAnswersJobHandler';
import { TaxonomyProposalJobHandler } from '../domain/jobs/handlers/TaxonomyProposalJobHandler';
import { RetentionDryRunJobHandler } from '../domain/jobs/handlers/RetentionDryRunJobHandler';
import { InterviewInactivityJobHandler } from '../domain/jobs/handlers/InterviewInactivityJobHandler';
import { InterviewOperationProcessor } from '../services/interview/InterviewOperationProcessor';
import { OutboxDispatcher } from '../infrastructure/jobs/OutboxDispatcher';

// Register Repositories

container.register('IRoleRepository', {
  useClass: RoleRepository
});

container.register('ILevelRepository', {
  useClass: LevelRepository
});

container.register('ITechnologyRepository', {
  useClass: TechnologyRepository
});

container.register('IInterviewRepository', {
  useFactory: () => new MongoInterviewRepository()
});

container.register('IInterviewHistoryRepository', {
  useFactory: () => new MongoInterviewRepository()
});

container.register('IInterviewAnalyticsRepository', {
  useFactory: () => new MongoInterviewRepository()
});

container.register('IApiRateLimitRepository', {
  useClass: ApiRateLimitRepository
});

container.register('IInterviewQuotaRepository', {
  useClass: InterviewQuotaRepository
});

container.register('IIntakeQuotaRepository', {
  useClass: IntakeQuotaRepository
});

container.register('ISkillNodeRepository', {
  useClass: SkillNodeRepository
});

container.register('ICandidateProfileRepository', {
  useClass: CandidateProfileRepository
});

container.register('IJobRequirementProfileRepository', {
  useClass: JobRequirementProfileRepository
});

container.register('IFitPolicyRepository', {
  useClass: FitPolicyRepository
});

container.register('IFitAssessmentRepository', {
  useClass: FitAssessmentRepository
});

container.register('IQuestionBankItemRepository', {
  useClass: QuestionBankItemRepository
});

container.register('IInterviewBlueprintRepository', {
  useClass: InterviewBlueprintRepository
});

// Register AI Provider based on .env

const env = getEnv();

container.register('AppEnv', { useValue: env });

if (env.NODE_ENV === 'test') {
  container.register('IAiProvider', {
    useClass: MockAiProvider
  });
} else if (env.AI_PROVIDER === 'ollama') {
  container.register('IAiProvider', {
    useClass: OllamaAiProvider
  });
} else {
  container.register('IAiProvider', {
    useClass: GeminiAiProvider
  });
}

// P4-21: chuyen giong noi thanh chu, chon theo STT_PROVIDER.
if (env.NODE_ENV === 'test') {
  container.register('ISpeechToTextProvider', { useClass: MockSpeechToTextProvider });
} else if (env.STT_PROVIDER === 'disabled') {
  container.register('ISpeechToTextProvider', { useClass: DisabledSpeechToTextProvider });
} else if (env.STT_PROVIDER === 'whisper') {
  // Dot 2 (service faster-whisper tu chay) chua co: bao loi ngay luc khoi dong thay vi loi am tham.
  throw new Error('STT_PROVIDER=whisper chưa được hỗ trợ (đợt 2 của kế hoạch P4-21). Dùng gemini hoặc disabled.');
} else {
  container.register('ISpeechToTextProvider', { useClass: GeminiSpeechToTextProvider });
}

// CALL-1 C3: nguoi phong van ao, chon may dung hinh theo AVATAR_PROVIDER; giong doc cau hoi = Cloud TTS.
if (env.NODE_ENV === 'test') {
  container.register('IAvatarRenderer', { useClass: MockAvatarRenderer });
  container.register('ITextToSpeechProvider', { useClass: MockTextToSpeechProvider });
} else {
  if (env.AVATAR_PROVIDER === 'livetalking') {
    container.register('IAvatarRenderer', { useClass: LiveTalkingAvatarRenderer });
  } else {
    container.register('IAvatarRenderer', { useClass: DisabledAvatarRenderer });
  }
  container.register('ITextToSpeechProvider', { useClass: GoogleCloudTextToSpeechProvider });
}
// AVATAR-1: admin bat/tat may GPU qua Compute Engine API (client chi tao khi dung lan dau; test dung gateway gia).
if (env.NODE_ENV === 'test') {
  container.register('IAvatarVmGateway', { useClass: MockAvatarVmGateway });
} else {
  container.register('IAvatarVmGateway', { useClass: GoogleComputeAvatarVmGateway });
}

// Background Jobs

container.register('OperationProcessorOptions', { useValue: {} });

container.register('OutboxDispatcherOptions', { useValue: {} });

container.registerSingleton(
  'IJobScheduler',
  AgendaJobScheduler
);

container.registerSingleton(
  InterviewOperationProcessor
);

container.registerSingleton(
  OutboxDispatcher
);

container.registerSingleton(
  GenerateQuestionJobHandler
);

container.registerSingleton(
  EvaluateAnswersJobHandler
);

container.registerSingleton(
  TaxonomyProposalJobHandler
);

container.registerSingleton(
  RetentionDryRunJobHandler
);

container.registerSingleton(
  InterviewInactivityJobHandler
);

// Event Bus

container.registerSingleton(
  'IEventPublisher',
  InterviewEventBus
);

container.register('IUserRepository', {
  useClass: UserRepository
});

container.register('IAuditRepository', {
  useClass: AuditRepository
});

container.register('ISystemPromptRepository', {
  useClass: SystemPromptRepository
});

container.register('IAdminMetricsRepository', {
  useClass: AdminMetricsRepository
});

// Register Services

container.register('ISkillNodeService', {
  useClass: SkillNodeService
});

container.register('IRoleService', {
  useClass: RoleService
});

container.register('ILevelService', {
  useClass: LevelService
});

container.register('ITechnologyService', {
  useClass: TechnologyService
});

container.register('IAdminUserService', {
  useClass: AdminUserService
});

container.register('IAuditService', {
  useClass: AuditService
});

container.register('ISystemPromptService', {
  useClass: SystemPromptService
});

container.register('IAdminMetricsService', {
  useClass: AdminMetricsService
});

container.register('IInterviewQuotaService', {
  useClass: InterviewQuotaService
});

container.register('IIntakeQuotaService', {
  useClass: IntakeQuotaService
});

container.registerSingleton(SkillNormalizer);

container.registerSingleton(DocumentExtractionService);

container.registerSingleton(CvQualityLinter);

container.registerSingleton(FitAssessmentService);

container.registerSingleton(DemonstratedSkillDetector);

container.register('IInterviewBlueprintService', {
  useClass: InterviewBlueprintService
});

container.register('IQuestionAuthoringService', {
  useClass: QuestionAuthoringService
});

container.register('IQuestionReviewService', {
  useClass: QuestionReviewService
});

container.register('IQuestionBankAdminService', {
  useClass: QuestionBankAdminService
});

container.registerSingleton(AiAvailabilityService);

container.registerSingleton(UserSkillProfileService);
container.registerSingleton(CvGroundedQuestionBuilder);
container.registerSingleton(QuestionSelectionService);
container.registerSingleton(InterviewSetupSuggestionService);
container.registerSingleton(AdaptivePlanner);
// P4: phong van hoi thoai theo luot.
container.registerSingleton(ConversationService);


export { container };
