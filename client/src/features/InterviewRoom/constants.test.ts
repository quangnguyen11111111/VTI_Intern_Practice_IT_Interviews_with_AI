// Tác dụng: Kiểm thử các hằng số / nhãn của phòng phỏng vấn.
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_QUESTION_COUNT,
  DEFAULT_SECONDS_PER_QUESTION,
  computeSessionTimerSeconds,
} from './constants';

describe('computeSessionTimerSeconds (P0-5)', () => {
  it('multiplies the session secondsPerQuestion by the real question count', () => {
    expect(computeSessionTimerSeconds(180, 5)).toBe(900);
  });

  it('falls back to the default seconds-per-question before setupData has loaded', () => {
    expect(computeSessionTimerSeconds(undefined, 5)).toBe(DEFAULT_SECONDS_PER_QUESTION * 5);
  });

  it('falls back to the default question count before questions have loaded', () => {
    expect(computeSessionTimerSeconds(180, 0)).toBe(180 * DEFAULT_QUESTION_COUNT);
  });

  it('never produces the old flat 1200s once a real secondsPerQuestion is known', () => {
    expect(computeSessionTimerSeconds(60, 5)).not.toBe(1200);
    expect(computeSessionTimerSeconds(60, 5)).toBe(300);
  });
});
