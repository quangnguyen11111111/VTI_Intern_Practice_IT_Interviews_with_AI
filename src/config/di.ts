import { container } from 'tsyringe';
import { getEnv } from './env';
import { AgendaJobScheduler } from '../infrastructure/jobs/AgendaJobScheduler';

import { GenerateQuestionJobHandler } from '../domain/jobs/handlers/GenerateQuestionJobHandler';

import { InterviewEventBus } from '../infrastructure/events/InterviewEventBus';

// Repositories

import { RoleRepository } from '../repositories/role.repository';

import { LevelRepository } from '../repositories/level.repository';

import { TechnologyRepository } from '../repositories/technology.repository';

import { MongoInterviewRepository } from '../repositories/MongoInterviewRepository';

import { UserRepository } from '../repositories/user.repository';

import { AuditRepository } from '../repositories/audit.repository';

import { SystemPromptRepository } from '../repositories/system-prompt.repository';

import { AdminMetricsRepository } from '../repositories/admin-metrics.repository';

import { ApiRateLimitRepository } from '../repositories/api-rate-limit.repository';

import { InterviewQuotaRepository } from '../repositories/interview-quota.repository';

import { SkillNodeRepository } from '../repositories/skill-node.repository';

import { CandidateProfileRepository } from '../repositories/candidate-profile.repository';

import { JobRequirementProfileRepository } from '../repositories/job-requirement-profile.repository';

// Services

import { RoleService } from '../services/role.service';
import { SkillNodeService } from '../services/skill-node.service';

import { LevelService } from '../services/level.service';

import { TechnologyService } from '../services/technology.service';

import { InterviewService } from '../services/InterviewService';

import { SystemPromptService } from '../services/system-prompt.service';

import { AdminMetricsService } from '../services/admin-metrics.service';

import { InterviewQuotaService } from '../services/interview-quota.service';

import { SkillNormalizer } from '../services/taxonomy/SkillNormalizer';

// AI Providers

import { MockAiProvider } from '../services/ai/providers/MockAiProvider';

import { GeminiAiProvider } from '../services/ai/providers/GeminiAiProvider';

import { AdminUserService } from '../services/admin-user.service';

import { AuditService } from '../services/audit.service';

import { EvaluateAnswersJobHandler } from '../domain/jobs/handlers/EvaluateAnswersJobHandler';
import { TaxonomyProposalJobHandler } from '../domain/jobs/handlers/TaxonomyProposalJobHandler';
import { InterviewOperationProcessor } from '../services/InterviewOperationProcessor';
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

container.register('ISkillNodeRepository', {
  useClass: SkillNodeRepository
});

container.register('ICandidateProfileRepository', {
  useClass: CandidateProfileRepository
});

container.register('IJobRequirementProfileRepository', {
  useClass: JobRequirementProfileRepository
});

// Register AI Provider based on .env

const env = getEnv();

container.register('AppEnv', { useValue: env });

if (env.NODE_ENV === 'test') {
  container.register('IAiProvider', {
    useClass: MockAiProvider
  });
} else {
  container.register('IAiProvider', {
    useClass: GeminiAiProvider
  });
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

container.registerSingleton(SkillNormalizer);

export { container };