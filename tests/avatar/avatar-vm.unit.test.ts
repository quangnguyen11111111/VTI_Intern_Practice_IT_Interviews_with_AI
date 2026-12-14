// Tác dụng: Kiểm thử AvatarVmService (AVATAR-1, admin bật/tắt máy GPU L4 cố định) với Compute Engine giả: bật/tắt
//   đúng máy ở đúng zone, gộp trạng thái (MISSING/OFF/STARTING/BOOTING/READY/STOPPING), chặn bấm trùng, báo lỗi
//   zone hết GPU, phân loại lỗi Google, tắt hẳn khi AVATAR_VM_CONTROL=disabled.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'avatar_vm_unit_access_secret_key_at_least_32_chars_1';
  process.env.JWT_REFRESH_SECRET = 'avatar_vm_unit_refresh_secret_key_at_least_32_chars_2';
  process.env.AVATAR_VM_CONTROL = 'enabled';
  process.env.AVATAR_GCP_PROJECT = 'test-project';
  process.env.AVATAR_GCP_ZONES = 'zone-b,zone-a,zone-c';
});

import 'reflect-metadata';
import { AvatarVmService } from '../../src/services/avatar/vm/AvatarVmService';
import { MockAvatarVmGateway } from '../../src/services/avatar/vm/MockAvatarVmGateway';
import { classifyComputeError } from '../../src/services/avatar/vm/GoogleComputeAvatarVmGateway';
import { IAvatarRenderer } from '../../src/services/avatar/providers/IAvatarRenderer';
import { IAuditService } from '../../src/services/interfaces/IAuditService';
import { AiAvailabilityService } from '../../src/services/ai/AiAvailabilityService';

const actor = { actorId: '64b000000000000000000001', requestId: '11111111-1111-4111-8111-111111111111' };

function setup(health: { ok: boolean; sessions: number } | Error = { ok: true, sessions: 1 }) {
  const renderer = {
    health: vi.fn(async () => {
      if (health instanceof Error) throw health;
      return health;
    }),
  } as unknown as IAvatarRenderer;
  const audit = { createAuditLog: vi.fn(async () => undefined), hasAudit: vi.fn(async () => false) } as unknown as IAuditService;
  const availability = { recordSuccess: vi.fn(async () => undefined) } as unknown as AiAvailabilityService;
  const service = new AvatarVmService(new MockAvatarVmGateway(), renderer, audit, availability);
  return { service, renderer, audit, availability };
}

const ops = (op: string) => MockAvatarVmGateway.calls.filter((c) => c.op === op);

beforeEach(() => MockAvatarVmGateway.reset());

describe('AvatarVmService.start', () => {
  it('máy đang tắt → bật đúng máy ở đúng zone, ghi audit', async () => {
    const { service, audit } = setup();
    MockAvatarVmGateway.vm = { zone: 'zone-a', status: 'TERMINATED' };
    const release = MockAvatarVmGateway.hold();
    const job = await service.start(actor);
    expect(job.kind).toBe('START');
    expect((await service.status()).phase).toBe('STARTING');
    release();
    await service.waitForJob();

    expect(ops('startInstance').map((c) => c.zone)).toEqual(['zone-a']);
    expect(MockAvatarVmGateway.vm?.status).toBe('RUNNING');
    expect(audit.createAuditLog).toHaveBeenCalledWith(expect.objectContaining({
      action: 'START_AVATAR_VM', outcome: 'SUCCESS', resourceType: 'AVATAR_VM', actorId: actor.actorId,
    }));
  });

  it('zone hết GPU L4 → việc nền báo STOCKOUT, máy vẫn OFF để bấm lại', async () => {
    const { service } = setup();
    MockAvatarVmGateway.vm = { zone: 'zone-a', status: 'TERMINATED' };
    MockAvatarVmGateway.failNext = { op: 'startInstance', kind: 'STOCKOUT' };
    await service.start(actor);
    await service.waitForJob();
    const status = await service.status();
    expect(status.phase).toBe('OFF');
    expect(status.job).toMatchObject({ kind: 'START', error: 'STOCKOUT' });
  });

  it('chưa có máy → 409 AVATAR_VM_NOT_FOUND, không gọi start', async () => {
    const { service, audit } = setup();
    await expect(service.start(actor)).rejects.toMatchObject({ statusCode: 409, code: 'AVATAR_VM_NOT_FOUND' });
    expect(ops('startInstance')).toHaveLength(0);
    expect(audit.createAuditLog).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'FAILURE', reason: 'AVATAR_VM_NOT_FOUND' }));
  });

  it('máy đang chạy → 409 AVATAR_VM_NOT_OFF', async () => {
    const { service } = setup();
    MockAvatarVmGateway.vm = { zone: 'zone-a', status: 'RUNNING' };
    await expect(service.start(actor)).rejects.toMatchObject({ statusCode: 409, code: 'AVATAR_VM_NOT_OFF' });
  });

  it('bấm Bật rồi bấm Tắt ngay khi chưa xong → 409 AVATAR_VM_BUSY', async () => {
    const { service } = setup();
    MockAvatarVmGateway.vm = { zone: 'zone-a', status: 'TERMINATED' };
    const release = MockAvatarVmGateway.hold();
    await service.start(actor);
    await expect(service.stop(actor)).rejects.toMatchObject({ statusCode: 409, code: 'AVATAR_VM_BUSY' });
    release();
    await service.waitForJob();
  });

  it('thiếu quyền khi đọc VM → 502 AVATAR_VM_GCP_PERMISSION + audit FAILURE', async () => {
    const { service, audit } = setup();
    MockAvatarVmGateway.failNext = { op: 'getInstance', kind: 'PERMISSION' };
    await expect(service.start(actor)).rejects.toMatchObject({ statusCode: 502, code: 'AVATAR_VM_GCP_PERMISSION' });
    expect(audit.createAuditLog).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'FAILURE', reason: 'GCP_PERMISSION' }));
  });
});

describe('AvatarVmService.stop', () => {
  it('máy đang chạy → dừng đúng máy (không xoá)', async () => {
    const { service, audit } = setup();
    MockAvatarVmGateway.vm = { zone: 'zone-c', status: 'RUNNING' };
    const release = MockAvatarVmGateway.hold();
    await service.stop(actor);
    expect((await service.status()).phase).toBe('STOPPING');
    release();
    await service.waitForJob();
    expect(MockAvatarVmGateway.vm).toMatchObject({ zone: 'zone-c', status: 'TERMINATED' });
    expect(ops('stopInstance').map((c) => c.zone)).toEqual(['zone-c']);
    expect(audit.createAuditLog).toHaveBeenCalledWith(expect.objectContaining({ action: 'STOP_AVATAR_VM', outcome: 'SUCCESS' }));
  });

  it('máy đã tắt → 409 AVATAR_VM_ALREADY_OFF', async () => {
    const { service } = setup();
    MockAvatarVmGateway.vm = { zone: 'zone-c', status: 'TERMINATED' };
    await expect(service.stop(actor)).rejects.toMatchObject({ statusCode: 409, code: 'AVATAR_VM_ALREADY_OFF' });
  });
});

describe('AvatarVmService.status', () => {
  it('RUNNING + Ditto trả lời → READY, đóng cầu dao avatar, tính giờ tự dừng', async () => {
    const { service, availability } = setup({ ok: true, sessions: 2 });
    MockAvatarVmGateway.vm = { zone: 'zone-a', status: 'RUNNING', startedAt: '2026-12-08T01:00:00.000Z', maxRunSeconds: 6 * 3600 };
    const status = await service.status();
    expect(status).toMatchObject({ phase: 'READY', rendererReady: true, sessions: 2 });
    expect(status.autoStopAt).toBe('2026-12-08T07:00:00.000Z');
    expect(availability.recordSuccess).toHaveBeenCalledWith('avatar');
  });

  it('RUNNING nhưng Ditto chưa lên → BOOTING', async () => {
    const { service } = setup(new Error('ECONNREFUSED'));
    MockAvatarVmGateway.vm = { zone: 'zone-a', status: 'RUNNING' };
    expect((await service.status()).phase).toBe('BOOTING');
  });

  it('chưa có máy → MISSING; STAGING → STARTING; TERMINATED → OFF; STOPPING → STOPPING', async () => {
    const { service } = setup();
    expect((await service.status()).phase).toBe('MISSING');
    for (const [status, phase] of [['STAGING', 'STARTING'], ['TERMINATED', 'OFF'], ['STOPPING', 'STOPPING']]) {
      MockAvatarVmGateway.vm = { zone: 'zone-b', status };
      expect((await service.status()).phase).toBe(phase);
    }
  });
});

describe('classifyComputeError', () => {
  it('phân loại hết hàng / thiếu quyền / không tìm thấy', () => {
    expect(classifyComputeError({ message: 'ZONE_RESOURCE_POOL_EXHAUSTED: The zone does not have enough resources' }).kind).toBe('STOCKOUT');
    expect(classifyComputeError({ code: 403, message: "Required 'compute.instances.start' permission" }).kind).toBe('PERMISSION');
    expect(classifyComputeError({ code: 404, message: 'The resource was not found' }).kind).toBe('NOT_FOUND');
    expect(classifyComputeError(new Error('socket hang up')).kind).toBe('OTHER');
  });
});

describe('AVATAR_VM_CONTROL=disabled', () => {
  it('bật/tắt trả 503, status báo enabled=false mà không gọi Google', async () => {
    const { service } = setup();
    // getEnv() đọc lại process.env mỗi lần gọi
    process.env.AVATAR_VM_CONTROL = 'disabled';
    try {
      await expect(service.start(actor)).rejects.toMatchObject({ statusCode: 503, code: 'AVATAR_VM_CONTROL_DISABLED' });
      await expect(service.stop(actor)).rejects.toMatchObject({ statusCode: 503 });
      expect((await service.status()).enabled).toBe(false);
      expect(MockAvatarVmGateway.calls).toHaveLength(0);
    } finally {
      process.env.AVATAR_VM_CONTROL = 'enabled';
    }
  });
});
