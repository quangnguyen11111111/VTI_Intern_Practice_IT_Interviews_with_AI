// Tác dụng: Kiểm thử SCORE-1 (ADR 006): kiểm chéo điểm AI với độ phủ ý chính 0 token, gắn cờ khi hai nguồn lệch mạnh,
//   bỏ qua câu không kiểm được, và hàm đếm cờ cả buổi dùng cho log lúc chấm xong.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import {
  crossCheckScore,
  summarizeScoreChecks,
  HIGH_SCORE_FLAG,
  LOW_SCORE_FLAG,
} from '../../src/services/interview/score-cross-check';

const KEY_POINTS = [
  { label: { en: 'Microtask queue runs first', vi: 'Hàng đợi microtask chạy trước' }, weight: 0.5, aliases: ['microtask'] },
  {
    label: { en: 'Blocking the loop freezes the server', vi: 'Chặn event loop làm treo server' },
    weight: 0.5,
    aliases: ['blocking', 'chan event loop'],
    misconceptions: ['blocking + khong sao'],
  },
];
const QUESTION = ['How does the Node.js event loop work?', 'Event loop của Node.js hoạt động thế nào?'];
const FULL = 'Promise callback nằm trong microtask nên chạy trước setTimeout; code blocking làm treo server vì chặn event loop.';
const OFF_TOPIC = 'Cuối tuần tôi hay đi đá bóng với bạn bè.';

const base = { expectedKeyPoints: KEY_POINTS, questionText: QUESTION, phase: 'JD_TECHNICAL', kind: 'MAIN' };

describe('crossCheckScore', () => {
  it('AI cho điểm cao mà câu trả lời không nêu ý chính nào → AI_HIGH_NO_KEY_POINTS', () => {
    const check = crossCheckScore({ ...base, aiScore: HIGH_SCORE_FLAG, answer: OFF_TOPIC });
    expect(check).toEqual({ keyPointShare: 0, misconceptions: 0, flag: 'AI_HIGH_NO_KEY_POINTS' });
  });

  it('AI cho điểm thấp mà câu trả lời nêu đủ ý chính, không nói sai → AI_LOW_ALL_KEY_POINTS', () => {
    const check = crossCheckScore({ ...base, aiScore: LOW_SCORE_FLAG, answer: FULL });
    expect(check?.keyPointShare).toBe(1);
    expect(check?.flag).toBe('AI_LOW_ALL_KEY_POINTS');
  });

  it('điểm thấp + có dấu hiệu nói sai → không gắn cờ (AI chấm thấp là hợp lý)', () => {
    const wrong = 'Microtask chạy trước, còn blocking event loop thì không sao, server vẫn chạy.';
    const check = crossCheckScore({ ...base, aiScore: 2, answer: wrong });
    expect(check?.misconceptions).toBe(1);
    expect(check?.flag).toBeNull();
  });

  it('hai nguồn đồng ý (điểm vừa, nêu một nửa ý) → không cờ', () => {
    const check = crossCheckScore({ ...base, aiScore: 6, answer: 'Promise callback nằm trong microtask nên chạy trước.' });
    expect(check).toEqual({ keyPointShare: 0.5, misconceptions: 0, flag: null });
  });

  it('ngay dưới ngưỡng thì không cờ (6 điểm + 0 ý; 4 điểm + đủ ý)', () => {
    expect(crossCheckScore({ ...base, aiScore: HIGH_SCORE_FLAG - 1, answer: OFF_TOPIC })?.flag).toBeNull();
    expect(crossCheckScore({ ...base, aiScore: LOW_SCORE_FLAG + 1, answer: FULL })?.flag).toBeNull();
  });

  it('không kiểm được → null: thiếu điểm, bỏ trống, câu kết, giai đoạn cá nhân, không có ý chính', () => {
    expect(crossCheckScore({ ...base, aiScore: null, answer: OFF_TOPIC })).toBeNull();
    expect(crossCheckScore({ ...base, aiScore: 9, answer: '   ' })).toBeNull();
    expect(crossCheckScore({ ...base, aiScore: 9, answer: OFF_TOPIC, kind: 'CLOSING' })).toBeNull();
    expect(crossCheckScore({ ...base, aiScore: 9, answer: OFF_TOPIC, phase: 'OPENING' })).toBeNull();
    expect(crossCheckScore({ ...base, aiScore: 9, answer: OFF_TOPIC, phase: 'CV_DEEP_DIVE' })).toBeNull();
    expect(crossCheckScore({ ...base, aiScore: 9, answer: OFF_TOPIC, expectedKeyPoints: [] })).toBeNull();
    expect(
      crossCheckScore({ ...base, aiScore: 9, answer: OFF_TOPIC, expectedKeyPoints: [{ ...KEY_POINTS[0], weight: 0 }] })
    ).toBeNull();
  });

  it('tỉ lệ ý chính tính theo trọng số', () => {
    const weighted = [{ ...KEY_POINTS[0], weight: 0.8 }, { ...KEY_POINTS[1], weight: 0.2 }];
    const check = crossCheckScore({ ...base, expectedKeyPoints: weighted, aiScore: 5, answer: 'Microtask chạy trước.' });
    expect(check?.keyPointShare).toBe(0.8);
  });
});

describe('summarizeScoreChecks', () => {
  it('đếm số câu kiểm được và số cờ từng loại; chỉ trả số đếm', () => {
    const doc = (id: string, extra: Record<string, unknown> = {}) => ({
      _id: id,
      content: { en: QUESTION[0], vi: QUESTION[1] },
      expectedKeyPoints: KEY_POINTS,
      phase: 'JD_TECHNICAL',
      kind: 'MAIN',
      ...extra,
    });
    const questions = [doc('q1'), doc('q2'), doc('q3', { phase: 'OPENING' }), doc('q4')];
    const answers = [
      { questionId: 'q1', candidateAnswer: OFF_TOPIC },
      { questionId: 'q2', candidateAnswer: FULL },
      { questionId: 'q3', candidateAnswer: OFF_TOPIC },
      { questionId: 'q4', candidateAnswer: FULL },
    ];
    const evaluations = [
      { questionId: 'q1', score: 9 },
      { questionId: 'q2', score: 1 },
      { questionId: 'q3', score: 9 },
      { questionId: 'q4', score: 9 },
    ];
    expect(summarizeScoreChecks(questions, answers, evaluations)).toEqual({ checked: 3, aiHigh: 1, aiLow: 1 });
  });
});
