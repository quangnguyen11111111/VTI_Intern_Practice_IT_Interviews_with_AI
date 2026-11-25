// Tác dụng: Kiểm thử quyền sở hữu dữ liệu AI và việc dọn dữ liệu cũ.
//   M1 (25/11/2026): các test từng chạy qua luồng cũ (InterviewService.generate/submit + State pattern) nay
//   kiểm cùng tính chất trên luồng Outbox (InterviewWorkflowService + InterviewOperationProcessor).
import { randomUUID } from 'node:crypto';
import { beforeAll, beforeEach, afterAll, describe, it, expect, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
vi.hoisted(() => {
  process.env.NODE_ENV='test';
  process.env.JWT_ACCESS_SECRET='sec03_access_secret_at_least_32_characters';
  process.env.JWT_REFRESH_SECRET='sec03_refresh_secret_at_least_32_characters';
  process.env.PASSWORD_RESET_SECRET='sec03_reset_secret_at_least_32_characters';
});
import app from '../../src/app';
import User from '../../src/models/user.model';
import { InterviewSessionModel } from '../../src/models/interview-session.model';
import { InterviewQuestionModel } from '../../src/models/interview-question.model';
import { RetentionRun } from '../../src/models/retention-run.model';
import { MongoInterviewRepository } from '../../src/repositories/interview.repository';
import { InterviewService } from '../../src/services/interview/InterviewService';
import { MockAiProvider } from '../../src/services/ai/providers/MockAiProvider';
import { InterviewWorkflowService } from '../../src/services/interview/InterviewWorkflowService';
import { InterviewOperationProcessor } from '../../src/services/interview/InterviewOperationProcessor';
import { OperationRecordModel } from '../../src/models/operation-record.model';
import { OutboxEventModel } from '../../src/models/outbox-event.model';
import { InterviewSubmissionModel } from '../../src/models/interview-submission.model';
import { generateAuthTokens } from '../../src/utils/token';
import { runRetentionBatch } from '../../src/services/retention/DataRetentionService';
import { DAY_MS } from '../../src/services/retention/retention-policy';
import { generated, docx } from '../helpers/ai-fixtures';
import { mapLegacyDifficulty } from '../../src/services/selection/difficulty-mapping';
import { getEnv } from '../../src/config/env';
import { FileParserFactory } from '../../src/utils/parsers/FileParserFactory';
import { createTaxonomyFixture } from '../helpers/factories';

describe('SEC-03 ownership, async boundary and disposable retention', () => {
  let repl:MongoMemoryReplSet;
  let taxonomy: Awaited<ReturnType<typeof createTaxonomyFixture>>;
  const repo = new MongoInterviewRepository();
  const mock = new MockAiProvider();
  beforeAll(async () => { repl=await MongoMemoryReplSet.create({replSet:{count:1}}); });
  beforeEach(async () => {
    vi.restoreAllMocks(); process.env.RETENTION_MUTATION_ENABLED='false'; process.env.RETENTION_APPROVAL_ID='';
    await mongoose.disconnect();
    // Never use getEnv().MONGODB_URI: every test gets a database on the newly created disposable replica set.
    await mongoose.connect(repl.getUri('aip54_'+randomUUID().replaceAll('-','')));
    await Promise.all([InterviewSessionModel.createIndexes(),InterviewQuestionModel.createIndexes(),RetentionRun.createIndexes(),
      OperationRecordModel.createIndexes(),OutboxEventModel.createIndexes(),InterviewSubmissionModel.createIndexes()]);
    taxonomy = await createTaxonomyFixture();
  });
  afterAll(async () => { await mongoose.disconnect(); await repl.stop(); });
  const user = (role:'ADMIN'|'CANDIDATE'='CANDIDATE') => User.create({email:`${randomUUID()}@example.invalid`,fullName:'Fixture',
    passwordHash:'unused-in-token-tests',role,status:'ACTIVE',credentialVersion:0,authVersion:0});
  const token = (u:any) => `Bearer ${generateAuthTokens(u._id.toString(),u.role,undefined,undefined,0).accessToken}`;
  const validSetup = (overrides:Record<string, unknown> = {}) => ({
    jobPosition: taxonomy.role._id.toString(),
    level: taxonomy.level._id.toString(),
    techStacks: [taxonomy.technology._id.toString()],
    ...overrides,
  });
  const fixture = async () => {
    const owner=await user(); const ownerId=owner._id.toString(); const scoped=repo.forOwner(ownerId);
    const session=await scoped.create({jdText:'OWNER_PRIVATE_JD',jobPosition:'Developer'},ownerId);
    const docs=await InterviewQuestionModel.insertMany(generated().map((q) => ({ ...q, difficulty: mapLegacyDifficulty(q.difficulty),
      sessionId:session.id, candidateAnswer:null, answerVersion:0 })));
    const qs=docs.map((d)=>({id:d._id.toString()}));
    return {owner,ownerId,scoped,session,qs};
  };
  // Repository khong con ham ghi sau M1: doi trang thai / dat moc ket thuc bang model.
  const setStatus = (id:string,status:string) => InterviewSessionModel.updateOne({_id:id},{$set:{status}});
  // Phien ket thuc: dat moc xoa du lieu giong InterviewOperationProcessor (30 ngay noi dung, 365 ngay ban ghi).
  const markTerminal = (id:string,status:'COMPLETED'|'FAILED',now=new Date()) => InterviewSessionModel.updateOne({_id:id},{$set:{
    status,terminalAt:now,contentPurgeAt:new Date(now.getTime()+30*DAY_MS),recordPurgeAt:new Date(now.getTime()+365*DAY_MS)}});
  const processor = (provider: unknown) => new InterviewOperationProcessor(provider as never,{publish(){},subscribe(){},unsubscribe(){}} as never,{} as never,{});
  const workflow = new InterviewWorkflowService(repo);
  const approve = () => { process.env.RETENTION_MUTATION_ENABLED='true'; process.env.RETENTION_APPROVAL_ID='POLICY-DISPOSABLE-TEST'; };

  it('requires auth before upload and rejects body owner injection', async () => {
    const parse = vi.spyOn(FileParserFactory, 'getParser');
    await request(app).post('/api/v1/interviews/generate-from-jd').attach('jdFile',Buffer.from('malformed'),{filename:'private.doc',contentType:'application/msword'}).expect(401);
    expect(parse).not.toHaveBeenCalled();
    const owner=await user();
    await request(app).post('/api/v1/interviews/generate-from-jd').set('Authorization',token(owner))
      .field('userId',new mongoose.Types.ObjectId().toString()).attach('jdFile',docx(),{filename:'safe.docx',contentType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}).expect(400);
    expect(await InterviewSessionModel.countDocuments()).toBe(0);
  });
  it('blocks cross-user and Admin raw read/generate/submit/progress/stream at HTTP and service boundaries', async () => {
    const {session,ownerId}=await fixture(); const other=await user(),admin=await user('ADMIN');
    for(const actor of [other,admin]) {
      for(const action of ['', '/stream']) await request(app).get(`/api/v1/interviews/${session.id}${action}`).set('Authorization',token(actor)).expect(403);
      await request(app).post(`/api/v1/interviews/${session.id}/generate`).set('Authorization',token(actor)).expect(403);
      for(const action of ['submit','progress']) await request(app).post(`/api/v1/interviews/${session.id}/${action}`)
        .set('Authorization',token(actor)).send({answers:[{questionId:new mongoose.Types.ObjectId().toString(),candidateAnswer:'CROSS_USER_CANARY'}]}).expect(403);
    }
    const service=new InterviewService(repo);
    await expect(service.getInterviewSession(session.id,other.id)).rejects.toMatchObject({code:'AUTH_FORBIDDEN'});
    await expect(repo.findById(session.id)).rejects.toMatchObject({code:'AUTH_FORBIDDEN'});
    expect((await service.getInterviewSession(session.id,ownerId)).setupData.jdText).toBe('OWNER_PRIVATE_JD');
  });
  it('blocks cross-session question IDs before writing any answer', async () => {
    const a=await fixture(),b=await fixture(); await setStatus(a.session.id,'IN_PROGRESS');
    const answers=[...a.qs.slice(0,4),b.qs[0]].map((q,i)=>({questionId:q.id,state:'ANSWERED' as const,candidateAnswer:i===4?'CROSS_USER_CANARY':'SHOULD_NOT_WRITE'}));
    await expect(workflow.submitAnswers(a.session.id,a.ownerId,'cross-session-submit-01',0,answers)).rejects.toMatchObject({code:'VALIDATION_ERROR'});
    expect((await a.scoped.findById(a.session.id))!.questions!.every(q=>q.candidateAnswer===null)).toBe(true);
    expect((await b.scoped.findById(b.session.id))!.questions![0].candidateAnswer).toBeNull();
    expect(await OperationRecordModel.countDocuments()).toBe(0);
  });
  it('keeps raw content out of Admin metadata DTOs', async () => {
    await fixture(); const admin=await user('ADMIN');
    for(const endpoint of ['/api/v1/admin/users','/api/v1/admin/metrics?from=2026-01-01&to=2027-01-01']) {
      const result=await request(app).get(endpoint).set('Authorization',token(admin)).expect(200);
      expect(JSON.stringify(result.body)).not.toMatch(/OWNER_PRIVATE_JD|jdText|candidateAnswer|providerPayload|passwordHash/);
    }
  });
  it('stores only minimized extracted text and releases original buffer on success/failure', async () => {
    const owner=await user(); const service=new InterviewService(repo);
    const buffer=docx('Mô tả công việc\nBuild APIs for the payment platform.\nYêu cầu\nNode.js, at least 2 years of experience.\nEmail: private.person@example.invalid');
    const session=await service.createInterviewSessionFromJD(validSetup(),buffer,'application/vnd.openxmlformats-officedocument.wordprocessingml.document',owner.id);
    expect(buffer.every(byte=>byte===0)).toBe(true);
    expect(session.setupData.jdText).not.toContain('private.person@example.invalid');
    const invalid=Buffer.from('%PDF-malformed');
    await expect(service.createInterviewSessionFromJD({},invalid,'application/pdf',owner.id)).rejects.toMatchObject({code:'FILE_PARSE_FAILED'});
    expect(invalid.every(byte=>byte===0)).toBe(true);
  });
  it('Outbox flow keeps only IDs in the queue, validates output and sets terminal timestamps', async () => {
    const f=await fixture(); await setStatus(f.session.id,'IN_PROGRESS');
    const answers=f.qs.map(q=>({questionId:q.id,state:'ANSWERED' as const,candidateAnswer:'PRIVATE_ANSWER_CONTENT'}));
    const receipt=await workflow.submitAnswers(f.session.id,f.ownerId,'outbox-ids-only-key-01',0,answers);
    // Hang doi chi mang id; noi dung cau tra loi nam o InterviewSubmission (khong di qua Agenda/Outbox).
    const queued=JSON.stringify(await OutboxEventModel.find().lean())+JSON.stringify(await OperationRecordModel.find().lean());
    expect(queued).not.toContain('PRIVATE_');
    await processor(mock).process(receipt.operationId,'SUBMIT_ANSWERS');
    const done=await InterviewSessionModel.findById(f.session.id).lean();
    expect(done).toMatchObject({status:'COMPLETED',overallScore:8});
    expect(done!.dimensions).toHaveLength(4);
    expect(done!.contentPurgeAt!.getTime()-done!.terminalAt!.getTime()).toBe(30*DAY_MS);
    expect(done!.recordPurgeAt!.getTime()-done!.terminalAt!.getTime()).toBe(365*DAY_MS);
  });
  // M1: test "does not persist malformed provider output from sync or background paths" da xoa; luong Outbox
  // duoc kiem boi tests/interview/interview-concurrency "turns invalid provider JSON/schema into a safe terminal failure".
  it('fails closed without approval and defaults to a bounded dry run', async () => {
    const f=await fixture(); await markTerminal(f.session.id,'COMPLETED');
    const now=new Date(Date.now()+31*DAY_MS);
    const result=await runRetentionBatch({now,limit:1});
    expect(result).toMatchObject({dryRun:true,contentEligible:1,contentPurged:0});
    expect((await f.scoped.findById(f.session.id))!.setupData.jdText).toBe('OWNER_PRIVATE_JD');
    await expect(runRetentionBatch({dryRun:false,now})).rejects.toMatchObject({code:'RETENTION_DISABLED'});
    process.env.RETENTION_MUTATION_ENABLED='true'; expect(()=>getEnv()).toThrow('policy reference');
  });
  it('rejects foreign evaluation question IDs in the worker before feedback persistence', async () => {
    const f=await fixture(),foreign=await fixture(); await setStatus(f.session.id,'IN_PROGRESS');
    const provider={evaluateAnswers:vi.fn(async()=>({data:{
      evaluations:f.qs.map((q,i)=>({questionId:i===0?foreign.qs[0].id:q.id,score:8,feedback:{en:'Feedback',vi:'Nhận xét'}})),
      overallScore:8,dimensions:['TECHNICAL_ACCURACY','PROBLEM_SOLVING','COMMUNICATION','PRACTICAL_APPLICATION'].map(name=>({name,score:8,reasoning:'Reason'})),learningPath:[],
    },audit:{promptTokenCount:1,candidatesTokenCount:1,totalTokenCount:2}}))};
    const receipt=await workflow.submitAnswers(f.session.id,f.ownerId,'foreign-eval-ids-key-1',0,
      f.qs.map(q=>({questionId:q.id,state:'ANSWERED' as const,candidateAnswer:'Technical answer'})));
    await processor(provider).process(receipt.operationId,'SUBMIT_ANSWERS');
    expect(await InterviewSessionModel.findById(f.session.id).lean()).toMatchObject({status:'FAILED',failedStage:'EVALUATION'});
    expect((await f.scoped.findById(f.session.id))!.questions!.every(q=>q.score===null)).toBe(true);
    expect((await foreign.scoped.findById(foreign.session.id))!.questions!.every(q=>q.score===null)).toBe(true);
  });
  it('purges fields idempotently, preserves summaries/answers and never touches non-due sessions', async () => {
    const due=await fixture(),pending=await fixture(); await markTerminal(due.session.id,'COMPLETED');
    await InterviewSessionModel.collection.updateOne({_id:new mongoose.Types.ObjectId(due.session.id)},{$set:{providerPayload:'PRIVATE_PROVIDER'}});
    const original=await pending.scoped.findById(pending.session.id); approve();
    const now=new Date(Date.now()+31*DAY_MS);
    expect((await runRetentionBatch({dryRun:false,now})).contentPurged).toBe(1);
    const stored=await InterviewSessionModel.collection.findOne({_id:new mongoose.Types.ObjectId(due.session.id)});
    expect(stored!.setupData.jdText).toBeUndefined(); expect(stored!.providerPayload).toBeUndefined();
    expect(await InterviewQuestionModel.countDocuments({sessionId:due.session.id})).toBe(5);
    expect((await runRetentionBatch({dryRun:false,now})).contentPurged).toBe(0);
    expect(await pending.scoped.findById(pending.session.id)).toEqual(original);
    expect(JSON.stringify(await RetentionRun.find().lean())).not.toMatch(/OWNER_PRIVATE|PRIVATE_PROVIDER|jdText/);
  });
  it('record purge is exact, bounded and atomic with aggregate audit', async () => {
    const first=await fixture(),second=await fixture(),pending=await fixture();
    for(const f of [first,second]) await markTerminal(f.session.id,'COMPLETED');
    approve(); const now=new Date(Date.now()+366*DAY_MS);
    const before=await InterviewQuestionModel.countDocuments();
    const fail=vi.spyOn(RetentionRun,'create').mockRejectedValueOnce(new Error('SENTINEL_AUDIT_FAILURE'));
    await expect(runRetentionBatch({dryRun:false,now,limit:1})).rejects.toMatchObject({code:'RETENTION_BATCH_FAILED'});fail.mockRestore();
    expect(await InterviewQuestionModel.countDocuments()).toBe(before);
    expect(await InterviewSessionModel.countDocuments()).toBe(3);
    expect((await runRetentionBatch({dryRun:false,now,limit:1})).recordsPurged).toBe(1);
    expect(await InterviewQuestionModel.countDocuments()).toBe(10);
    expect((await runRetentionBatch({dryRun:false,now})).recordsPurged).toBe(1);
    expect((await runRetentionBatch({dryRun:false,now})).recordsPurged).toBe(0);
    expect((await pending.scoped.findById(pending.session.id))!.questions).toHaveLength(5);
  });
});
