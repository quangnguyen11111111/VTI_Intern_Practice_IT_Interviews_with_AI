// Tác dụng: Kiểm thử lộ trình học 0 token (P5-2, services/interview/learning-path.ts): ngưỡng ưu tiên theo điểm trung
//   bình kỹ năng, gợi ý nêu ý chính còn thiếu / nói sai, hợp nhất với kế hoạch học của Fit, thứ tự và giới hạn số mục.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import {
  buildLearningPath,
  LearningPathQuestion,
  MAX_LEARNING_PATH_ITEMS,
} from '../../src/services/interview/learning-path';

const label = (en: string, vi = en) => ({ en, vi });
const names = (...ids: string[]) => new Map(ids.map((id) => [id, label(`Skill ${id}`, `Kỹ năng ${id}`)]));
const q = (skillIds: string[], score: number | null, extra: Partial<LearningPathQuestion> = {}): LearningPathQuestion => ({
  skillIds, score, missedKeyPoints: [], wrongKeyPoints: [], ...extra,
});

describe('buildLearningPath (P5-2)', () => {
  it('kỹ năng TB < 4 → High, < 6 → Medium, ≥ 6 → không vào lộ trình', () => {
    const path = buildLearningPath({
      questions: [q(['a'], 2), q(['b'], 5), q(['c'], 6), q(['d'], 9)],
      fitPlan: [],
      skillNames: names('a', 'b', 'c', 'd'),
    });
    expect(path.map((p) => [p.topic.en, p.priority])).toEqual([['Skill a', 'High'], ['Skill b', 'Medium']]);
  });

  it('gộp điểm theo kỹ năng qua nhiều câu (cả câu nối tiếp), bỏ câu kết và câu chưa có điểm', () => {
    const path = buildLearningPath({
      questions: [
        q(['a'], 3),
        q(['a'], 7, { kind: 'FOLLOW_UP' }),
        q(['a'], 0, { kind: 'CLOSING' }),
        q(['a'], null),
      ],
      fitPlan: [],
      skillNames: names('a'),
    });
    expect(path).toHaveLength(1);
    expect(path[0].priority).toBe('Medium');
    expect(path[0].suggestion.vi).toContain('5/10');
  });

  it('gợi ý nêu ý nói sai trước, ý còn thiếu sau, không lặp ý, tối đa 3 ý', () => {
    const [item] = buildLearningPath({
      questions: [
        q(['a'], 2, {
          wrongKeyPoints: [label('Event loop order', 'Thứ tự event loop')],
          missedKeyPoints: [label('Microtask'), label('Event loop order', 'Thứ tự event loop'), label('Macrotask'), label('Render'), label('Starvation')],
        }),
        q(['a'], 3, { missedKeyPoints: [label('microtask')] }),
      ],
      fitPlan: [],
      skillNames: names('a'),
    });
    expect(item.suggestion.vi).toContain('hiểu sai: Thứ tự event loop.');
    expect(item.suggestion.vi).toContain('Ôn các ý còn thiếu: Microtask; Macrotask; Render.');
    expect(item.suggestion.en).toContain('Review the missing points: Microtask; Macrotask; Render.');
    expect(item.suggestion.vi.indexOf('hiểu sai')).toBeLessThan(item.suggestion.vi.indexOf('còn thiếu'));
  });

  it('hợp nhất Fit: kỹ năng đã hỏi trong buổi thì theo bằng chứng phỏng vấn (làm tốt → bỏ), chưa hỏi thì lấy từ Fit', () => {
    const path = buildLearningPath({
      questions: [q(['a'], 8), q(['b'], 3)],
      fitPlan: [
        { skillId: 'a', priority: 'High' },
        { skillId: 'b', priority: 'Low' },
        { skillId: 'c', priority: 'Medium' },
      ],
      skillNames: names('a', 'b', 'c'),
    });
    expect(path.map((p) => [p.topic.en, p.priority])).toEqual([['Skill b', 'High'], ['Skill c', 'Medium']]);
    expect(path[1].suggestion.vi).toContain('JD yêu cầu kỹ năng này nhưng CV chưa thể hiện');
  });

  it('cùng mức ưu tiên: nguồn phỏng vấn trước Fit, điểm thấp trước; giới hạn số mục; bỏ kỹ năng không có tên', () => {
    const skills = Array.from({ length: 12 }, (_, i) => `s${String(i).padStart(2, '0')}`);
    const path = buildLearningPath({
      questions: [q(['m1'], 5.5), q(['m2'], 4.5), q(['ghost'], 1)],
      fitPlan: [{ skillId: 'f1', priority: 'Medium' }, ...skills.map((skillId) => ({ skillId, priority: 'Low' as const }))],
      skillNames: names('m1', 'm2', 'f1', ...skills),
    });
    expect(path).toHaveLength(MAX_LEARNING_PATH_ITEMS);
    expect(path.slice(0, 3).map((p) => p.topic.en)).toEqual(['Skill m2', 'Skill m1', 'Skill f1']);
    expect(path.some((p) => p.topic.en.includes('ghost'))).toBe(false);
  });

  it('tất định: cùng đầu vào → cùng kết quả, kể cả khi đảo thứ tự câu', () => {
    const questions = [q(['a'], 2), q(['b'], 4), q(['c'], 5)];
    const input = { questions, fitPlan: [{ skillId: 'd', priority: 'High' as const }], skillNames: names('a', 'b', 'c', 'd') };
    const first = JSON.stringify(buildLearningPath(input));
    expect(JSON.stringify(buildLearningPath({ ...input, questions: [...questions].reverse() }))).toBe(first);
  });
});
