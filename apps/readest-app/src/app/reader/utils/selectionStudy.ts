import { create } from 'zustand';
import type { ModelMessage } from 'ai';

export interface StudyTurn {
  quote: string;
  question: string;
  answer: string;
  target: string;
}

interface StudySession {
  quote: string;
  draft: string;
  turns: StudyTurn[];
}

export const emptyStudy: StudySession = { quote: '', draft: '', turns: [] };

interface StudyState {
  books: Record<string, StudySession>;
  patch: (key: string, changes: Partial<StudySession>) => void;
  discard: (key: string) => void;
}

// Session-only. Do not write book excerpts into settings or the sync service.
export const useStudyStore = create<StudyState>((set) => ({
  books: {},
  patch: (key, changes) => set(({ books }) => ({
    books: { ...books, [key]: { ...(books[key] ?? emptyStudy), ...changes } },
  })),
  discard: (key) => set(({ books }) => {
    const next = { ...books };
    delete next[key];
    return { books: next };
  }),
}));

export function studyMessages(turns: StudyTurn[], target: string, quote: string, question: string) {
  const messages: ModelMessage[] = [];
  const userText = (passage: string, prompt: string) =>
    passage ? JSON.stringify({ passage, question: prompt }) : prompt;
  for (const turn of turns.filter((t) => t.target === target).slice(-4)) {
    messages.push({ role: 'user', content: userText(turn.quote, turn.question) });
    messages.push({ role: 'assistant', content: turn.answer });
  }
  messages.push({ role: 'user', content: userText(quote, question) });
  return messages;
}

// Keep the reading surface usable on a landscape phone and in iPad Split View.
export function usesStudySheet(width: number, height: number, touch: boolean) {
  return width < 640 || (touch && (width < 960 || height > width));
}

export function studySheetForWindow(ios: boolean) {
  return usesStudySheet(window.innerWidth, window.innerHeight, ios || navigator.maxTouchPoints > 0);
}
