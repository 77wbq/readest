import { describe, expect, it } from 'vitest';
import { usesStudySheet } from '@/app/reader/utils/selectionStudy';

describe('study layout', () => {
  it.each([
    [390, 844, true, true],
    [844, 390, true, true],
    [820, 1180, true, true],
    [1024, 1366, true, true],
    [1194, 834, true, false],
    [1024, 768, true, false],
    [600, 768, true, true],
    [959, 720, true, true],
    [960, 720, true, false],
    [960, 1200, true, true],
    [820, 1180, false, false],
    [520, 720, false, true],
  ] as const)('sheet at %i x %i with touch=%s', (width, height, touch, expected) => {
    expect(usesStudySheet(width, height, touch)).toBe(expected);
  });
});
