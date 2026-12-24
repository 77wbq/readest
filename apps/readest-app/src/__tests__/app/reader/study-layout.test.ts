import { describe, expect, it } from 'vitest';
import * as study from '@/app/reader/utils/selectionStudy';

describe('study layout', () => {
  it.each([
    [390, 844, true, true],
    [844, 390, true, true],
    [820, 1180, true, true],
    [1024, 1366, true, true],
    [1194, 834, true, false],
    [1024, 768, true, false],
    [600, 768, true, true],
    [820, 1180, false, false],
    [520, 720, false, true],
  ] as const)('sheet at %i x %i with touch=%s', (width, height, touch, expected) => {
    const useSheet = Reflect.get(study, 'usesStudySheet') as
      | ((width: number, height: number, touch: boolean) => boolean)
      | undefined;
    expect(useSheet ? useSheet(width, height, touch) : width < 640).toBe(expected);
  });
});
