// Tác dụng: Compute Engine giả cho test (NODE_ENV=test): giữ VM trong bộ nhớ (`MockAvatarVmGateway.vm`), ghi lại mọi
//   lệnh vào `.calls`, giả lập lỗi (vd. zone hết GPU) bằng `.failNext`, giữ start/stop chưa xong bằng `.hold()`.
import { injectable } from 'tsyringe';
import { AvatarVmGatewayError, AvatarVmGatewayErrorKind, AvatarVmInstance, IAvatarVmGateway } from './IAvatarVmGateway';

export interface MockAvatarVmCall {
  op: 'getInstance' | 'startInstance' | 'stopInstance';
  zone: string;
}

@injectable()
export class MockAvatarVmGateway implements IAvatarVmGateway {
  static vm: AvatarVmInstance | null = null;
  static calls: MockAvatarVmCall[] = [];
  // Lần gọi kế tiếp có op này ném lỗi loại đó rồi tự xoá
  static failNext: { op: MockAvatarVmCall['op']; kind: AvatarVmGatewayErrorKind } | null = null;
  // Google thật mất vài chục giây: hold() giữ start/stop chưa xong tới khi gọi hàm trả về
  private static gate: Promise<void> | null = null;

  static hold(): () => void {
    let release!: () => void;
    MockAvatarVmGateway.gate = new Promise<void>((resolve) => { release = resolve; });
    return () => { MockAvatarVmGateway.gate = null; release(); };
  }

  static reset(): void {
    MockAvatarVmGateway.vm = null;
    MockAvatarVmGateway.calls = [];
    MockAvatarVmGateway.failNext = null;
    MockAvatarVmGateway.gate = null;
  }

  private record(call: MockAvatarVmCall): void {
    MockAvatarVmGateway.calls.push(call);
    const fail = MockAvatarVmGateway.failNext;
    if (fail && fail.op === call.op) {
      MockAvatarVmGateway.failNext = null;
      throw new AvatarVmGatewayError(fail.kind, `mock ${fail.kind}`);
    }
  }

  async getInstance(zone: string): Promise<AvatarVmInstance | null> {
    this.record({ op: 'getInstance', zone });
    const vm = MockAvatarVmGateway.vm;
    return vm && vm.zone === zone ? { ...vm } : null;
  }

  async startInstance(zone: string): Promise<void> {
    this.record({ op: 'startInstance', zone });
    await MockAvatarVmGateway.gate;
    if (MockAvatarVmGateway.vm?.zone === zone) {
      MockAvatarVmGateway.vm = { ...MockAvatarVmGateway.vm, status: 'RUNNING', startedAt: new Date().toISOString() };
    }
  }

  async stopInstance(zone: string): Promise<void> {
    this.record({ op: 'stopInstance', zone });
    await MockAvatarVmGateway.gate;
    if (MockAvatarVmGateway.vm?.zone === zone) MockAvatarVmGateway.vm = { ...MockAvatarVmGateway.vm, status: 'TERMINATED' };
  }
}
