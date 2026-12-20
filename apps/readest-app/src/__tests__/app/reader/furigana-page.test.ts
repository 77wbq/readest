import { describe, expect, it, vi } from 'vitest';
import type { AppService } from '@/types/system';
import type { ViewSettings } from '@/types/book';
import { refreshSectionGlosses } from '@/app/reader/utils/wordlensSection';
import { readJapanese } from '@/app/reader/utils/furigana';

vi.mock('@/app/reader/utils/furigana', () => ({
  readJapanese: vi.fn(async (text: string) =>
    Array.from(text.matchAll(/学校/g), (match) => ({
      start: match.index!, end: match.index! + 2, word: '学校', gloss: 'がっこう',
    })),
  ),
}));

function setup() {
  vi.mocked(readJapanese).mockClear();
  const doc = document.implementation.createHTMLDocument('chapter');
  doc.body.innerHTML = '<p>学校の前。</p><p>学校へ行く。</p><p>学校の後。</p>';
  const pages = Array.from(doc.querySelectorAll('p'));
  const show = (page?: Element) => {
    const visibleRange = page ? doc.createRange() : null;
    if (page) visibleRange?.selectNodeContents(page);
    const ctx = { appService: {} as AppService, appLang: 'zh-CN', bookLang: 'ja', visibleRange };
    return refreshSectionGlosses(doc, { showFurigana: true } as ViewSettings, ctx);
  };
  return { doc, pages, show };
}

describe('visible Japanese readings', () => {
  it('sends just the current page to the tokenizer and retires the previous page', async () => {
    const { doc, pages, show } = setup();
    await show(pages[0]);
    expect(vi.mocked(readJapanese).mock.calls[0]?.[0]).toBe('学校の前。');
    await show(pages[1]);
    expect(pages[0]!.textContent).toBe('学校の前。');
    expect(pages[1]!.querySelector('rt')?.textContent).toBe('がっこう');
    expect(doc.querySelectorAll('ruby')).toHaveLength(1);
  });

  it('skips preloaded chapters that have no visible text', async () => {
    const { show } = setup();
    await show();
    expect(readJapanese).not.toHaveBeenCalled();
  });

  it('slices inside a single very long paragraph', async () => {
    const { doc } = setup();
    const node = doc.body.firstChild!.firstChild!;
    node.textContent = '前'.repeat(8000) + '学校の前。' + '後'.repeat(8000);
    const visibleRange = doc.createRange();
    visibleRange.setStart(node, 8000);
    visibleRange.setEnd(node, 8005);
    const ctx = { appService: {} as AppService, appLang: 'en', visibleRange };
    await refreshSectionGlosses(doc, { showFurigana: true } as ViewSettings, ctx);
    expect(vi.mocked(readJapanese).mock.calls[0]?.[0].length).toBe(5);
    expect(doc.querySelector('rt')?.textContent).toBe('がっこう');
  });

  it('does not apply slow results after the reader has turned the page', async () => {
    const { doc, pages, show } = setup();
    let finish!: (hints: Awaited<ReturnType<typeof readJapanese>>) => void;
    vi.mocked(readJapanese).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const slow = show(pages[0]);
    await show(pages[1]);
    finish([{ start: 0, end: 2, word: '学校', gloss: 'がっこう' }]);
    await slow;
    expect(pages[0]!.querySelector('ruby')).toBeNull();
    expect(doc.querySelectorAll('ruby')).toHaveLength(1);
    expect(pages[1]!.querySelector('rt')?.textContent).toBe('がっこう');
  });

  it('reuses previous readings without leaving old nodes in the chapter', async () => {
    const { doc, pages, show } = setup();
    const original = doc.body.innerHTML;
    await show(pages[0]);
    await show(pages[1]);
    await show(pages[0]);
    expect(readJapanese).toHaveBeenCalledTimes(2);
    expect(pages[0]!.querySelector('rt')?.textContent).toBe('がっこう');
    await show();
    expect(doc.body.innerHTML).toBe(original);
  });
});
