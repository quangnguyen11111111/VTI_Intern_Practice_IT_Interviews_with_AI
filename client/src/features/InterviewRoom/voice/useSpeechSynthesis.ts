// Tác dụng: Hook đọc to câu hỏi bằng speechSynthesis của trình duyệt.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { canSpeak } from './voiceSupport';
import { splitSentences } from './speechText';

// P4-21: doc cau hoi bang giong co san cua trinh duyet/he dieu hanh (0 chi phi, khong can server).
export type SpeechLang = 'vi' | 'en';

export interface SpeechOptions {
  allowOnlineVoice: boolean;
  rate: number;
  voiceURI?: string;
}

const getSynth = (): SpeechSynthesis | null => (canSpeak() ? window.speechSynthesis : null);

function chooseVoice(voices: SpeechSynthesisVoice[], lang: SpeechLang, options: SpeechOptions): SpeechSynthesisVoice | null {
  const matching = voices.filter((v) => (v.lang || '').toLowerCase().replace('_', '-').startsWith(lang));
  if (matching.length === 0) return null;
  if (options.voiceURI) {
    const chosen = matching.find((v) => v.voiceURI === options.voiceURI);
    if (chosen) return chosen;
  }
  // Mac dinh uu tien giong chay tren may: giong online gui chu cua cau hoi (co the chua ten du an
  // trong CV) toi may chu Microsoft/Google. Khong co giong may thi moi dung giong online.
  const local = matching.filter((v) => v.localService);
  const online = matching.filter((v) => !v.localService);
  const ordered = options.allowOnlineVoice ? [...online, ...local] : [...local, ...online];
  return ordered[0] ?? null;
}

export function useSpeechSynthesis(lang: SpeechLang, options: SpeechOptions) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getSynth()?.getVoices() ?? []);
  const [speaking, setSpeaking] = useState(false);
  const runRef = useRef(0);

  useEffect(() => {
    const synth = getSynth();
    if (!synth) return;
    const refresh = () => setVoices([...synth.getVoices()]);
    refresh();
    synth.addEventListener?.('voiceschanged', refresh);
    return () => {
      synth.removeEventListener?.('voiceschanged', refresh);
    };
  }, []);

  // Huy doc khi roi phong.
  useEffect(() => () => getSynth()?.cancel(), []);

  const voice = useMemo(
    () => chooseVoice(voices, lang, options),
    [voices, lang, options.allowOnlineVoice, options.voiceURI] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const stop = useCallback(() => {
    runRef.current += 1;
    getSynth()?.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string) => {
      const synth = getSynth();
      if (!synth || !voice) return;
      const parts = splitSentences(text);
      if (parts.length === 0) return;
      runRef.current += 1;
      const run = runRef.current;
      synth.cancel();
      setSpeaking(true);
      parts.forEach((part, index) => {
        const utterance = new SpeechSynthesisUtterance(part);
        utterance.voice = voice;
        utterance.lang = voice.lang;
        utterance.rate = options.rate;
        if (index === parts.length - 1) {
          utterance.onend = () => {
            if (runRef.current === run) setSpeaking(false);
          };
          utterance.onerror = utterance.onend;
        }
        synth.speak(utterance);
      });
    },
    [voice, options.rate]
  );

  // Danh sach giong cua ngon ngu hien tai cho o chon giong (giong may truoc, online sau).
  const voiceOptions = useMemo(
    () =>
      voices
        .filter((v) => (v.lang || '').toLowerCase().replace('_', '-').startsWith(lang))
        .map((v) => ({ voiceURI: v.voiceURI, name: v.name, online: !v.localService }))
        .sort((a, b) => Number(a.online) - Number(b.online)),
    [voices, lang]
  );

  return { available: !!voice, speaking, speak, stop, voices: voiceOptions, currentVoiceURI: voice?.voiceURI ?? null };
}
