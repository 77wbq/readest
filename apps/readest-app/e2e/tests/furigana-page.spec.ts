import { writeFile } from 'node:fs/promises';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { sample } from '../fixtures/studyBook';
import { test, expect } from '../fixtures/base';

test('long chapter only annotates the screen, including after forward and back', async ({ page, openBook }, info) => {
  test.setTimeout(110000);
  await page.setViewportSize({ width: 1240, height: 800 });
  const file = info.outputPath('long.epub');
  const files = unzipSync(sample);
  const rows = Array.from({ length: 420 }, (_, i) =>
    '<p id="row' + i + '">第' + i + '話　学校の前で待つ。明日は図書館に行きます。</p>').join('');
  files['a.xhtml'] = strToU8(strFromU8(files['a.xhtml']!).replace('</body>', rows + '</body>'));
  await writeFile(file, zipSync(files));
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (msg: { text?: string; id?: number }) {
      if (typeof msg?.text === 'string' && typeof msg.id === 'number') {
        const start = performance.now();
        console.log('PAGE_REQUEST', msg.id, msg.text.length);
        this.addEventListener('message', (e) => {
          if (e.data?.id === msg.id) console.log('PAGE_WORKER_MS', msg.id, Math.round(performance.now() - start));
        }, { once: true });
      }
      return Reflect.apply(send, this, arguments);
    };
  });
  page.on('console', (msg) => { if (msg.text().startsWith('PAGE_')) console.log(msg.text()); });
  const reader = await openBook(file);
  await reader.revealHeader();
  await reader.headerBar.getByRole('button', { name: 'Selection chat' }).click();
  const panel = reader.notebook;
  const rubies = reader.bookElement('ruby.wl-gloss');
  const first = reader.bookElement('#demo ruby.wl-gloss rt').first();
  const start = Date.now();
  await panel.getByRole('button', { name: 'Show furigana' }).click();
  await expect(first).toHaveText('がっこう', { timeout: 45000 });
  console.log('PAGE_FIRST_MS', Date.now() - start, 'PAGE_RUBIES', await rubies.count());
  await page.screenshot({ path: info.outputPath('long.png') });
  expect(await reader.bookElement('#row419 ruby.wl-gloss').count()).toBe(0);
  expect(await rubies.count()).toBeLessThan(500);
  const turn = async (direction: 'next' | 'prev') => {
    await reader.foliateView.evaluate((el, dir) =>
      (el as HTMLElement & { next(): Promise<void>; prev(): Promise<void> })[dir](), direction);
  };
  const next = Date.now();
  await turn('next');
  await expect(first).toHaveCount(0);
  await expect.poll(() => rubies.count()).toBeGreaterThan(0);
  console.log('PAGE_NEXT_MS', Date.now() - next, 'PAGE_RUBIES', await rubies.count());
  await turn('prev');
  await expect(first).toHaveText('がっこう');
  await expect(reader.bookElement('#original rt')).toHaveText('きょう');
  await panel.getByRole('button', { name: 'Hide furigana' }).click();
  await expect(rubies).toHaveCount(0);
  await expect(reader.bookElement('#demo')).toHaveText('学校の前で待つ。');
});
