import { zipSync, strToU8 } from 'fflate';

export const sample = zipSync({
  mimetype: strToU8('application/epub+zip'),
  'META-INF/container.xml': strToU8('<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'),
  'book.opf': strToU8('<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>雨の日</dc:title><dc:identifier id="id">study-demo</dc:identifier><dc:language>ja</dc:language></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>'),
  'a.xhtml': strToU8('<html xmlns="http://www.w3.org/1999/xhtml" lang="ja"><head><title>雨の日</title></head><body><h2>雨の日</h2><p id="demo">学校の前で待つ。</p><p id="other">明日は図書館に行きます。</p><p><ruby id="original">今日<rt>きょう</rt></ruby>は休みです。</p></body></html>'),
}, { level: 0 });
