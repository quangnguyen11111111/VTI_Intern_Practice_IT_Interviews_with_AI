// Tác dụng: Máy dựng hình giả cho test (NODE_ENV=test): ghi lại mọi lệnh vào `MockAvatarRenderer.calls`,
//   giả lập lỗi bằng `MockAvatarRenderer.failNext`.
import { injectable } from 'tsyringe';
import { AvatarAudio, AvatarHealth, AvatarRendererError, AvatarRendererErrorCode, AvatarSdp, IAvatarRenderer } from './IAvatarRenderer';

export interface MockAvatarCall {
  op: 'health' | 'openSession' | 'speak' | 'interrupt' | 'nod' | 'isSpeaking' | 'closeSession';
  rendererSessionId?: string;
  audioBytes?: number;
}

@injectable()
export class MockAvatarRenderer implements IAvatarRenderer {
  readonly name = 'mock' as const;
  static calls: MockAvatarCall[] = [];
  // Lan goi ke tiep (bat ky lenh nao) nem loi nay roi tu xoa.
  static failNext: AvatarRendererErrorCode | null = null;
  private static seq = 0;

  static reset(): void {
    MockAvatarRenderer.calls = [];
    MockAvatarRenderer.failNext = null;
  }

  private record(call: MockAvatarCall): void {
    MockAvatarRenderer.calls.push(call);
    const failure = MockAvatarRenderer.failNext;
    if (failure) {
      MockAvatarRenderer.failNext = null;
      throw new AvatarRendererError(failure, `mock ${failure}`);
    }
  }

  async health(): Promise<AvatarHealth> {
    this.record({ op: 'health' });
    return { ok: true, sessions: 0 };
  }

  async openSession(offer: AvatarSdp) {
    this.record({ op: 'openSession' });
    MockAvatarRenderer.seq += 1;
    return { answer: { sdp: `${offer.sdp}\r\na=mock-answer`, type: 'answer' as const }, rendererSessionId: `mock-${MockAvatarRenderer.seq}` };
  }

  async speak(rendererSessionId: string, audio: AvatarAudio): Promise<void> {
    this.record({ op: 'speak', rendererSessionId, audioBytes: audio.buffer.length });
  }

  async interrupt(rendererSessionId: string): Promise<void> {
    this.record({ op: 'interrupt', rendererSessionId });
  }

  async nod(rendererSessionId: string): Promise<boolean> {
    this.record({ op: 'nod', rendererSessionId });
    return true;
  }

  async isSpeaking(rendererSessionId: string): Promise<boolean> {
    this.record({ op: 'isSpeaking', rendererSessionId });
    return false;
  }

  async closeSession(rendererSessionId: string): Promise<void> {
    this.record({ op: 'closeSession', rendererSessionId });
  }
}
