// Tác dụng: splitSentences: cắt văn bản câu hỏi thành đoạn ≤ 200 ký tự để speechSynthesis đọc lần lượt
//   (Chrome hay cắt câu dài).
// P4-21: cat van ban thanh cac doan ngan de doc lan luot (Chrome hay cat ngang cau dai).
const MAX_CHUNK = 200;

function pack(pieces: string[], separator: string): string[] {
  const out: string[] = [];
  let currentChunk = '';
  for (const piece of pieces) {
    const next = currentChunk ? `${currentChunk}${separator}${piece}` : piece;
    if (next.length <= MAX_CHUNK) {
      currentChunk = next;
    } else {
      if (currentChunk) out.push(currentChunk);
      currentChunk = piece;
    }
  }
  if (currentChunk) out.push(currentChunk);
  return out;
}

function splitLong(sentence: string): string[] {
  if (sentence.length <= MAX_CHUNK) return [sentence];
  const byComma = sentence.split(/(?<=[,;:])\s+/);
  return byComma.flatMap((part) => (part.length <= MAX_CHUNK ? [part] : pack(part.split(/\s+/), ' '))).reduce<string[]>(
    (acc, part) => {
      // Gop lai cac manh ngan lien ke de khong doc qua vun.
      const last = acc[acc.length - 1];
      if (last && `${last} ${part}`.length <= MAX_CHUNK) acc[acc.length - 1] = `${last} ${part}`;
      else acc.push(part);
      return acc;
    },
    []
  );
}

export function splitSentences(text: string): string[] {
  return (text ?? '')
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .flatMap(splitLong);
}
