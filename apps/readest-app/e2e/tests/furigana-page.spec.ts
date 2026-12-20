import type { Locator } from '@playwright/test';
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
    Worker.prototype.postMessage = function (this: Worker, ...args: unknown[]) {
      const msg = args[0] as { text?: string; id?: number };
      if (typeof msg?.text === 'string' && typeof msg.id === 'number') {
        const start = performance.now();
        console.log('PAGE_REQUEST', msg.id, msg.text.length);
        this.addEventListener('message', (e) => {
          if (e.data?.id === msg.id) console.log('PAGE_WORKER_MS', msg.id, Math.round(performance.now() - start));
        }, { once: true });
      }
      return Reflect.apply(send, this, args);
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
  const visibleRows = async (label: string) => {

    const rowsInView = await reader.foliateView.evaluate(el => {
      const range = (el as HTMLElement & { lastLocation?: { range?: Range } }).lastLocation?.range;
      const doc = range?.startContainer.ownerDocument;
      const frame = doc?.defaultView?.frameElement?.getBoundingClientRect();
      if (!doc || !frame) return [];
      const box = el.getBoundingClientRect();
      const rows = Array.from(doc.querySelectorAll('p[id^="row"]'));
      const shown = rows.filter(row => {
        const pos = row.getBoundingClientRect();
        const x = frame.left + pos.x + pos.width/2, y = frame.top + pos.y + pos.height/2;
        return x > box.left && x < box.right && y > box.top && y < box.bottom;
      }).map(row=>Number(row.id.slice(3)));
      return shown;
    });
    console.log('PAGE_ROWS', label, rowsInView.join(','));
    expect(rowsInView.length).toBeGreaterThan(0);
    return rowsInView;
  };
  const before = await visibleRows('first');
  const next = Date.now();
  await turn('next');
  await expect(first).toHaveCount(0);
  await expect.poll(() => rubies.count()).toBeGreaterThan(0);
  console.log('PAGE_NEXT_MS', Date.now() - next, 'PAGE_RUBIES', await rubies.count());
  const after = await visibleRows('next');
  expect(after[0]).toBe(before.at(-1)! + 1);
  await turn('prev');
  await expect(first).toHaveText('がっこう');
  await expect(reader.bookElement('#original rt')).toHaveText('きょう');
  // Exercise several turns before settling and make sure there is no accumulation.
  for (let i = 0; i < 4; i++) await turn('next');
  await expect(first).toHaveCount(0);
  await expect.poll(() => rubies.count()).toBeGreaterThan(0);
  // Screen density depends on fonts and margins. Check the visible position, not a fixed row.
  await expect.poll(() => reader.foliateView.evaluate((el) => {
    const range = (el as HTMLElement & { lastLocation?: { range?: Range } }).lastLocation?.range;
    const doc = range?.startContainer.ownerDocument;
    const frame = doc?.defaultView?.frameElement?.getBoundingClientRect();
    if (!doc || !frame) return false;
    const labels = doc.querySelectorAll('p[id^="row"] ruby.wl-gloss');
    const sample = labels[Math.floor(labels.length / 2)];
    if (!sample || Number(sample.closest('p')?.id.slice(3)) <= 40) return false;
    // The wrapper is display:contents. Verify both painted components.
    const word = doc.createRange();
    word.selectNodeContents(sample.firstChild!);
    const box = el.getBoundingClientRect();
    return [word.getBoundingClientRect(), sample.querySelector('rt')!.getBoundingClientRect()].every((rect) => {
      const x = frame.left + rect.left + rect.width / 2;
      const y = frame.top + rect.top + rect.height / 2;
      return rect.width > 0 && rect.height > 0 && x > box.left && x < box.right &&
        y > box.top && y < box.bottom;
    });
  })).toBe(true);
  expect(await rubies.count()).toBeLessThan(500);
  for (let i = 0; i < 4; i++) await turn('prev');
  await expect(first).toHaveText('がっこう');
  await panel.getByRole('button', { name: 'Hide furigana' }).click();
  await expect(rubies).toHaveCount(0);
  await expect(reader.bookElement('#demo')).toHaveText('学校の前で待つ。');
});

// Measure actual text, not the outer ruby box. An absolutely positioned rt can
// leave its base in another column even when both elements exist on the page.
async function inspectReadings(hints: Locator, vertical: boolean, label: string) {
  const report = await hints.evaluateAll((words, vertical) => {
    const failures: string[] = [];
    const positions: string[] = [];
    for (const word of words) {
      const rt = word.querySelector('rt')!;
      const base = word.firstChild!;
      const range = word.ownerDocument.createRange();
      range.selectNodeContents(base);
      const b = range.getBoundingClientRect();
      range.selectNodeContents(rt);
      const r = range.getBoundingClientRect();
      const em = parseFloat(getComputedStyle(word).fontSize);
      const gap = vertical ? r.left - b.right : b.top - r.bottom;
      const shift = vertical ? (r.top + r.bottom - b.top - b.bottom) / 2
        : (r.left + r.right - b.left - b.right) / 2;
      const side = vertical ? r.left + r.width / 2 - b.right : b.top - r.top - r.height / 2;
      const msg = [base.textContent, rt.textContent, Math.round(shift), Math.round(gap),
        Math.round(side), Math.round(em), getComputedStyle(rt).position].join('/');
      if (positions.length < 4) positions.push(msg);
      if (!b.width || !r.width || Math.abs(shift) > em * 0.19 || gap > em * 0.4 ||
          side < -em * 0.04) failures.push(msg);
    }
    return { total: words.length, failed: failures.length, examples: failures.slice(0, 4), positions };
  }, vertical);
  console.log('ALIGN', label, JSON.stringify(report));
  expect(report.total).toBeGreaterThan(0);
  expect.soft(report.failed, label + ' readings must stay centered on their own base').toBe(0);
}

for (const mode of ['vertical', 'scrolled', 'horizontal'] as const) {
  test('one very long paragraph in ' + mode + ' mode', async ({ page, openBook }, info) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 1240, height: 800 });
    const file = info.outputPath(mode + '.epub');
    const files = unzipSync(sample);
    const sentence = '学校の前で待つ。明日は図書館に行きます。小学生と高校生、友達の家族が駅前の銀行で相談した。';
    const para = '<p id="huge">' + sentence.repeat(630) + '</p>';
    files['a.xhtml'] = strToU8(strFromU8(files['a.xhtml']!).replace('</body>', para + '</body>'));
    await writeFile(file, zipSync(files));
    const reader = await openBook(file);
    if (mode === 'vertical') {
      await reader.setWritingMode('Vertical Direction');
      await expect(reader.bookElement('#demo')).toHaveCSS('writing-mode', 'vertical-rl');
    }
    if (mode === 'scrolled') {
      await reader.foliateView.evaluate((el) => {
        (el as HTMLElement & { renderer: HTMLElement }).renderer.setAttribute('flow', 'scrolled');
      });
    }
    await reader.revealHeader();
    await reader.headerBar.getByRole('button', {name:'Selection chat'}).click();
    const panel = reader.notebook;
    const first = reader.bookElement('#demo ruby.wl-gloss rt').first();
    const hints = reader.bookElement('#huge ruby.wl-gloss');
    await panel.getByRole('button', {name:'Show furigana'}).click();
    await expect(first).toHaveText('がっこう');
    await expect.poll(() => hints.count()).toBeGreaterThan(0);
    const textBounds = () => reader.foliateView.evaluate(el => {
      const range = (el as HTMLElement & { lastLocation?: { range?: Range } }).lastLocation?.range;
      const doc = range?.startContainer.ownerDocument;
      const frame = doc?.defaultView?.frameElement?.getBoundingClientRect();
      const p = doc?.getElementById('huge');
      if (!doc || !frame || !p) throw Error('Missing reader page');
      const box = el.getBoundingClientRect();
      const walker = doc.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      const r = doc.createRange();
      let offset = 0;
      let first = -1;
      let last = -1;
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (n.parentElement?.closest('rt')) continue;
        const text = n as Text;
        r.selectNodeContents(n);
        const visible = (pos: DOMRect) => {
          const x = frame.left + pos.left + pos.width / 2;
          const y = frame.top + pos.top + pos.height / 2;
          return x > box.left && x < box.right && y > box.top && y < box.bottom;
        };
        if (Array.from(r.getClientRects()).some(visible)) {
          for (let i=0; i<text.length; i++) {
            r.setStart(text,i);
            r.setEnd(text,i+1);
            if (visible(r.getBoundingClientRect())) {
              if (first < 0) first = offset+i;
              last = offset+i;
            } else if (first >= 0) return { first, last };
          }
        }
        offset += text.length;
      }
      return { first, last };
    });
    const initial = await textBounds();
    const count = await hints.count();
    console.log('PAGE_MODE', mode, 'visible', count);
    expect(count).toBeLessThan(800);
    await page.screenshot({path:info.outputPath(mode + '.png')});
    await inspectReadings(hints, mode === 'vertical', mode + '-first');
    await reader.foliateView.evaluate((el) => (el as HTMLElement & {next(): Promise<void>}).next());
    await expect(first).toHaveCount(0);
    await expect.poll(() => hints.count()).toBeGreaterThan(0);
    expect(await hints.count()).toBeLessThan(800);
    await inspectReadings(hints, mode === 'vertical', mode + '-next');
    const following = await textBounds();
    console.log('PAGE_SEAM', mode, JSON.stringify({ initial, following }));
    if (mode !== 'scrolled') expect.soft(following.first).toBe(initial.last + 1);
    await page.screenshot({path: info.outputPath(mode + '-second.png')});
    if (mode === 'vertical') {
      await page.setViewportSize({ width: 2048, height: 1218 });
      await page.waitForTimeout(900);
      await expect.poll(() => hints.count()).toBeGreaterThan(0);
      await inspectReadings(hints, true, 'vertical-resize');
      await page.screenshot({ path: info.outputPath('wide.png') });
    }
    await panel.getByRole('button', {name:'Hide furigana'}).click();
    await expect(hints).toHaveCount(0);
    await expect(reader.bookElement('#huge')).toHaveText(sentence.repeat(630));
    await panel.getByRole('button', {name:'Show furigana'}).click();
    await expect.poll(() => hints.count()).toBeGreaterThan(0);
    await expect(reader.bookElement('#original rt')).toHaveText('きょう');
  });
}
