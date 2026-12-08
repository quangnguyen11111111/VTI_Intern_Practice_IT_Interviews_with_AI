// Tác dụng: Kiểm thử LiveTalkingAvatarRenderer (gọi HTTP tới LiveTalking, giả lập fetch) và các hàm thuần
//   của module avatar: spokenText (ghép lời dẫn + câu hỏi, cắt độ dài), wavDurationMs, silentWav.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'avatar_unit_access_secret_key_at_least_32_chars_1234';
  process.env.JWT_REFRESH_SECRET = 'avatar_unit_refresh_secret_key_at_least_32_chars_567';
  process.env.AVATAR_PROVIDER = 'livetalking';
  process.env.AVATAR_SERVER_URL = 'http://avatar.test:8010/';
  process.env.AVATAR_SERVER_TOKEN = 'unit-avatar-token-0123456789';
});

import 'reflect-metadata';
import { LiveTalkingAvatarRenderer } from '../../src/services/avatar/providers/LiveTalkingAvatarRenderer';
import { AvatarRendererError } from '../../src/services/avatar/providers/IAvatarRenderer';
import { spokenText } from '../../src/services/avatar/AvatarService';
import { wavDurationMs } from '../../src/services/avatar/tts/ITextToSpeechProvider';
import { silentWav } from '../../src/services/avatar/tts/MockTextToSpeechProvider';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('LiveTalkingAvatarRenderer', () => {
  const renderer = new LiveTalkingAvatarRenderer();

  it('openSession gửi offer kèm token, bỏ dấu / thừa ở URL, trả answer + id phiên', async () => {
    fetchMock.mockResolvedValueOnce(json({ sdp: 'v=0 answer', type: 'answer', sessionid: 'abc-123' }));
    const result = await renderer.openSession({ sdp: 'v=0 offer', type: 'offer' });
    expect(result).toEqual({ answer: { sdp: 'v=0 answer', type: 'answer' }, rendererSessionId: 'abc-123' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://avatar.test:8010/offer');
    expect(init.headers['X-Avatar-Token']).toBe('unit-avatar-token-0123456789');
    expect(JSON.parse(init.body)).toEqual({ sdp: 'v=0 offer', type: 'offer' });
  });

  it('speak gửi multipart sessionid + file WAV tới /humanaudio', async () => {
    fetchMock.mockResolvedValueOnce(json({ code: 0, msg: 'ok' }));
    await renderer.speak('abc-123', { buffer: silentWav(100), mimeType: 'audio/wav' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://avatar.test:8010/humanaudio');
    const form = init.body as FormData;
    expect(form.get('sessionid')).toBe('abc-123');
    expect((form.get('file') as Blob).type).toBe('audio/wav');
  });

  it('isSpeaking / interrupt / closeSession gọi đúng đường dẫn', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ code: 0, data: true }))
      .mockResolvedValueOnce(json({ code: 0 }))
      .mockResolvedValueOnce(json({ code: 0, data: { closed: true } }));
    expect(await renderer.isSpeaking('s1')).toBe(true);
    await renderer.interrupt('s1');
    await renderer.closeSession('s1');
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'http://avatar.test:8010/is_speaking',
      'http://avatar.test:8010/interrupt_talk',
      'http://avatar.test:8010/close_session',
    ]);
  });

  it('nod gọi /nod, đọc data.nodded (thiếu / sai kiểu → false)', async () => {
    fetchMock.mockResolvedValueOnce(json({ code: 0, data: { nodded: true } })).mockResolvedValueOnce(json({ code: 0, data: { nodded: false } }));
    expect(await renderer.nod('s1')).toBe(true);
    expect(await renderer.nod('s1')).toBe(false);
    expect(fetchMock.mock.calls[0][0]).toBe('http://avatar.test:8010/nod');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ sessionid: 's1' });
  });

  it('health đếm số phiên', async () => {
    fetchMock.mockResolvedValueOnce(json({ code: 0, data: { sessions: [{ sessionid: 'a' }, { sessionid: 'b' }] } }));
    expect(await renderer.health()).toEqual({ ok: true, sessions: 2 });
  });

  it.each([
    ['mất phiên', json({ code: -1, msg: 'session not found' }), 'SESSION_NOT_FOUND'],
    ['hết chỗ', json({ code: -1, msg: 'Maximum session limit reached (5/5)' }), 'BUSY'],
    ['sai token', json({ code: -1, msg: 'unauthorized' }, 401), 'UNREACHABLE'],
    ['lỗi HTTP', json({}, 500), 'REJECTED'],
    ['lỗi khác', json({ code: -1, msg: 'boom' }), 'REJECTED'],
  ])('phân loại lỗi: %s', async (_name, response, code) => {
    fetchMock.mockResolvedValueOnce(response);
    await expect(renderer.interrupt('s1')).rejects.toMatchObject({ name: 'AvatarRendererError', code });
  });

  it('không kết nối được (VM tắt) → UNREACHABLE', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(renderer.health()).rejects.toBeInstanceOf(AvatarRendererError);
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(renderer.health()).rejects.toMatchObject({ code: 'UNREACHABLE' });
  });

  it('answer sai khuôn → REJECTED', async () => {
    fetchMock.mockResolvedValueOnce(json({ sdp: 'x', type: 'offer' }));
    await expect(renderer.openSession({ sdp: 'v=0', type: 'offer' })).rejects.toMatchObject({ code: 'REJECTED' });
  });
});

describe('spokenText', () => {
  it('ghép lời dẫn và câu hỏi giống chữ trên màn hình', () => {
    expect(spokenText(' Chào bạn. ', 'Bạn là ai?', 100)).toBe('Chào bạn. Bạn là ai?');
    expect(spokenText(null, 'Bạn là ai?', 100)).toBe('Bạn là ai?');
    expect(spokenText('', '', 100)).toBe('');
  });

  it('văn bản quá dài thì cắt ở cuối câu gần nhất', () => {
    const text = spokenText('Câu một rất dài nhé. Câu hai cũng dài.', 'Câu ba?', 30);
    expect(text).toBe('Câu một rất dài nhé.');
  });
});

describe('WAV', () => {
  it('silentWav tạo đúng độ dài và wavDurationMs đọc lại được', () => {
    const wav = silentWav(1500);
    expect(wav.subarray(0, 4).toString()).toBe('RIFF');
    expect(wavDurationMs(wav)).toBe(1500);
  });
});
