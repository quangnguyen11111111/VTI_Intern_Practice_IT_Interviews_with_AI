// Tác dụng: Kiểm thử "cầu dao" AI: tạm ngắt khi lỗi liên tục, mở lại sau thời gian chờ.
import 'reflect-metadata';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { AiAvailabilityService } from '../../src/services/ai/AiAvailabilityService';
import { AiSettingsModel, AI_SETTINGS_KEY } from '../../src/models/ai-settings.model';

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

afterEach(async () => {
  await AiSettingsModel.deleteMany({});
  vi.useRealTimers();
});

const OP = 'GENERATE_QUESTIONS';

describe('AiAvailabilityService', () => {
  const service = new AiAvailabilityService();

  it('reports available when there is no circuit state yet for the operation', async () => {
    expect(await service.isAvailable(OP)).toBe(true);
  });

  it('stays CLOSED (available) for failures below the threshold', async () => {
    await service.recordFailure(OP);
    await service.recordFailure(OP);
    expect(await service.isAvailable(OP)).toBe(true);
    const settings = await AiSettingsModel.findOne({ key: AI_SETTINGS_KEY }).lean();
    expect(settings?.providerCircuitState[0].status).toBe('CLOSED');
    expect(settings?.providerCircuitState[0].consecutiveFailures).toBe(2);
  });

  it('OPENS the circuit (unavailable) after reaching the failure threshold', async () => {
    await service.recordFailure(OP);
    await service.recordFailure(OP);
    await service.recordFailure(OP);
    expect(await service.isAvailable(OP)).toBe(false);
    const settings = await AiSettingsModel.findOne({ key: AI_SETTINGS_KEY }).lean();
    expect(settings?.providerCircuitState[0].status).toBe('OPEN');
  });

  it('transitions OPEN -> HALF_OPEN once the cooldown has elapsed, and reports available again', async () => {
    await service.recordFailure(OP);
    await service.recordFailure(OP);
    await service.recordFailure(OP);
    expect(await service.isAvailable(OP)).toBe(false);

    await AiSettingsModel.updateOne(
      { key: AI_SETTINGS_KEY, 'providerCircuitState.operation': OP },
      { $set: { 'providerCircuitState.$.nextRetryAt': new Date(Date.now() - 1000) } }
    );

    expect(await service.isAvailable(OP)).toBe(true);
    const settings = await AiSettingsModel.findOne({ key: AI_SETTINGS_KEY }).lean();
    expect(settings?.providerCircuitState[0].status).toBe('HALF_OPEN');
  });

  it('recordSuccess resets the circuit back to CLOSED with zero consecutive failures', async () => {
    await service.recordFailure(OP);
    await service.recordFailure(OP);
    await service.recordFailure(OP);
    await service.recordSuccess(OP);

    expect(await service.isAvailable(OP)).toBe(true);
    const settings = await AiSettingsModel.findOne({ key: AI_SETTINGS_KEY }).lean();
    expect(settings?.providerCircuitState[0].status).toBe('CLOSED');
    expect(settings?.providerCircuitState[0].consecutiveFailures).toBe(0);
  });

  it('tracks independent circuit state per operation', async () => {
    await service.recordFailure('EVALUATE_ANSWERS');
    expect(await service.isAvailable(OP)).toBe(true);
    expect(await service.isAvailable('EVALUATE_ANSWERS')).toBe(true);
  });
});
