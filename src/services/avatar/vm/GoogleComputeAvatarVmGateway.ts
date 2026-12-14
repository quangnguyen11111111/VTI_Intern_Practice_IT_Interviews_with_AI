// Tác dụng: Gọi Google Compute Engine API (thư viện @google-cloud/compute) bằng service account riêng
//   (AVATAR_GCP_KEY_FILE) để xem / bật (start) / tắt (stop) máy GPU người phỏng vấn ảo cố định. Không chứa logic
//   nghiệp vụ (chặn bấm trùng, gộp trạng thái...): phần đó ở AvatarVmService.
import { injectable } from 'tsyringe';
import { InstancesClient, ZoneOperationsClient } from '@google-cloud/compute';
import { getEnv } from '../../../config/env';
import { AvatarVmGatewayError, AvatarVmInstance, IAvatarVmGateway } from './IAvatarVmGateway';

// Thông báo Google trả khi zone hết GPU lúc bật máy
const STOCKOUT_RE = /stockout|ZONE_RESOURCE_POOL_EXHAUSTED|does not have enough resources/i;

type GoogleError = { code?: number | string; message?: string };

// Thao tác zone (start/stop) trả về "extended operation" KHÔNG có .promise() dù khai báo kiểu ghi là LROperation
// (thư viện bản 6, phát hiện khi thử thật 08/12/2026). Phải hỏi ZoneOperationsClient.wait tới khi DONE.
type ZoneOperation = { name?: string | null; status?: string | number | null; error?: { errors?: Array<{ code?: string | null; message?: string | null }> | null } | null };
const OPERATION_TIMEOUT_MS = 5 * 60_000;
// status có thể là chữ "DONE" hoặc số enum (Operation.Status.DONE = 2104194) tuỳ cách thư viện giải mã
const isDone = (status: ZoneOperation['status']): boolean => status === 'DONE' || status === 2104194;

// Lỗi từ thư viện có code số (HTTP 403/404 hoặc gRPC 7/5) và message; chỉ giữ phân loại, không đưa message thô ra API
export function classifyComputeError(error: unknown): AvatarVmGatewayError {
  const e = (error ?? {}) as GoogleError;
  const message = String(e.message ?? error ?? '');
  const code = Number(e.code);
  if (STOCKOUT_RE.test(message)) return new AvatarVmGatewayError('STOCKOUT', message);
  if (code === 403 || code === 7 || /permission|forbidden|required '?compute\./i.test(message)) {
    return new AvatarVmGatewayError('PERMISSION', message);
  }
  if (code === 404 || code === 5 || /was not found|notFound/i.test(message)) return new AvatarVmGatewayError('NOT_FOUND', message);
  return new AvatarVmGatewayError('OTHER', message);
}

@injectable()
export class GoogleComputeAvatarVmGateway implements IAvatarVmGateway {
  private client?: InstancesClient;
  private operations?: ZoneOperationsClient;

  private options() {
    const env = getEnv();
    return { keyFilename: env.AVATAR_GCP_KEY_FILE || undefined, projectId: env.AVATAR_GCP_PROJECT };
  }

  // Tạo client lúc dùng lần đầu: AVATAR_VM_CONTROL=disabled thì không bao giờ đọc file khoá
  private instances(): InstancesClient {
    this.client ??= new InstancesClient(this.options());
    return this.client;
  }

  private zoneOperations(): ZoneOperationsClient {
    this.operations ??= new ZoneOperationsClient(this.options());
    return this.operations;
  }

  // Chờ thao tác xong (wait trả về sau tối đa ~2 phút hoặc khi DONE); thao tác lỗi (vd. hết GPU) → ném lỗi đã phân loại
  private async waitDone(zone: string, first: ZoneOperation): Promise<void> {
    let op = first;
    const deadline = Date.now() + OPERATION_TIMEOUT_MS;
    while (!isDone(op.status)) {
      if (!op.name) throw new AvatarVmGatewayError('OTHER', 'operation has no name');
      if (Date.now() > deadline) throw new AvatarVmGatewayError('OTHER', 'operation timeout');
      [op] = await this.zoneOperations().wait({ project: getEnv().AVATAR_GCP_PROJECT, zone, operation: op.name });
    }
    const errors = op.error?.errors ?? [];
    if (errors.length > 0) {
      throw classifyComputeError({ message: errors.map((e) => `${e.code ?? ''}: ${e.message ?? ''}`).join('; ') });
    }
  }

  private target(zone: string) {
    const env = getEnv();
    return { project: env.AVATAR_GCP_PROJECT, zone, instance: env.AVATAR_VM_NAME };
  }

  async getInstance(zone: string): Promise<AvatarVmInstance | null> {
    try {
      const [vm] = await this.instances().get(this.target(zone));
      const maxRun = vm.scheduling?.maxRunDuration?.seconds;
      return {
        zone,
        status: String(vm.status ?? 'UNKNOWN'),
        startedAt: vm.lastStartTimestamp ?? undefined,
        maxRunSeconds: maxRun !== undefined && maxRun !== null ? Number(maxRun) : undefined,
        provisioning: vm.scheduling?.provisioningModel ?? undefined,
      };
    } catch (error) {
      const classified = classifyComputeError(error);
      if (classified.kind === 'NOT_FOUND') return null;
      throw classified;
    }
  }

  async startInstance(zone: string): Promise<void> {
    try {
      const [operation] = await this.instances().start(this.target(zone));
      await this.waitDone(zone, (operation as { latestResponse?: ZoneOperation }).latestResponse ?? (operation as ZoneOperation));
    } catch (error) {
      if (error instanceof AvatarVmGatewayError) throw error;
      throw classifyComputeError(error);
    }
  }

  async stopInstance(zone: string): Promise<void> {
    try {
      const [operation] = await this.instances().stop(this.target(zone));
      await this.waitDone(zone, (operation as { latestResponse?: ZoneOperation }).latestResponse ?? (operation as ZoneOperation));
    } catch (error) {
      if (error instanceof AvatarVmGatewayError) throw error;
      throw classifyComputeError(error);
    }
  }
}
