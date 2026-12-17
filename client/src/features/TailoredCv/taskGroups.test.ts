// Tác dụng: Kiểm thử hàm chia gợi ý CV theo JD thành 3 tab việc và đếm tiến độ (MATCH-1 bước 2).
import { describe, expect, it } from 'vitest';
import { buildTaskGroups, confirmationOf, defaultTab } from './taskGroups';
import type { IGapAction, TailoredCvInsert } from '../../types/intake';

const insert = (requirementId: string, actionType: TailoredCvInsert['actionType'], estimatedGain: number, necessity = 'MUST') =>
  ({ requirementId, actionType, estimatedGain, necessity, requirementLabel: requirementId }) as unknown as TailoredCvInsert;
const gap = (requirementId: string, type: string, necessity = 'MUST', confirmation: string | null = null) =>
  ({ requirementId, type, necessity, reasonCode: 'X', confirmation }) as unknown as IGapAction;
const label = (id: string) => `label ${id}`;

describe('buildTaskGroups', () => {
  const inserts = [
    insert('R1', 'SURFACE', 2),
    insert('R2', 'RENAME', 5),
    insert('R3', 'CONFIRM', 4, 'NICE'),
    insert('R4', 'CONFIRM', 1),
    insert('R5', 'QUANTIFY', 9),
  ];
  const done = (i: TailoredCvInsert) => i.requirementId === 'R5';
  const groups = buildTaskGroups(inserts, done, [gap('R6', 'LEARN', 'NICE'), gap('R7', 'LEARN'), gap('R1', 'LEARN'), gap('R7', 'LEARN')], label);

  it('splits confirmations from CV additions, MUST first', () => {
    expect(groups.confirm.map((i) => i.requirementId)).toEqual(['R4', 'R3']);
  });

  it('puts unfinished additions first (highest gain first) and finished ones last', () => {
    expect(groups.add.map((i) => i.requirementId)).toEqual(['R2', 'R1', 'R5']);
    expect(groups.doneCount).toBe(1);
    expect(groups.totalCount).toBe(5);
  });

  it('lists LEARN once per requirement, skips requirements that still have a CV action, MUST first', () => {
    expect(groups.learn).toEqual([
      { requirementId: 'R7', label: 'label R7', necessity: 'MUST', reasonCode: 'X' },
      { requirementId: 'R6', label: 'label R6', necessity: 'NICE', reasonCode: 'X' },
    ]);
  });

  it('opens the confirmation tab while questions remain, then the additions tab', () => {
    expect(defaultTab(groups)).toBe('CONFIRM');
    expect(defaultTab(buildTaskGroups([insert('R1', 'SURFACE', 2)], () => false, [], label))).toBe('ADD');
    expect(defaultTab(buildTaskGroups([], () => false, [gap('R7', 'LEARN')], label))).toBe('LEARN');
  });

  it('reads the user confirmation of a requirement (for the undo link)', () => {
    expect(confirmationOf([gap('R1', 'SURFACE', 'MUST', 'HAVE')], 'R1')).toBe('HAVE');
    expect(confirmationOf([gap('R1', 'SURFACE')], 'R1')).toBeNull();
  });
});
