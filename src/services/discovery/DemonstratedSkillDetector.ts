// Tác dụng: Phân loại kỹ năng CONFIRMED/INFLATED/HIDDEN từ câu trả lời (0 token).
import { injectable, inject } from 'tsyringe';
import { SkillNormalizer, normalize } from '../taxonomy/SkillNormalizer';

export type SkillDisposition = 'CONFIRMED' | 'INFLATED' | 'HIDDEN';

export interface DemonstratedSkillSignal {
  skillId: string;
  disposition: SkillDisposition;
  mentionCount: number;
  depthWeight: number;
  signal: number;
}

// Splits free-form interview answers into sentences so depth cues ("toi uu", "dung")
// are read from the same clause the skill was mentioned in, not the whole answer.
const SENTENCE_DELIMITERS = /[.!?\n]+/;

// Mirrors DocumentExtractionService's segmenting so each short phrase can be matched
// independently against the taxonomy via SkillNormalizer.
const SEGMENT_DELIMITERS = /[,;|•/]|(?:\bva\b)|(?:\band\b)|[-–]\s|:/gi;

// Only EXACT/NGRAM/high-confidence FUZZY hits count as a real mention — a weak fuzzy
// guess on a short answer would misclassify an unrelated word as a demonstrated skill.
const MIN_MATCH_CONFIDENCE = 0.6;

// depthWeight cues, §8.5.1b: naming a skill = 0.3, describing usage = 0.7, trade-offs/incidents = 1.0.
const DEEP_CUES = [
  'toi uu',
  'optimize',
  'optimization',
  'deadlock',
  'rollback',
  'su co',
  'incident',
  'debug',
  'troubleshoot',
  'trade off',
  'tradeoff',
  'khac phuc',
  'race condition',
  'memory leak',
  'performance issue',
  'bottleneck',
  'root cause',
  'migration',
  'refactor'
];

const USAGE_CUES = [
  'su dung',
  'dung',
  'cau hinh',
  'config',
  'configure',
  'implement',
  'trien khai',
  'tich hop',
  'integrate',
  'xay dung',
  'build',
  'setup',
  'thiet lap',
  'phat trien',
  'develop'
];

const NAME_ONLY_DEPTH_WEIGHT = 0.3;
const USAGE_DEPTH_WEIGHT = 0.7;
const DEEP_DEPTH_WEIGHT = 1.0;

function depthWeightOf(normalizedSentence: string): number {
  if (DEEP_CUES.some((cue) => normalizedSentence.includes(cue))) return DEEP_DEPTH_WEIGHT;
  if (USAGE_CUES.some((cue) => normalizedSentence.includes(cue))) return USAGE_DEPTH_WEIGHT;
  return NAME_ONLY_DEPTH_WEIGHT;
}

function splitIntoSentences(text: string): string[] {
  return text
    .split(SENTENCE_DELIMITERS)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function splitIntoSegments(sentence: string): string[] {
  return sentence
    .split(SEGMENT_DELIMITERS)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length >= 2 && segment.length <= 80);
}

interface MentionStats {
  mentionCount: number;
  depthWeight: number;
}

@injectable()
export class DemonstratedSkillDetector {
  constructor(@inject(SkillNormalizer) private readonly skillNormalizer: SkillNormalizer) {}

  // 0 token: scans the answer with SkillNormalizer only, no AI call.
  async detect(cvSkillIds: string[], answerText: string): Promise<DemonstratedSkillSignal[]> {
    const mentioned = await this.scanMentions(answerText);
    const cvSkillSet = new Set(cvSkillIds);

    const results: DemonstratedSkillSignal[] = [];

    for (const skillId of cvSkillIds) {
      const stats = mentioned.get(skillId);
      results.push(
        stats
          ? {
              skillId,
              disposition: 'CONFIRMED',
              mentionCount: stats.mentionCount,
              depthWeight: stats.depthWeight,
              signal: stats.mentionCount * stats.depthWeight
            }
          : { skillId, disposition: 'INFLATED', mentionCount: 0, depthWeight: 0, signal: 0 }
      );
    }

    for (const [skillId, stats] of mentioned) {
      if (cvSkillSet.has(skillId)) continue;
      results.push({
        skillId,
        disposition: 'HIDDEN',
        mentionCount: stats.mentionCount,
        depthWeight: stats.depthWeight,
        signal: stats.mentionCount * stats.depthWeight
      });
    }

    return results;
  }

  private async scanMentions(answerText: string): Promise<Map<string, MentionStats>> {
    const mentioned = new Map<string, MentionStats>();

    for (const sentence of splitIntoSentences(answerText)) {
      const sentenceDepthWeight = depthWeightOf(normalize(sentence));
      const skillIdsInSentence = new Set<string>();

      for (const segment of splitIntoSegments(sentence)) {
        const match = await this.skillNormalizer.match(segment);
        if (match.skillId && match.confidence >= MIN_MATCH_CONFIDENCE) {
          skillIdsInSentence.add(match.skillId);
        }
      }

      for (const skillId of skillIdsInSentence) {
        const existing = mentioned.get(skillId);
        mentioned.set(skillId, {
          mentionCount: (existing?.mentionCount ?? 0) + 1,
          depthWeight: Math.max(existing?.depthWeight ?? 0, sentenceDepthWeight)
        });
      }
    }

    return mentioned;
  }
}
