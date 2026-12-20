import { writeFile } from 'node:fs/promises';
import { zipSync, strToU8 } from 'fflate';
import { test, expect } from '../fixtures/base';

const sample = zipSync({
  mimetype: strToU8('application/epub+zip'),
  'META-INF/container.xml': strToU8('<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'),
  'book.opf': strToU8('<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>雨の日</dc:title><dc:identifier id="id">study-demo</dc:identifier><dc:language>ja</dc:language></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>'),
  'a.xhtml': strToU8('<html xmlns="http://www.w3.org/1999/xhtml" lang="ja"><head><title>雨の日</title></head><body><h2>雨の日</h2><p id="demo">学校の前で待つ。</p><p id="other">明日は図書館に行きます。</p><p><ruby id="original">今日<rt>きょう</rt></ruby>は休みです。</p></body></html>'),
}, { level: 0 });

test('pinned panel, offline dictionary, clean quote and editable draft', async ({ page, openBook }, info) => {
  const file = info.outputPath('sample.epub');
  await writeFile(file, sample);
  page.on('pageerror', (e) => console.log('page error', e.message));
  page.on('response', r => {
    if (r.url().includes('kuromoji') || r.url().includes('furigana')) console.log(r.status(),r.url());
  });
  const reader = await openBook(file);
  await reader.revealHeader();
  await reader.headerBar.getByRole('button', { name: 'Selection chat' }).click();
  await expect(reader.notebook).toBeVisible();
  const panel = reader.notebook;
  await panel.getByRole('button', { name: 'Show furigana' }).click();
  await expect(reader.bookElement('#demo ruby.wl-gloss rt').first()).toHaveText('がっこう');
  await expect(reader.bookElement('#demo ruby.wl-gloss rt').last()).toHaveText('ま');
  await expect(reader.bookElement('#original rt')).toHaveText('きょう');
  await reader.selectElementText('#demo');
  await expect(panel.locator('blockquote')).toHaveText('学校の前で待つ。');
  const box = panel.locator('textarea');
  await panel.getByText('Explain the grammar.').click();
  await expect(box).toHaveValue('Explain the grammar.');
  await page.screenshot({ path: info.outputPath('study.png') });
  await reader.selectElementText('#other');
  await expect(panel.locator('blockquote')).toHaveText('明日は図書館に行きます。');
  await expect(box).toHaveValue('Explain the grammar.');
  await box.click();
  await reader.bookElement('#other').evaluate(el => el.ownerDocument.getSelection()?.removeAllRanges());
  await panel.getByRole('button', { name: 'Hide furigana' }).click();
  await expect(reader.bookElement('ruby.wl-gloss')).toHaveCount(0);
  await expect(reader.bookElement('#original rt')).toHaveText('きょう');
  await expect(reader.bookElement('#demo')).toHaveText('学校の前で待つ。');
});

test('custom model receives the selection only on submit and streams an answer', async ({ page, openBook }, info) => {
  const file = info.outputPath('sample.epub');
  await writeFile(file, sample);
  const requests: string[] = [];
  await page.route('https://api.deepseek.com/**', async route => {
    if (route.request().url().endsWith('/models')) {
      await route.fulfill({ json: { data: [{ id: 'demo-model' }] } });
      return;
    }
    requests.push(route.request().postData() || '');
    const chunk = { id: 'demo', model: 'demo-model', created: 10, choices: [{index:0, delta:{role:'assistant', content:'sample answer'}, finish_reason:'stop'}] };
    await route.fulfill({contentType:'text/event-stream', body:'data: '+JSON.stringify(chunk)+'\n\ndata: [DONE]\n\n'});
  });
  const reader = await openBook(file);
  await reader.revealHeader();
  await reader.headerBar.getByRole('button', {name:'Selection chat'}).click();
  const panel = reader.notebook;
  await panel.getByText('Configure AI', {exact:true}).click();
  await page.getByText('Enable AI Assistant', {exact:true}).click();
  await page.getByText('OpenAI Compatible', {exact:true}).click();
  await page.getByRole('button', {name:'DeepSeek',exact:true}).click();
  await page.locator('input[type="password"]:visible').fill('test-fixture-only');
  await expect(page.getByRole('option',{name:'demo-model',exact:true}).first()).toBeAttached();
  await page.keyboard.press('Escape');
  await reader.selectElementText('#demo');
  await expect(panel.locator('blockquote')).toHaveText('学校の前で待つ。');
  await panel.locator('textarea').fill('What does this mean?');
  expect(requests).toHaveLength(0);
  await panel.locator('textarea').press('Control+Enter');
  await expect(panel.getByText('sample answer')).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0]).toContain('学校の前で待つ。');
  expect(requests[0]).not.toContain('図書館');
  await page.screenshot({ path: info.outputPath('answer.png') });
});
test('Chinese UI keeps the panel after reload, restores the switch and lays out a short page', async ({ page, openBook }, info) => {
  await page.setViewportSize({width:1440,height:900});
  const file = info.outputPath('sample.epub');
  await writeFile(file, sample);
  const reader = await openBook(file);
  await reader.revealHeader();
  await reader.headerBar.getByRole('button', {name:'Selection chat'}).click();
  await reader.notebook.getByRole('button', {name:'Show furigana'}).click();
  await expect(reader.bookElement('#demo ruby.wl-gloss rt').first()).toHaveText('がっこう');
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'language', { get: () => 'zh-CN' });
    Object.defineProperty(navigator, 'languages', { get: () => ['zh-CN'] });
    localStorage.setItem('i18nextLng','zh-CN');
  });
  await page.reload();
  await reader.waitForReady();
  const panel = page.locator('.notebook-container');
  await expect(reader.bookElement('#demo')).toBeVisible();
  console.log('reopened',await page.evaluate(()=>({
    lang: navigator.language, locale:localStorage.getItem('i18nextLng'),
    panel:document.querySelector<HTMLElement>('.notebook-container')?.innerText,
  })));
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('button',{name:'隐藏假名'})).toBeVisible();
  await expect(reader.bookElement('#demo ruby.wl-gloss rt').first()).toHaveText('がっこう');
  await reader.selectElementText('#demo');
  await expect(panel.locator('blockquote')).toHaveText('学校の前で待つ。');
  await panel.getByText('这里的语法怎么理解？').click();
  await expect(panel.locator('textarea')).toHaveValue('这里的语法怎么理解？');
  await page.screenshot({path:info.outputPath('zh-CN.png')});
  const pageBox=await reader.viewer.boundingBox();
  const panelBox=await panel.boundingBox();
  expect(pageBox!.x+pageBox!.width).toBeLessThanOrEqual(panelBox!.x+1);
});
