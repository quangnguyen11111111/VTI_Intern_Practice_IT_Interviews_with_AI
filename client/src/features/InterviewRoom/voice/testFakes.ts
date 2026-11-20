// Tác dụng: Đối tượng giả (MediaRecorder, speechSynthesis) dùng trong test giọng nói.
/* eslint-disable @typescript-eslint/no-explicit-any */
// Gia lap Web Speech / MediaRecorder cho jsdom (chi dung trong test).
import { vi } from 'vitest';

export interface FakeVoice {
  name: string;
  lang: string;
  voiceURI: string;
  localService: boolean;
  default: boolean;
}

export const voice = (lang: string, name: string, localService = true): FakeVoice => ({
  name,
  lang,
  voiceURI: `${name}-${lang}`,
  localService,
  default: false,
});

export class FakeUtterance {
  text: string;
  lang = '';
  rate = 1;
  voice: FakeVoice | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

export function installFakeSpeech(voices: FakeVoice[]) {
  const spoken: FakeUtterance[] = [];
  const listeners = new Set<() => void>();
  const synth = {
    speaking: false,
    getVoices: () => voices,
    speak: vi.fn((u: FakeUtterance) => {
      spoken.push(u);
      synth.speaking = true;
      queueMicrotask(() => {
        synth.speaking = false;
        u.onend?.();
      });
    }),
    cancel: vi.fn(() => {
      synth.speaking = false;
    }),
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  };
  (window as any).speechSynthesis = synth;
  (window as any).SpeechSynthesisUtterance = FakeUtterance;
  return { synth, spoken, fireVoicesChanged: () => listeners.forEach((fn) => fn()) };
}

export function uninstallFakeSpeech() {
  delete (window as any).speechSynthesis;
  delete (window as any).SpeechSynthesisUtterance;
}

export class FakeMediaRecorder {
  static instances: FakeMediaRecorder[] = [];
  static isTypeSupported = (mime: string) => mime.startsWith('audio/webm');
  state: 'inactive' | 'recording' = 'inactive';
  mimeType: string;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(_stream: unknown, options?: { mimeType?: string }) {
    this.mimeType = options?.mimeType ?? 'audio/webm';
    FakeMediaRecorder.instances.push(this);
  }
  start() {
    this.state = 'recording';
  }
  stop() {
    if (this.state === 'inactive') return;
    this.state = 'inactive';
    queueMicrotask(() => {
      this.ondataavailable?.({ data: new Blob(['fake-audio'], { type: this.mimeType }) });
      this.onstop?.();
    });
  }
}

export function installFakeRecorder(options: { deny?: boolean } = {}) {
  const track = { stop: vi.fn() };
  const getUserMedia = vi.fn(async () => {
    if (options.deny) throw Object.assign(new Error('denied'), { name: 'NotAllowedError' });
    return { getTracks: () => [track] };
  });
  FakeMediaRecorder.instances = [];
  (window as any).MediaRecorder = FakeMediaRecorder;
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
  return { getUserMedia, track };
}

export function uninstallFakeRecorder() {
  delete (window as any).MediaRecorder;
  Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
}
