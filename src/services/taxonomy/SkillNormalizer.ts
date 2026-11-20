// Tác dụng: Chuẩn hoá kỹ năng: alias map, n-gram, Levenshtein ≤ 2; `match`, `findAllExact`,
//   `computeStrength`; cache.
import { injectable, inject } from 'tsyringe';
import { ISkillNodeRepository } from '../../repositories/interfaces/ISkillNodeRepository';

export type MatchVia = 'EXACT' | 'NGRAM' | 'FUZZY' | 'NONE';

export interface SkillMatch {
  skillId: string | null;
  confidence: number;
  matchVia: MatchVia;
}

export interface SkillEvidenceInput {
  evidence: 'EXPLICIT' | 'INFERRED';
  mentions: number;
  yearsUsed: number | null;
}

const DIACRITICS_MAP: Record<string, string> = {
  đ: 'd',
};

// Version-ish suffixes that don't change the identity of a skill name, e.g. 'React 18' === 'React'.
const VERSION_SUFFIX = /\b(?:v?\d+(?:\.\d+)*|es\d+)\b/g;

function stripDiacritics(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split('')
    .map((ch) => DIACRITICS_MAP[ch.toLowerCase()] ?? ch)
    .join('');
}

export function normalize(raw: string): string {
  return stripDiacritics(raw.toLowerCase())
    .replace(VERSION_SUFFIX, ' ')
    .replace(/[^a-z0-9+#.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

function ngrams(normalized: string, maxN: number): string[] {
  const tokens = normalized.split(' ').filter(Boolean);
  const grams: string[] = [];
  for (let n = Math.min(maxN, tokens.length); n >= 1; n--) {
    for (let i = 0; i + n <= tokens.length; i++) {
      grams.push(tokens.slice(i, i + n).join(' '));
    }
  }
  return grams;
}

@injectable()
export class SkillNormalizer {
  private aliasToSkillId = new Map<string, string>();
  private loaded = false;
  private loadingPromise: Promise<void> | null = null;

  constructor(
    @inject('ISkillNodeRepository')
    private readonly skillNodeRepository: ISkillNodeRepository
  ) {}

  invalidateCache(): void {
    this.loaded = false;
    this.loadingPromise = null;
    this.aliasToSkillId.clear();
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    if (!this.loadingPromise) {
      this.loadingPromise = this.loadCache();
    }
    await this.loadingPromise;
  }

  private async loadCache(): Promise<void> {
    const nodes = await this.skillNodeRepository.findAllActive();
    const map = new Map<string, string>();
    for (const node of nodes) {
      const id = (node._id as any).toString();
      const codeAlias = normalize(node.code);
      if (codeAlias) map.set(codeAlias, id);
      for (const alias of node.aliases) {
        const normalizedAlias = normalize(alias);
        if (normalizedAlias) map.set(normalizedAlias, id);
      }
    }
    this.aliasToSkillId = map;
    this.loaded = true;
  }

  async match(raw: string): Promise<SkillMatch> {
    await this.ensureLoaded();
    const normalized = normalize(raw);
    if (!normalized) return { skillId: null, confidence: 0, matchVia: 'NONE' };

    // B2 — exact alias hash lookup, O(1).
    const exact = this.aliasToSkillId.get(normalized);
    if (exact) return { skillId: exact, confidence: 1, matchVia: 'EXACT' };

    // B3 — slide n-grams (1..3 tokens) to catch multi-word phrases inside longer sentences.
    for (const gram of ngrams(normalized, 3)) {
      const hit = this.aliasToSkillId.get(gram);
      if (hit) return { skillId: hit, confidence: 0.9, matchVia: 'NGRAM' };
    }

    // B4 — fuzzy match, only against aliases long enough that a small edit distance is meaningful.
    let best: { skillId: string; distance: number; aliasLength: number } | null = null;
    for (const [alias, skillId] of this.aliasToSkillId) {
      if (alias.length < 5) continue;
      if (Math.abs(alias.length - normalized.length) > 2) continue;
      const distance = levenshtein(normalized, alias);
      if (distance <= 2 && (!best || distance < best.distance)) {
        best = { skillId, distance, aliasLength: alias.length };
      }
    }
    if (best) {
      const confidence = 1 - best.distance / best.aliasLength;
      return { skillId: best.skillId, confidence, matchVia: 'FUZZY' };
    }

    // B5 — unmapped; caller is responsible for collecting this into unmappedTerms.
    return { skillId: null, confidence: 0, matchVia: 'NONE' };
  }

  /**
   * Every skill named anywhere in a free-text sentence, exact alias hits only (1..3-token windows).
   * Used to audit AI-written text; it skips the fuzzy step so an ordinary word is never mistaken
   * for a skill (which would wrongly reject a valid suggestion).
   */
  async findAllExact(text: string): Promise<string[]> {
    await this.ensureLoaded();
    const tokens = normalize(text)
      .split(' ')
      .map((t) => t.replace(/^\.+|\.+$/g, ''))
      .filter(Boolean);
    const found = new Set<string>();
    for (let n = 3; n >= 1; n--) {
      for (let i = 0; i + n <= tokens.length; i++) {
        const hit = this.aliasToSkillId.get(tokens.slice(i, i + n).join(' '));
        if (hit) found.add(hit);
      }
    }
    return [...found];
  }

  computeStrength(input: SkillEvidenceInput): number {
    const evidenceFactor = input.evidence === 'EXPLICIT' ? 0.6 : 1.0;
    const mentionsFactor = Math.min(1, input.mentions / 3);
    const yearsFactor = Math.min(1, (input.yearsUsed ?? 0) / 3);
    const strength = 0.35 * evidenceFactor + 0.3 * mentionsFactor + 0.35 * yearsFactor;
    return Math.min(1, Math.max(0, strength));
  }
}
