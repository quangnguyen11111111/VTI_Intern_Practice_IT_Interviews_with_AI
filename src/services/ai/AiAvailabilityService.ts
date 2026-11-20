// Tác dụng: Circuit breaker nhẹ theo operation dựa trên `AiSettings.providerCircuitState`.
import { injectable } from 'tsyringe';
import { AiSettingsModel, AI_SETTINGS_KEY, ProviderCircuitStatus } from '../../models/ai-settings.model';

// Nguong de mo circuit: sau tung nay loi lien tiep, coi provider la "chet" trong mot khoang nghi.
const FAILURE_THRESHOLD = 3;
const OPEN_COOLDOWN_MS = 2 * 60 * 1000;

// Circuit breaker nhe dung chung AiSettings.providerCircuitState (da co san tu truoc, chua ai dung).
// QuestionSelectionService (B6, tang 4) hoi isAvailable() truoc khi goi AI de sinh AI_DRAFT, de khong
// doi timeout that bai khi Gemini/Ollama dang that su down — tra loi nhanh va nhay sang tang 5.
@injectable()
export class AiAvailabilityService {
  async isAvailable(operation: string): Promise<boolean> {
    const settings = await AiSettingsModel.findOne({ key: AI_SETTINGS_KEY }).lean();
    const state = settings?.providerCircuitState.find((entry) => entry.operation === operation);
    if (!state) return true;
    if (state.status === 'CLOSED') return true;
    if (state.status === 'HALF_OPEN') return true;
    // OPEN: con "song" tro lai sau khi het thoi gian nghi (nextRetryAt), chuyen sang HALF_OPEN de tho mot lan thu.
    if (state.nextRetryAt && state.nextRetryAt.getTime() <= Date.now()) {
      await AiSettingsModel.updateOne(
        { key: AI_SETTINGS_KEY, 'providerCircuitState.operation': operation },
        { $set: { 'providerCircuitState.$.status': 'HALF_OPEN' as ProviderCircuitStatus } }
      );
      return true;
    }
    return false;
  }

  async recordSuccess(operation: string): Promise<void> {
    await AiSettingsModel.updateOne(
      { key: AI_SETTINGS_KEY, 'providerCircuitState.operation': operation },
      {
        $set: {
          'providerCircuitState.$.status': 'CLOSED' as ProviderCircuitStatus,
          'providerCircuitState.$.consecutiveFailures': 0,
          'providerCircuitState.$.openedAt': null,
          'providerCircuitState.$.nextRetryAt': null,
        },
      }
    );
  }

  async recordFailure(operation: string): Promise<void> {
    const settings = await AiSettingsModel.findOneAndUpdate(
      { key: AI_SETTINGS_KEY },
      { $setOnInsert: { key: AI_SETTINGS_KEY, dailyTokenCeiling: 0 } },
      { upsert: true, returnDocument: 'after' }
    );

    const existing = settings.providerCircuitState.find((entry) => entry.operation === operation);
    const consecutiveFailures = (existing?.consecutiveFailures ?? 0) + 1;
    const now = new Date();
    const shouldOpen = consecutiveFailures >= FAILURE_THRESHOLD;
    const nextState = {
      operation,
      status: (shouldOpen ? 'OPEN' : existing?.status ?? 'CLOSED') as ProviderCircuitStatus,
      consecutiveFailures,
      openedAt: shouldOpen ? now : existing?.openedAt ?? null,
      nextRetryAt: shouldOpen ? new Date(now.getTime() + OPEN_COOLDOWN_MS) : existing?.nextRetryAt ?? null,
    };

    if (existing) {
      await AiSettingsModel.updateOne(
        { key: AI_SETTINGS_KEY, 'providerCircuitState.operation': operation },
        {
          $set: {
            'providerCircuitState.$.status': nextState.status,
            'providerCircuitState.$.consecutiveFailures': nextState.consecutiveFailures,
            'providerCircuitState.$.openedAt': nextState.openedAt,
            'providerCircuitState.$.nextRetryAt': nextState.nextRetryAt,
          },
        }
      );
    } else {
      await AiSettingsModel.updateOne({ key: AI_SETTINGS_KEY }, { $push: { providerCircuitState: nextState } });
    }
  }
}
