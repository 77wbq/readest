import { describe, expect, it, vi } from 'vitest';
import { alignReading, planReadings } from '@/app/reader/utils/furigana';
import { applyGlosses, buildSectionTextModel, clearGlosses } from '@/app/reader/utils/wordlensRuby';
import { getTextFromRange } from '@/utils/sel';
import { useStudyStore, studyMessages } from '@/app/reader/utils/selectionStudy';

describe('Japanese ruby', () => {
  it('leaves okurigana alone and preserves compound readings', () => {
    expect(alignReading('取り出す', 'トリダス').map((r) => [r.word, r.gloss])).toEqual([
      ['取', 'と'],
      ['出', 'だ'],
    ]);
    expect(alignReading('一歩', 'イッポ')[0]?.gloss).toBe('いっぽ');
    expect(alignReading('待つ', 'マツ')[0]?.word).toBe('待');
    expect(alignReading('未知', '*')).toEqual([]);
    expect(alignReading('カフェ', 'カフェ')).toEqual([]);
  });

  it('keeps native ruby, handles repeats after emoji, and quotes only the base text', () => {
    const doc = document.implementation.createHTMLDocument();
    doc.body.innerHTML = '<p>🍎一歩、<em>一歩</em><ruby>山<rt>やま</rt></ruby></p>';
    const before = doc.body.innerHTML;
    const model = buildSectionTextModel(doc);
    const hints = planReadings(model.text, [
      ['🍎', ''],
      ['一歩', 'イッポ'],
      ['、', '、'],
      ['一歩', 'イッポ'],
    ]);
    applyGlosses(doc, model, hints);
    expect(doc.querySelectorAll('ruby.wl-gloss')).toHaveLength(2);
    const range = doc.createRange();
    range.selectNodeContents(doc.body);
    expect(getTextFromRange(range, ['rt', 'rp', 'rtc'])).toBe('🍎一歩、一歩山');
    clearGlosses(doc);
    expect(doc.body.innerHTML).toBe(before);
  });
});

describe('selection chat', () => {
  it('keeps the draft and quotes local to their book without sending on selection', () => {
    const send = vi.spyOn(globalThis, 'fetch');
    try {
      const { patch, discard } = useStudyStore.getState();
      patch('A', { draft: '为什么？', quote: '今日' });
      patch('A', { quote: '昨日' });
      patch('B', { quote: '一歩' });
      expect(useStudyStore.getState().books['A']).toMatchObject({ draft: '为什么？', quote: '昨日' });
      expect(useStudyStore.getState().books['B']?.draft).toBe('');
      discard('A');
      expect(useStudyStore.getState().books['A']).toBeUndefined();
      discard('B');
      expect(send).not.toHaveBeenCalled();
    } finally {
      send.mockRestore();
    }
  });

  it('does not carry history across model destinations', () => {
    const turns = [{ quote: '古い', question: 'q', answer: 'a', target: 'old' }];
    expect(studyMessages(turns, 'new', '一歩', 'why')).toHaveLength(1);
    expect(studyMessages(turns, 'old', '', 'why').map((m) => m.role)).toEqual([
      'user', 'assistant', 'user',
    ]);
  });
});
