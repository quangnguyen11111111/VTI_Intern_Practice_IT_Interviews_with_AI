// Tác dụng: Gọi máy dựng hình trên VM GPU qua API kiểu LiveTalking (Ditto mặc định từ 07/12/2026, hoặc LiveTalking +
//   MuseTalk; cùng API): /offer, /humanaudio, /interrupt_talk, /nod (chỉ Ditto), /is_speaking, /close_session, /api/admin/sessions;
//   header X-Avatar-Token, timeout AVATAR_TIMEOUT_MS.
// CALL-1 C3. LiveTalking tra loi dang {code: 0|-1, msg, data}; rieng /offer tra {sdp, type, sessionid}.
// /close_session va kiem token la ban va cua du an (scripts/avatar-server/vm/run_livetalking.py).
import { injectable } from 'tsyringe';
import { getEnv } from '../../../config/env';
import {
  AvatarAudio,
  AvatarHealth,
  AvatarRendererError,
  AvatarSdp,
  IAvatarRenderer,
} from './IAvatarRenderer';

interface LiveTalkingReply {
  code?: number;
  msg?: string;
  data?: unknown;
  sdp?: string;
  type?: string;
  sessionid?: string | number;
}

@injectable()
export class LiveTalkingAvatarRenderer implements IAvatarRenderer {
  readonly name = 'livetalking' as const;

  private get baseUrl(): string {
    return getEnv().AVATAR_SERVER_URL.replace(/\/+$/, '');
  }

  private async call(path: string, init: { method: 'GET' | 'POST'; json?: unknown; form?: FormData }, signal?: AbortSignal): Promise<LiveTalkingReply> {
    const env = getEnv();
    const timeout = AbortSignal.timeout(env.AVATAR_TIMEOUT_MS);
    const headers: Record<string, string> = { 'X-Avatar-Token': env.AVATAR_SERVER_TOKEN };
    let body: string | FormData | undefined;
    if (init.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(init.json);
    } else if (init.form) {
      body = init.form;
    }
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: init.method,
        headers,
        body,
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch (error) {
      throw new AvatarRendererError('UNREACHABLE', `avatar server unreachable: ${(error as Error).name}`);
    }
    if (response.status === 401) throw new AvatarRendererError('UNREACHABLE', 'avatar server rejected token');
    if (!response.ok) throw new AvatarRendererError('REJECTED', `avatar server HTTP ${response.status}`);
    let reply: LiveTalkingReply;
    try {
      reply = (await response.json()) as LiveTalkingReply;
    } catch {
      throw new AvatarRendererError('REJECTED', 'avatar server returned non-JSON');
    }
    if (typeof reply.code === 'number' && reply.code !== 0) {
      const msg = String(reply.msg ?? '');
      if (/session not found/i.test(msg)) throw new AvatarRendererError('SESSION_NOT_FOUND', 'avatar session not found');
      if (/maximum session/i.test(msg)) throw new AvatarRendererError('BUSY', 'avatar server is full');
      throw new AvatarRendererError('REJECTED', 'avatar server error');
    }
    return reply;
  }

  async health(signal?: AbortSignal): Promise<AvatarHealth> {
    const reply = await this.call('/api/admin/sessions', { method: 'GET' }, signal);
    const sessions = (reply.data as { sessions?: unknown[] } | undefined)?.sessions;
    return { ok: true, sessions: Array.isArray(sessions) ? sessions.length : 0 };
  }

  async openSession(offer: AvatarSdp, signal?: AbortSignal) {
    const reply = await this.call('/offer', { method: 'POST', json: { sdp: offer.sdp, type: offer.type } }, signal);
    if (typeof reply.sdp !== 'string' || reply.type !== 'answer' || reply.sessionid === undefined) {
      throw new AvatarRendererError('REJECTED', 'avatar server returned an invalid answer');
    }
    return { answer: { sdp: reply.sdp, type: 'answer' as const }, rendererSessionId: String(reply.sessionid) };
  }

  async speak(rendererSessionId: string, audio: AvatarAudio, signal?: AbortSignal): Promise<void> {
    const form = new FormData();
    form.append('sessionid', rendererSessionId);
    form.append('file', new Blob([new Uint8Array(audio.buffer)], { type: audio.mimeType }), 'question.wav');
    await this.call('/humanaudio', { method: 'POST', form }, signal);
  }

  async interrupt(rendererSessionId: string, signal?: AbortSignal): Promise<void> {
    await this.call('/interrupt_talk', { method: 'POST', json: { sessionid: rendererSessionId } }, signal);
  }

  async nod(rendererSessionId: string, signal?: AbortSignal): Promise<boolean> {
    const reply = await this.call('/nod', { method: 'POST', json: { sessionid: rendererSessionId } }, signal);
    return (reply.data as { nodded?: unknown } | undefined)?.nodded === true;
  }

  async isSpeaking(rendererSessionId: string, signal?: AbortSignal): Promise<boolean> {
    const reply = await this.call('/is_speaking', { method: 'POST', json: { sessionid: rendererSessionId } }, signal);
    return reply.data === true;
  }

  async closeSession(rendererSessionId: string, signal?: AbortSignal): Promise<void> {
    await this.call('/close_session', { method: 'POST', json: { sessionid: rendererSessionId } }, signal);
  }
}
