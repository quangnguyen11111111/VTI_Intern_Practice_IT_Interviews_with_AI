// Tác dụng: Điểm vào runtime: kết nối MongoDB, resolve AgendaJobScheduler, đăng ký 3 job handler
//   (GENERATE_QUESTIONS, EVALUATE_ANSWERS, TAXONOMY_PROPOSAL_SCAN), lên lịch quét taxonomy 24h, khởi
//   động OutboxDispatcher, listen PORT, graceful shutdown (SIGTERM/SIGINT).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * Đây là file chạy ĐẦU TIÊN (npm run dev / npm start). Mục 3.1 trong tài liệu.
 * Thứ tự: getEnv() kiểm tra env → connectDatabase() (Replica Set) → resolve AgendaJobScheduler
 * → registerHandler cho 3 job → start Agenda + job lặp 24h → OutboxDispatcher.start() → app.listen.
 * → Đọc tiếp: app.ts (chuỗi middleware chung), config/di.ts (đăng ký service), infrastructure/jobs/OutboxDispatcher.ts.
 */
import { logger } from './infrastructure/logging/logger';
import "reflect-metadata";
import "./config/di";

import app from "./app";
import { connectDatabase } from "./config/database";
import { getEnv } from "./config/env";

import { container } from "./config/di";
import { GenerateQuestionJobHandler } from "./domain/jobs/handlers/GenerateQuestionJobHandler";
import { EvaluateAnswersJobHandler } from "./domain/jobs/handlers/EvaluateAnswersJobHandler";
import { TaxonomyProposalJobHandler } from "./domain/jobs/handlers/TaxonomyProposalJobHandler";
import { RetentionDryRunJobHandler, RETENTION_DRY_RUN_JOB } from "./domain/jobs/handlers/RetentionDryRunJobHandler";
import { InterviewInactivityJobHandler, INTERVIEW_INACTIVITY_SWEEP_JOB } from "./domain/jobs/handlers/InterviewInactivityJobHandler";
import { AgendaJobScheduler } from "./infrastructure/jobs/AgendaJobScheduler";
import { OutboxDispatcher } from "./infrastructure/jobs/OutboxDispatcher";

const env = getEnv();

const startServer = async () => {
  try {
    // MongoDB
    await connectDatabase(env);

    // Start Agenda Background Jobs
    const jobScheduler = container.resolve<AgendaJobScheduler>('IJobScheduler');
    
    // Register Handlers
    jobScheduler.registerHandler(container.resolve(GenerateQuestionJobHandler));
    jobScheduler.registerHandler(container.resolve(EvaluateAnswersJobHandler));
    jobScheduler.registerHandler(container.resolve(TaxonomyProposalJobHandler));
    jobScheduler.registerHandler(container.resolve(RetentionDryRunJobHandler));
    jobScheduler.registerHandler(container.resolve(InterviewInactivityJobHandler));
    
    // Start Queue
    await jobScheduler.start();

    // P0-13: gom unmappedTerms thanh SkillNode PENDING_REVIEW moi ngay.
    await jobScheduler.scheduleRecurring("24 hours", "TAXONOMY_PROPOSAL_SCAN", {});
    // M3: dem du lieu qua han retention moi ngay (CHI dry-run, khong xoa); bat xoa that can duyet rieng.
    await jobScheduler.scheduleRecurring("24 hours", RETENTION_DRY_RUN_JOB, {});
    // M2: dong phien bo do (PENDING / IN_PROGRESS qua INTERVIEW_INACTIVITY_HOURS khong hoat dong) moi gio.
    await jobScheduler.scheduleRecurring("1 hour", INTERVIEW_INACTIVITY_SWEEP_JOB, {});
    const outboxDispatcher = container.resolve(OutboxDispatcher);
    await outboxDispatcher.start();

    // Start Server
    const server = app.listen(env.PORT, () => {
      logger.info('server.started');
    });

    // Graceful Shutdown
    const gracefulShutdown = async () => {
      logger.info('server.stopping');
      server.close(() => {
        logger.info('server.closed');
      });
      outboxDispatcher.stop();
      await jobScheduler.stop();
      process.exit(0);
    };

    process.on('SIGTERM', gracefulShutdown);
    process.on('SIGINT', gracefulShutdown);

  } catch (error) {
    logger.error('server.startup_failed');
    process.exit(1);
  }
};

startServer();
