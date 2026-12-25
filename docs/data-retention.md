# AIP-54 data protection and retention

## Scope and invariants

This policy covers Job Description (JD) uploads and extracted text, interview questions, candidate answers, AI feedback and scores, AI usage metadata, provider transport data, application logs, and security/retention audit records.

The authenticated user's database ID is the owner. Interview content is accessed through an owner-bound repository created with `forOwner(ownerId)`. Candidate and Interviewer routes use the authenticated identity; request bodies cannot supply `userId` or `ownerId`. Admin APIs expose user status, timestamps, counts, and aggregated usage only. The current Admin role has no raw JD, answer, prompt, feedback, or provider-response bypass.

Original PDF/DOCX bytes live only in Multer memory during the authenticated request. Parsing runs in an isolated worker with an empty environment, a five-second deadline, bounded memory and concurrency, then both the worker copy and request buffer references are released; the request buffer is overwritten before the controller returns. The application does not persist the filename or original file. Extracted text is normalized, stripped of contact data and tracking links, limited to 10,000 characters before persistence, and sent to AI only through the versioned prompt boundary.

Provider requests contain a fixed trusted system instruction plus bounded `UNTRUSTED_USER_CONTENT`. Provider output and mock output pass the same strict Zod and semantic validation before persistence. Agenda payloads contain only interview ID, owner ID, and a request correlation ID; workers re-read owner-scoped content from MongoDB.

## Inventory and defaults

| Data | Owner | Purpose and storage | Default retention | Purge behavior |
|---|---|---|---|---|
| Original upload bytes and filename | Candidate | Request memory only; filename is used transiently to validate extension | Request lifetime | Buffer is overwritten and reference released; never written to MongoDB, logs, jobs, or artifacts |
| Extracted JD/CV text | Candidate/session | `InterviewSession.setupData`; question context | Terminal state + 30 days | `$unset` only `setupData.jdText`, legacy `setupData.cvText`, and any legacy provider payload/response fields; summary/session survives |
| Extracted JD/CV text (intake, Phase 1) | Candidate | `CandidateProfile`, `JobRequirementProfile` — structured extraction only, not raw text. `FitAssessment` derived from both | Until the user deletes the profile or the account is deleted | `DELETE /intake/candidate-profiles/:id` and `DELETE /intake/job-profiles/:id` hard-delete the record. Account deletion (`DELETE /api/v1/profile`, M3, 25/11/2026) removes them together with the account in one transaction (`services/auth/account-deletion.ts`) |
| Questions, answers, feedback, evaluation and session | Candidate/session | Interview records in MongoDB | Terminal state + 365 days | Exact session and child-question deletion in a bounded transaction after approval |
| Video call (CALL-1): candidate camera, interviewer video/voice | Candidate/session | Candidate camera is shown only in the candidate's own browser (`call/SelfView.tsx`, `getUserMedia` video only); the WebRTC connection is receive-only, so no candidate image or sound reaches the backend or the GPU machine. Auto-mic turn-taking (C5): voice activity detection (Silero VAD) runs entirely in the browser; only the finished speech segment (WAV, after the candidate stops talking) is sent to `/transcribe`, exactly like the manual mic button, and is neither stored nor logged. Auto-mic needs the existing voice consent and can be turned off at any time. Interviewer speech is synthesized from the current question text (Cloud TTS) and cached in backend process memory by text hash | Call lifetime (TTS cache: process lifetime) | Camera stream is stopped when the camera is turned off or the page is left; the GPU session is closed on hang-up / page hide / session end. Nothing is written to MongoDB; logs keep only text length + hash and audio duration |
| Provider transport request/response | Candidate/session | In process only | Provider call lifetime | Never persisted or logged; only bounded token counts remain |
| AI token usage and non-sensitive summary | Candidate/session | Session metadata | 365 days with session record | Removed by approved record purge |
| Application logs | Service | Operational/security investigation | 30 days | Infrastructure lifecycle policy; logs contain allowlisted, redacted fields only |
| Security and retention aggregate audit | Service/Security | Evidence of privileged and purge operations | 365 days | Separate approved audit lifecycle; never manually edited during this process |
| Backups | Database owner | Disaster recovery | Maximum 90 days, subject to approved platform policy | This job never edits backups; expired live data must not be selectively restored except during disaster recovery |

`terminalAt` is set only the first time a session enters `COMPLETED` or terminal `FAILED`. `contentPurgeAt` is `terminalAt + 30 days`; `recordPurgeAt` is `terminalAt + 365 days`. A later terminal transition preserves the original clock. TTL indexes are not used on `InterviewSession`, because content purge must preserve the parent record.

## CV data (Phase 1 intake)

CV is higher-sensitivity personal data than JD, so it gets stricter defaults (redesign doc §9):

- Original CV bytes are never persisted — same memory-only/worker-isolated parse path as JD, see Scope above.
- No raw CV text is stored by default. `DocumentExtractionService` only persists the structured `CandidateProfile` (skills, experiences, projects). Company names are not stored (`experiences.company` is always `[REDACTED]`); contact info is redacted by `CvSanitizer` before the AI call and by `minimizeText` on every extracted string.
- **Experience bullets (EXTRACT-v5, MATCH-2 step 3, 17/12/2026)**: `CandidateProfile.experiences[].bullets` keeps at most 8 original responsibility/achievement lines per job (≤ 300 chars each), the prompt tells the AI to drop company/client/person names, and e-mail/phone/link patterns are masked. They exist only to pre-fill the tailored CV draft; the Fit Engine does not read them. Same lifetime as the profile (deleted with the profile or the account). Profiles extracted before EXTRACT-v5 have no bullets until the CV is uploaded again.
- **Fit judge quotes (FITJ-3, 23/12/2026; OFF by default, `FIT_JUDGE_ENABLED=false`)**: only when the judge is turned on, when the Fit report is computed, the structured CV profile (experience titles and bullets, project descriptions, skills, education; contact lines masked again, no AI summary) and the JD requirements are sent to Google Gemini three times so an AI judge can rate each requirement. `FitAssessment.requirementJudgments` stores, per requirement, the level, a verbatim quote of at most 200 characters taken from that same stored profile (checked to exist in it, else dropped), and a short Vietnamese reason. Nothing new about the user is created: the quote is a copy of text already kept in `CandidateProfile`. Same lifetime as the `FitAssessment` (profile/JD deletion cascade, account deletion). Logs only carry counts, durations and reason codes, never quotes or reasons. Before turning it on in production, add "comparing your CV with the JD" to the Google Gemini purposes on the `/privacy` page.
- **Tailored CV draft ("CV theo JD")**: text the user writes or accepts in the CV editor is stored in `FitAssessment.tailoredCv` (headline, summary, skills, experience/project bullets, education, certifications, languages). It is user-authored content, not the uploaded CV text. Contact details (name, e-mail, phone, links) are **never sent to the server** — they live in the browser's localStorage and are only used when exporting PDF/DOCX; e-mail/phone patterns typed into the draft are masked by `redactContacts` before saving. Since MATCH-4 (17/12/2026) the saved draft also feeds interview question selection: new or changed sentences go into the question-personalisation prompt (Gemini), after the same masking; nothing extra is stored except the questions and the skill ids in `conversation.cvSkillIds`. Since MATCH-6 the list of AI-suggested sentences the user has not yet kept (`tailoredCv.pending`: the sentence and the original it replaces, masked the same way) is stored with the draft instead of in localStorage; those sentences are not scored and not used for interview questions. The draft is deleted together with its `FitAssessment` (profile/JD deletion cascade). Exported files are generated in the browser and never uploaded.
- Upload is gated on explicit consent: `POST /api/v1/intake/cv` returns `403 CV_CONSENT_REQUIRED` unless `user.cvConsentAt` is set. Users grant/revoke consent via `POST /api/v1/profile/cv-consent`. The consent text (setup step 2, Profile page) states that CV content is sent to Google Gemini and may be processed outside Vietnam, and links to the user-facing privacy policy at `/privacy` (PRIVACY-1, 16/12/2026, `client/src/pages/PrivacyPolicyPage.tsx`, content in `client/src/i18n/messages/privacy.ts`). **That page must stay consistent with this document**: when a data class, third party or retention period changes, update both and bump `PRIVACY_POLICY_VERSION`. Only the consent timestamp is stored, not the policy version the user saw.
- `CvSanitizer` strips the contact header block and redacts email/phone before any text reaches a prompt or is persisted; URLs are relabeled (`[GITHUB_REPO]`, `[LINKEDIN]`, ...) instead of blanked, preserving the portfolio signal without the identifying link.
- Admin APIs do not expose `CandidateProfile`/`JobRequirementProfile` content (no admin route reads them in this phase).
- **Account deletion (M3, 25/11/2026)**: `DELETE /api/v1/profile` re-checks identity (current password, or the typed confirmation "XOA TAI KHOAN" for Google-only accounts) and then deletes, in one MongoDB transaction, every record owned by the user: interview sessions with their questions, submissions, evaluation results, outbox events, operations, provider usage attempts and quota ledger; `CandidateProfile`, `JobRequirementProfile`, `FitAssessment` (including tailored CV drafts); daily quotas; refresh tokens and OTPs; and finally the `User`. Kept on purpose: admin `AuditLog` entries, aggregate `RetentionRun` counts (no identity), redacted application logs (30-day lifecycle) and backups (≤ 90 days).
- **Not yet done**: the CV sentinel-leakage regression test called out in redesign doc §9.2.

## Runtime gate and operation

Retention mutation is fail closed. `RETENTION_MUTATION_ENABLED` defaults to `false`. A mutation run also requires `RETENTION_APPROVAL_ID=POLICY-...`, referring to documented Product and Legal approval. Both conditions must be present in the validated environment. Since M3 (25/11/2026) a daily Agenda job `RETENTION_DRY_RUN` (`domain/jobs/handlers/RetentionDryRunJobHandler.ts`, registered in `server.ts`) calls `runRetentionBatch({ dryRun: true })` and logs `retention.dry_run` with the eligible counts; it never mutates. No scheduler calls the mutating path, so deployment cannot silently start deletion.

Before enabling mutation:

1. Product and Legal approve the periods, covered data classes, notification obligations, and deletion exceptions. Record that decision under the referenced `POLICY-...` identifier without copying user content.
2. The database owner runs the migration/index plan below with the separate migration credential. Stop on sessions missing owners or duplicate question orders; do not infer ownership or delete duplicates.
3. Operations invokes bounded dry runs (maximum 100 sessions per batch), reviews eligible counts and age distribution, and configures an alert for failed batches or an unexpected count change.
4. Enable the two environment fields only in the protected production runtime and start with a small batch. Monitor aggregate `contentEligible`, `recordEligible`, `contentPurged`, and `recordsPurged` values. Audit entries contain no owner identity or content.
5. On failure, leave the gate disabled, preserve audit evidence, investigate by timestamp and safe IDs, and follow `docs/security-runbook.md`. Never repair a failed run by broad deletion.

Dry run is the default even when the gate is enabled. It uses a projection that never reads raw content. Mutation predicates include exact `_id`, `userId`, terminal status and `terminalAt`, plus the due timestamp. Content purge uses `contentPurgedAt` for idempotency. Record purge and child deletion share a Mongo transaction with aggregate audit creation; audit failure rolls back the batch.

## Migration and indexes

No production migration is executed by this change. The reviewed migration must:

1. Read-only scan for missing/invalid `userId`, invalid terminal status/timestamps, duplicate `(sessionId, order)`, and orphan questions. Report safe exact IDs to the data owner; stop on any ambiguity.
2. Add nullable/default-compatible `terminalAt`, `contentPurgeAt`, `contentPurgedAt`, and `recordPurgeAt` fields. Do not backdate terminal sessions until the approved policy defines a defensible source timestamp.
3. Build non-unique query indexes `{status:1, contentPurgeAt:1, _id:1}`, `{status:1, recordPurgeAt:1, _id:1}`, and `{userId:1, createdAt:-1}`.
4. Repeat duplicate preflight, then build unique `InterviewQuestion {sessionId:1, order:1}`. A duplicate or index-build error blocks rollout.
5. Verify the production runtime identity has CRUD only and automatic index creation is disabled. The migration credential must never enter the application environment.

The purge transaction requires a MongoDB replica set or sharded cluster. Standalone Mongo deployments may run dry-run only until transaction support is available. Rollback consists of disabling the mutation gate; do not remove fields, indexes, audit records, or restore purged content from backups as an application rollback.

## Incident handling

If raw content appears in logs, jobs, artifacts, cross-user responses, or provider context beyond the declared task, disable affected generation/evaluation and retention mutation, preserve evidence, rotate any exposed credential, identify affected owner/session IDs without copying content, and follow the detection-through-closure steps in `docs/security-runbook.md`. Notify data owners according to the approved incident policy. Confirm the fixed build with sentinel leakage, ownership, artifact, and working-tree secret scans before re-enabling it.
