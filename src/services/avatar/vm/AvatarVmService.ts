// Tác dụng: Admin bật/tắt máy GPU L4 người phỏng vấn ảo ngay trên giao diện web (AVATAR-1), không cần vào Google
//   Cloud Console: xem trạng thái VM + Ditto, Bật = start VM cố định, Tắt = stop VM (giữ đĩa + IP tĩnh). Ghi audit.
/*
 * ĐỌC THEO LUỒNG (AVATAR-1, 08/12/2026)
 * ← Được gọi từ: controllers/admin-avatar-server.controller.ts (/admin/avatar-server/*, chỉ admin).
 * Mô hình: MỘT VM cố định (AVATAR_VM_NAME, tạo một lần bằng "avatar-server.sh start"). Tắt chỉ DỪNG máy, không xoá;
 *          Bật mở lại đúng máy đó. Bộ tự tắt trên VM (vm/idle_watch.sh) và giới hạn 6h cũng chỉ dừng máy, nên mọi đường
 *          tắt đều quay về cùng một trạng thái "đã tắt" mà nút Bật mở lại được.
 * status : tìm VM ở các zone AVATAR_GCP_ZONES → RUNNING thì hỏi thêm Ditto (renderer.health) → gộp thành phase
 *          MISSING | OFF | STARTING | BOOTING | READY | STOPPING. Ditto sẵn sàng → đóng cầu dao `avatar`.
 * start  : VM đang tắt → gọi start, chạy NỀN (Google mất ~30–60 s, rồi Ditto khởi động thêm vài phút); trả 202 ngay,
 *          giao diện hỏi lại status mỗi 10 giây. Zone hết GPU L4 → việc nền báo STOCKOUT, bấm lại sau.
 * stop   : VM đang chạy → gọi stop (nền).
 * Trạng thái việc nền nằm trong bộ nhớ (1 tiến trình backend, như AvatarService); trạng thái VM luôn đọc thẳng từ
 * Google nên backend khởi động lại giữa chừng vẫn hiện đúng.
 */
import { inject, singleton } from 'tsyringe';
import { getEnv } from '../../../config/env';
import { AppError } from '../../../utils/AppError';
import { logger } from '../../../infrastructure/logging/logger';
import { AuditAction } from '../../../models/audit-log.model';
import { IAuditService } from '../../interfaces/IAuditService';
import { AiAvailabilityService } from '../../ai/AiAvailabilityService';
import { AVATAR_OPERATION } from '../AvatarService';
import { IAvatarRenderer } from '../providers/IAvatarRenderer';
import { AvatarVmGatewayError, AvatarVmGatewayErrorKind, AvatarVmInstance, IAvatarVmGateway } from './IAvatarVmGateway';

// MISSING = chưa có VM (chạy "avatar-server.sh start" một lần để tạo); OFF = đã tắt; STARTING = Google đang bật;
// BOOTING = VM chạy, Ditto chưa trả lời; READY = dùng được; STOPPING = đang tắt
export type AvatarVmPhase = 'MISSING' | 'OFF' | 'STARTING' | 'BOOTING' | 'READY' | 'STOPPING';

export interface AvatarVmJob {
  kind: 'START' | 'STOP';
  startedAt: string;
  finishedAt?: string;
  error?: AvatarVmGatewayErrorKind;
}

export interface AvatarVmStatus {
  enabled: boolean;                    // AVATAR_VM_CONTROL=enabled
  phase: AvatarVmPhase;
  vm: AvatarVmInstance | null;
  autoStopAt?: string;                 // Google tự dừng VM lúc này (max-run 6h)
  rendererConfigured: boolean;         // AVATAR_PROVIDER=livetalking: backend có gọi được Ditto không
  rendererReady: boolean;
  sessions: number;                    // số phiên video đang mở trên máy GPU
  job: AvatarVmJob | null;             // việc bật/tắt gần nhất và lỗi nếu có
}

export interface AvatarVmActor {
  actorId: string;
  requestId: string;
}

const STARTING_STATUSES = new Set(['PROVISIONING', 'STAGING']);
const STOPPING_STATUSES = new Set(['STOPPING', 'SUSPENDING']);
const OFF_STATUSES = new Set(['TERMINATED', 'STOPPED', 'SUSPENDED']);

const errorKind = (error: unknown): AvatarVmGatewayErrorKind =>
  error instanceof AvatarVmGatewayError ? error.kind : 'OTHER';

@singleton()
export class AvatarVmService {
  private job: AvatarVmJob | null = null;
  private running: Promise<void> | null = null;

  constructor(
    @inject('IAvatarVmGateway') private readonly gateway: IAvatarVmGateway,
    @inject('IAvatarRenderer') private readonly renderer: IAvatarRenderer,
    @inject('IAuditService') private readonly audit: IAuditService,
    @inject(AiAvailabilityService) private readonly availability: AiAvailabilityService,
  ) {}

  private zones(): string[] {
    return getEnv().AVATAR_GCP_ZONES.split(',').map((z) => z.trim()).filter(Boolean);
  }

  private ensureEnabled(): void {
    if (getEnv().AVATAR_VM_CONTROL !== 'enabled') {
      throw new AppError('Chưa cấu hình điều khiển máy GPU (AVATAR_VM_CONTROL)', 503, 'AVATAR_VM_CONTROL_DISABLED');
    }
  }

  // Lỗi Google lúc admin bấm → 502 kèm loại lỗi; không đưa thông báo thô của Google ra ngoài
  private gcpError(error: unknown): AppError {
    const kind = errorKind(error);
    logger.warn('avatar.vm_failed', { reasonCode: `REQUEST_${kind}` });
    return new AppError(`Google Cloud từ chối thao tác (${kind})`, 502, `AVATAR_VM_GCP_${kind}`);
  }

  /** VM cố định ở zone nào (chỉ có một VM tên AVATAR_VM_NAME). */
  async findInstance(): Promise<AvatarVmInstance | null> {
    const found = await Promise.all(this.zones().map((z) => this.gateway.getInstance(z)));
    return found.find((vm): vm is AvatarVmInstance => vm !== null) ?? null;
  }

  async status(): Promise<AvatarVmStatus> {
    const env = getEnv();
    const result: AvatarVmStatus = {
      enabled: env.AVATAR_VM_CONTROL === 'enabled',
      phase: 'MISSING',
      vm: null,
      rendererConfigured: env.AVATAR_PROVIDER === 'livetalking',
      rendererReady: false,
      sessions: 0,
      job: this.job ? { ...this.job } : null,
    };
    if (!result.enabled) return result;

    let vm: AvatarVmInstance | null;
    try {
      vm = await this.findInstance();
    } catch (error) {
      throw this.gcpError(error);
    }
    result.vm = vm;
    if (vm?.status === 'RUNNING') {
      if (vm.startedAt && vm.maxRunSeconds) {
        result.autoStopAt = new Date(Date.parse(vm.startedAt) + vm.maxRunSeconds * 1000).toISOString();
      }
      try {
        const health = await this.renderer.health(AbortSignal.timeout(3000));
        result.rendererReady = health.ok;
        result.sessions = health.sessions;
      } catch {
        result.rendererReady = false;
      }
      // Ditto đã lên: đóng cầu dao để người dùng có video ngay (cầu dao có thể còn mở từ lúc máy tắt)
      if (result.rendererReady) await this.availability.recordSuccess(AVATAR_OPERATION).catch(() => undefined);
    }
    result.phase = this.phaseOf(vm, result.rendererReady);
    return result;
  }

  private phaseOf(vm: AvatarVmInstance | null, rendererReady: boolean): AvatarVmPhase {
    const busy = this.running !== null ? this.job?.kind : undefined;
    if (!vm) return 'MISSING';
    if (vm.status === 'RUNNING') {
      if (busy === 'STOP') return 'STOPPING';
      return rendererReady ? 'READY' : 'BOOTING';
    }
    if (STARTING_STATUSES.has(vm.status)) return 'STARTING';
    if (STOPPING_STATUSES.has(vm.status)) return 'STOPPING';
    // Đã tắt; đang có lệnh bật chạy nền thì báo "đang bật" ngay (Google chưa kịp đổi trạng thái)
    return busy === 'START' ? 'STARTING' : 'OFF';
  }

  /** Bật máy GPU: trả ngay, Google bật máy chạy nền. */
  async start(actor: AvatarVmActor): Promise<AvatarVmJob> {
    const vm = await this.prepare(actor, 'START_AVATAR_VM');
    if (!OFF_STATUSES.has(vm.status)) {
      await this.writeAudit(actor, 'START_AVATAR_VM', 'FAILURE', 'AVATAR_VM_NOT_OFF');
      throw new AppError(`Máy GPU đang ở trạng thái ${vm.status}, không cần bật`, 409, 'AVATAR_VM_NOT_OFF');
    }
    await this.writeAudit(actor, 'START_AVATAR_VM', 'SUCCESS');
    return this.runJob('START', () => this.gateway.startInstance(vm.zone));
  }

  /** Tắt máy GPU (dừng, giữ đĩa + IP tĩnh): trả ngay, Google dừng máy chạy nền. */
  async stop(actor: AvatarVmActor): Promise<AvatarVmJob> {
    const vm = await this.prepare(actor, 'STOP_AVATAR_VM');
    if (OFF_STATUSES.has(vm.status) || STOPPING_STATUSES.has(vm.status)) {
      await this.writeAudit(actor, 'STOP_AVATAR_VM', 'FAILURE', 'AVATAR_VM_ALREADY_OFF');
      throw new AppError('Máy GPU đã tắt', 409, 'AVATAR_VM_ALREADY_OFF');
    }
    await this.writeAudit(actor, 'STOP_AVATAR_VM', 'SUCCESS');
    return this.runJob('STOP', () => this.gateway.stopInstance(vm.zone));
  }

  // Kiểm tra chung của Bật / Tắt: đã cấu hình, không có việc dở, đọc được VM, VM tồn tại
  private async prepare(actor: AvatarVmActor, action: AuditAction): Promise<AvatarVmInstance> {
    this.ensureEnabled();
    if (this.running) throw new AppError('Máy GPU đang bật/tắt, chờ xong rồi thử lại', 409, 'AVATAR_VM_BUSY');
    let vm: AvatarVmInstance | null;
    try {
      vm = await this.findInstance();
    } catch (error) {
      await this.writeAudit(actor, action, 'FAILURE', `GCP_${errorKind(error)}`);
      throw this.gcpError(error);
    }
    if (!vm) {
      await this.writeAudit(actor, action, 'FAILURE', 'AVATAR_VM_NOT_FOUND');
      throw new AppError('Chưa có máy GPU: chạy "avatar-server.sh start" một lần để tạo', 409, 'AVATAR_VM_NOT_FOUND');
    }
    return vm;
  }

  /** Chờ việc nền hiện tại xong (dùng trong test). */
  async waitForJob(): Promise<void> {
    await this.running;
  }

  private runJob(kind: AvatarVmJob['kind'], work: () => Promise<void>): AvatarVmJob {
    const job: AvatarVmJob = { kind, startedAt: new Date().toISOString() };
    this.job = job;
    this.running = (async () => {
      try {
        await work();
        logger.info('avatar.vm_job_finished', { reasonCode: kind });
      } catch (error) {
        job.error = errorKind(error);
        logger.warn('avatar.vm_failed', { reasonCode: `${kind}_${job.error}` });
      } finally {
        job.finishedAt = new Date().toISOString();
        this.running = null;
      }
    })();
    return { ...job };
  }

  private async writeAudit(actor: AvatarVmActor, action: AuditAction, outcome: 'SUCCESS' | 'FAILURE', reason?: string) {
    await this.audit.createAuditLog({
      actorId: actor.actorId,
      resourceType: 'AVATAR_VM',
      action,
      outcome,
      requestId: actor.requestId,
      reason,
    });
  }
}
