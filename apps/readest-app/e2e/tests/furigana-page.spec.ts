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
  const turn = async (direction: 'next' | 'prev') => {
    await reader.foliateView.evaluate((el, dir) =>
      (el as HTMLElement & { next(): Promise<void>; prev(): Promise<void> })[dir](), direction);
  };
  const inspect = async (label: string) => {
    await page.waitForTimeout(800);
    console.log('SEAM', label, await reader.foliateView.evaluate(el => {
      const range = (el as HTMLElement & { lastLocation?: { range?: Range } }).lastLocation?.range;
      const doc = range?.startContainer.ownerDocument;
      const frame = doc?.defaultView?.frameElement?.getBoundingClientRect();
      if (!doc || !frame) return 'No frame';
      const box = el.getBoundingClientRect();
      const rows = Array.from(doc.querySelectorAll('p[id^="row"]'));
      const tagged = rows.filter(row=>row.querySelector('ruby')).map(row=>Number(row.id.slice(3)));
      const shown = rows.filter(row => {
        const pos = row.getBoundingClientRect();
        const x = frame.left + pos.x + pos.width/2, y = frame.top + pos.y + pos.height/2;
        return x > box.left && x < box.right && y > box.top && y < box.bottom;
      }).map(row=>Number(row.id.slice(3)));
      return JSON.stringify({tagged,shown});
    }));

  };
  for (const [key, css] of Object.entries({
    tall:'html body p { line-height: 2.15 !important; }',
    medium:'html body p { line-height: 1.85 !important; }',
    short:'html body p { line-height: 1.65 !important; }',
    zero:'ruby.wl-gloss[data-furigana] > rt {line-height:0 !important;}', 
    compact:'ruby.wl-gloss[data-furigana] {line-height:1 !important;} ruby.wl-gloss[data-furigana] > rt {line-height:0 !important;}', 
  })) {
    await reader.bookElement('#demo').evaluate((word,css) => {
      const doc=word.ownerDocument;
      const s = doc.getElementById('measure') || doc.createElement('style');
      s.id='measure';
      s.textContent=css;
      doc.head.append(s);
    }, css);
    await page.waitForTimeout(900);
    await inspect(key + '-plain');
    await panel.getByRole('button', { name: 'Show furigana' }).click();
    await expect(first).toHaveText('がっこう', { timeout: 45000 });
    await inspect(key + '-annotated');
    await turn('next');
    await inspect(key + '-after');
    await turn('prev');
    await page.waitForTimeout(700);
    await panel.getByRole('button', { name:'Hide furigana' }).click();
    await expect(rubies).toHaveCount(0);
  }
});
