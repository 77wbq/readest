import type { GlossOccurrence } from '@/services/wordlens/types';

const GLOSS_CLASS = 'wl-gloss';

interface Segment {
  node: Text;
  /** Offset of this node's text within the concatenated model string. */
  start: number;
  from: number;
}

export interface SectionTextModel {
  text: string;
  locate(offset: number): { node: Text; offset: number };
  /** Whether [start, end) lies in one text node, the only span applyGlosses wraps. */
  canRender(start: number, end: number): boolean;
}

const isEligible = (node: Text): boolean => {
  let p: Node | null = node.parentNode;
  while (p) {
    if (p.nodeType === Node.ELEMENT_NODE) {
      const tag = (p as Element).tagName.toLowerCase();
      if (tag === 'rt' || tag === 'rp' || tag === 'ruby' || tag === 'script' || tag === 'style') {
        return false;
      }
    }
    p = p.parentNode;
  }
  return true;
};

/** Concatenate eligible text nodes and remember each node's slice offset. */
export const buildSectionTextModel = (
  doc: Document,
  separateNodes = false,
  visible?: Range,
): SectionTextModel => {
  const root = doc.body ?? doc.documentElement;
  const segments: Segment[] = [];
  let text = '';
  if (root) {
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) =>
        isEligible(n as Text) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
    });
    // Start at the paginator's boundary, even in a single multi-page text node.
    // Never walk from the beginning of the chapter to find the current page.
    let first: Node | null = null;
    if (visible) {
      const start = visible.startContainer;
      walker.currentNode = start;
      if (start.nodeType === Node.TEXT_NODE) {
        if (isEligible(start as Text)) first = start;
      } else if (visible.startOffset) {
        let last = start.childNodes[visible.startOffset - 1]!;
        while (last.lastChild) last = last.lastChild;
        walker.currentNode = last;
      }
    }
    for (let n = first ?? walker.nextNode(); n; n = walker.nextNode()) {
      const t = n as Text;
      if (visible && !visible.intersectsNode(t)) break;
      const from = t === visible?.startContainer ? visible.startOffset : 0;
      const end = t === visible?.endContainer ? visible.endOffset : t.length;
      const data = t.substringData(from, end - from);
      if (!data) continue;
      // Morphology must not join the end of a heading to the next paragraph.
      if (separateNodes && text) text += '\n';
      segments.push({ node: t, start: text.length, from });
      text += data;
    }
  }
  const locate = (offset: number) => {
    let lo = 0;
    let hi = segments.length - 1;
    let seg = segments[0]!;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const s = segments[mid]!;
      if (offset < s.start) hi = mid - 1;
      else {
        seg = s;
        lo = mid + 1;
      }
    }
    return { node: seg.node, offset: seg.from + offset - seg.start };
  };
  // Locate the last character, not the exclusive end: a word ending where its
  // text node ends (`<i>word</i>`, `word<sup>`) would resolve into the next node.
  const canRender = (start: number, end: number) => locate(start).node === locate(end - 1).node;
  return { text, locate, canRender };
};

const selectOccurrence = (range: Range, model: SectionTextModel, occ: GlossOccurrence): boolean => {
  if (!model.canRender(occ.start, occ.end)) return false;
  const s = model.locate(occ.start);
  const e = model.locate(occ.end - 1);
  range.setStart(s.node, s.offset);
  range.setEnd(e.node, e.offset + 1);
  return true;
};

/**
 * A compound may straddle two existing lines. Split its visual label at
 * that boundary so neither fragment is centered in the empty area between
 * the two lines. Do not change the cached word or its dictionary reading.
 */
export function fitPageReadings(
  doc: Document,
  model: SectionTextModel,
  readings: GlossOccurrence[],
): GlossOccurrence[] {
  const range = doc.createRange();
  if (!range.getClientRects) return readings;
  return readings.flatMap((item) => {
    const { word, gloss, start } = item;
    if (word.length < 2 || gloss.length < 2 || !selectOccurrence(range, model, item)) return [item];
    if (range.getClientRects().length < 2) return [item];

    // Find the first character on the second line. Keep surrogate pairs intact.
    let cut = 0;
    for (const char of word) {
      range.setEnd(range.startContainer, range.startOffset + cut + char.length);
      if (range.getClientRects().length > 1) break;
      cut += char.length;
    }
    if (!cut || cut === word.length) return [item];
    const split = start + cut;
    const fraction = Array.from(word.slice(0, cut)).length / Array.from(word).length;
    const at = Math.max(1, Math.min(gloss.length - 1, Math.round(gloss.length * fraction)));
    return [
      { start, end: split, word: word.slice(0, cut), gloss: gloss.slice(0, at) },
      { start: split, end: item.end, word: word.slice(cut), gloss: gloss.slice(at) },
    ];
  });
}

// Measure all glyphs in the reader frame before setting any styles. A
// relative inline can report its origin in an earlier fragmented column.
export function positionReadings(doc: Document, rubies: HTMLElement[]) {
  const range = doc.createRange();
  const win = doc.defaultView;
  if (!range.getBoundingClientRect || !win) return;
  const anchors = rubies.map((ruby) => {
    range.selectNodeContents(ruby.firstChild!);
    const rect = range.getBoundingClientRect();
    const vertical = win.getComputedStyle(ruby).writingMode.startsWith('vertical');
    return { rt: ruby.querySelector('rt')!, vertical, rect };
  });
  for (const { rt, vertical, rect } of anchors) {
    const left = vertical ? rect.right : rect.left + rect.width / 2;
    const top = vertical ? rect.top + rect.height / 2 : rect.top;
    rt.style.setProperty('left', left + 'px', 'important');
    rt.style.setProperty('top', top + 'px', 'important');
    rt.style.setProperty('transform', vertical ? 'translate(0, -50%)' : 'translate(-50%, -100%)', 'important');
    const size = (vertical ? rect.height : rect.width) / Array.from(rt.textContent || ' ').length;
    rt.style.setProperty('font-size', 'min(0.48em, ' + size + 'px)', 'important');
  }
}

/** Wrap each occurrence as <ruby class=wl-gloss cfi-skip>word<rt cfi-inert>gloss</rt></ruby>. */
export const applyGlosses = (
  doc: Document,
  model: SectionTextModel,
  occurrences: GlossOccurrence[],
): HTMLElement[] => {
  const inserted: HTMLElement[] = [];
  const sorted = [...occurrences].sort((a, b) => b.start - a.start);
  // One Range for every hint: the browser updates each live Range on every
  // change to the document until it is collected, so a Range per hint made
  // drawing quadratic in the number of hints.
  const range = doc.createRange();
  for (const occ of sorted) {
    if (!selectOccurrence(range, model, occ)) continue;
    const ruby = doc.createElement('ruby');
    ruby.className = GLOSS_CLASS;
    ruby.setAttribute('cfi-skip', '');
    const rt = doc.createElement('rt');
    rt.setAttribute('cfi-inert', '');
    rt.textContent = occ.gloss;
    try {
      const word = range.extractContents();
      ruby.appendChild(word);
      ruby.appendChild(rt);
      range.insertNode(ruby);
      inserted.push(ruby);
    } catch {
      // Range became invalid (concurrent mutation); skip this one.
    }
  }
  return inserted;
};

/** Whether the section shows any hints. */
export const hasGlosses = (doc: Document) => !!doc.querySelector(`ruby.${GLOSS_CLASS}`);

/**
 * Unwrap every injected gloss and join the text nodes, restoring the original
 * text. A section without glosses is left as it is unless `joinText` asks for
 * the join: this runs for every loaded section after each section load, Word
 * Lens on or off. Returns whether any gloss was removed.
 */
export const clearGlosses = (doc: Document, joinText = false, page?: HTMLElement[]): boolean => {
  const rubies = page ?? doc.querySelectorAll(`ruby.${GLOSS_CLASS}`);
  const parents = new Set<Node>();
  if (!rubies.length && !joinText) return false;
  rubies.forEach((ruby) => {
    ruby.querySelectorAll('rt').forEach((rt) => rt.remove());
    const parent = ruby.parentNode;
    if (!parent) return;
    if (page) parents.add(parent);
    while (ruby.firstChild) parent.insertBefore(ruby.firstChild, ruby);
    parent.removeChild(ruby);
  });
  if (page) parents.forEach((parent) => parent.normalize());
  else (doc.body ?? doc.documentElement)?.normalize();
  return rubies.length > 0;
};

/** The range over a gloss's word, without its <rt> hint; null if it can't be made. */
export const glossWordRange = (ruby: Element): Range | null => {
  const range = ruby.ownerDocument.createRange();
  try {
    range.selectNodeContents(ruby);
    const rt = ruby.querySelector('rt');
    if (rt) range.setEndBefore(rt);
  } catch {
    return null;
  }
  return range;
};

/** Given a tap target, return the base word if it is inside a gloss, else null. */
export const findGlossWord = (target: HTMLElement | null): string | null => {
  const ruby = target?.closest(`ruby.${GLOSS_CLASS}`);
  if (!ruby) return null;
  const clone = ruby.cloneNode(true) as Element;
  clone.querySelectorAll('rt').forEach((rt) => rt.remove());
  const word = clone.textContent?.trim() ?? '';
  return word || null;
};
