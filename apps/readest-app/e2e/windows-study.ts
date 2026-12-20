import { chromium, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { ReaderPage } from './pages/ReaderPage';
import { sample } from './fixtures/studyBook';

async function verify() {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9235');
  try {
    const pages = () => browser.contexts().flatMap((ctx) => ctx.pages());
    await expect.poll(() => pages().map((p) => p.url()), { timeout: 60000 })
      .toContainEqual(expect.stringMatching(/\/reader/));
    const page = pages().find((p) => p.url().includes('/reader'))!;
    const reader = new ReaderPage(page);
    page.setDefaultTimeout(20000);
    page.on('pageerror', (e) => console.log(e.message));
    page.on('response', (r) => {
      if (/kuromoji|furigana/.test(r.url())) console.log(r.status(),r.url());
    });
    try {
      await reader.waitForReady();
      await expect(reader.bookElement('#demo')).toHaveText('学校の前で待つ。', { timeout: 30000 });
      await reader.revealHeader();
      await reader.headerBar.getByRole('button', {name: /Selection chat|选文对话/}).click();
      const panel = page.locator('.notebook-container');
      await panel.getByRole('button', {name: /Show furigana|显示假名/}).click();
      await expect(reader.bookElement('#demo ruby.wl-gloss rt').first())
        .toHaveText('がっこう', { timeout: 30000 });
      await reader.selectElementText('#demo');
      await expect(panel.locator('blockquote')).toHaveText('学校の前で待つ。');
      console.log('Readest Windows x64: EPUB, packaged IPADIC, selection panel passed.');
    } finally {
      await page.screenshot({ path: 'portable-study.png' }).catch(() => {});
    }
  } finally {
    await browser.close();
  }
}

const task = process.argv[2] === 'prepare' ? writeFile('sample.epub', sample) : verify();
task.catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
