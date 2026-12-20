import type { GlossOccurrence } from '@/services/wordlens/types';

type Token = [surface: string, reading: string];

const han = /[\p{Script=Han}々〆ヶ]/u;
const hiragana = (text: string) =>
  text.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 96));

// Split only at kana that the surface and reading share. Keep irregular
// compounds (今日) together. Offsets are UTF-16, the unit used by DOM ranges.
export function alignReading(word: string, reading: string): GlossOccurrence[] {
  if (!han.test(word) || !reading || reading === '*') return [];
  const kana = hiragana(reading);
  if (!/^[ぁ-ゖーゝゞ]+$/u.test(kana)) return [];
  const chunks = word.match(/[\p{Script=Han}々〆ヶ]+|[^\p{Script=Han}々〆ヶ]+/gu) ?? [];
  let start = 0;
  let cursor = 0;
  const result: GlossOccurrence[] = [];
  for (const [i, part] of chunks.entries()) {
    const end = start + part.length;
    if (!han.test(part)) {
      if (!kana.startsWith(hiragana(part), cursor)) return [];
      cursor += part.length;
    } else {
      const next = hiragana(chunks[i + 1] ?? '');
      const stop = !next
        ? kana.length
        : i + 2 === chunks.length
          ? kana.length - next.length
          : kana.indexOf(next, cursor + 1);
      if (stop <= cursor) return [];
      result.push({ start, end, word: part, gloss: kana.slice(cursor, stop) });
      cursor = stop;
    }
    start = end;
  }
  return cursor === kana.length ? result : [];
}

export function planReadings(text: string, tokens: Token[]): GlossOccurrence[] {
  let offset = 0;
  const hints: GlossOccurrence[] = [];
  for (const [surface, reading] of tokens) {
    if (!surface) continue;
    const start = text.indexOf(surface, offset);
    if (start === -1) continue;
    for (const hint of alignReading(surface, reading)) {
      hints.push({ ...hint, start: start + hint.start, end: start + hint.end });
    }
    offset = start + surface.length;
  }
  return hints;
}

let worker: Worker | undefined;
let nextId = 0;
const pending = new Map<number, { finish: (tokens: Token[]) => void; fail: () => void }>();

function resetWorker() {
  worker?.terminate();
  worker = undefined;
  for (const task of pending.values()) task.fail();
  pending.clear();
}

export function readJapanese(text: string): Promise<GlossOccurrence[]> {
  if (!han.test(text)) return Promise.resolve([]);
  return new Promise((resolve, reject) => {
    if (!worker) {
      worker = new Worker('/furigana-worker.js');
      worker.onerror = resetWorker;
      worker.onmessageerror = resetWorker;
      worker.onmessage = ({ data }: MessageEvent<{ id: number; tokens?: Token[] }>) => {
        if (!data.tokens) return resetWorker();
        pending.get(data.id)?.finish(data.tokens);
        pending.delete(data.id);
      };
    }
    const id = ++nextId;
    const timer = setTimeout(resetWorker, 60000);
    pending.set(id, {
      finish: (tokens) => {
        clearTimeout(timer);
        resolve(planReadings(text, tokens));
      },
      fail: () => {
        clearTimeout(timer);
        reject(new Error('Japanese dictionary unavailable'));
      },
    });
    worker.postMessage({ id, text });
  });
}
