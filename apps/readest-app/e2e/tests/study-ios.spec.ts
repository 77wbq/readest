import { writeFile } from 'node:fs/promises';
import { sample } from '../fixtures/studyBook';
import { test, expect } from '../fixtures/base';

test.use({ hasTouch: true, isMobile: true });

for (const width of [390, 820, 1194]) {
  test('study at ' + width + 'pt', async ({ page, openBook }, info) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: width === 820 ? 1180 : 844 });
    const file = info.outputPath('study.epub');
    await writeFile(file, sample);
    const reader = await openBook(file);
    await reader.revealHeader();
    const chat = reader.headerBar.getByRole('button', { name: 'Selection chat' });
    await expect(chat, 'Direct access to study on a touch screen').toHaveCount(1);
    const kana = reader.headerBar.locator('[title="Japanese furigana"]');
    await expect(kana).toHaveCount(1);
    if (!(await reader.isHeaderRevealed())) await reader.viewer.tap();
    await kana.tap();
    await expect(reader.bookElement('#demo ruby.wl-gloss rt').first()).toHaveText('がっこう', {
      timeout: 40000,
    });
    if (!(await reader.isHeaderRevealed())) await reader.viewer.tap();
    await chat.tap();
    const panel = reader.notebook;
    await expect(panel).toBeVisible();
    const layout = async (mode: string) => {
      await expect(panel).toHaveAttribute('data-study-layout', mode);
      await expect.poll(() => panel.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return box.right <= innerWidth + 1 && box.left >= -1 && box.bottom <= innerHeight + 1 &&
          (el.dataset['studyLayout'] === 'sheet' ? box.top > 30 : box.width <= innerWidth / 2);
      })).toBe(true);
    };
    await layout(width < 960 ? 'sheet' : 'side');
    const input = panel.locator('textarea');
    await input.fill('助詞の意味は？');
    await page.screenshot({ path: info.outputPath('study-' + width + '.png') });
    await page.setViewportSize({ width: 1194, height: 820 });
    await layout('side');
    await expect(input).toHaveValue('助詞の意味は？');
    await reader.selectElementText('#demo');
    await expect(panel.locator('blockquote')).toHaveText('学校の前で待つ。');
    await page.setViewportSize({ width: 390, height: 844 });
    await layout('sheet');
    await expect(input).toHaveValue('助詞の意味は？');
    await expect(panel.locator('blockquote')).toHaveText('学校の前で待つ。');
  });
}

test('open chat from a selection on a phone', async ({ page, openBook }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const file = info.outputPath('touch.epub');
  await writeFile(file, sample);
  const reader = await openBook(file);
  await reader.selectElementText('#demo');
  await reader.annotationPopup.getByRole('button', { name: 'Selection chat' }).tap();
  await expect(reader.notebook).toHaveAttribute('data-study-layout', 'sheet');
  await expect(reader.notebook.locator('blockquote')).toHaveText('学校の前で待つ。');
  await expect(reader.notebook.locator('textarea')).toHaveValue('');
  await reader.notebook.getByRole('button', { name: 'Close', exact: true }).tap();
  await expect(reader.notebook).toBeHidden();
});
