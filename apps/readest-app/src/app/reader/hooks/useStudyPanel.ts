import { useLayoutEffect, useState } from 'react';
import { useDrag } from '@/hooks/useDrag';
import { useNotebookStore } from '@/store/notebookStore';
import { studySheetForWindow } from '../utils/selectionStudy';

function viewport() {
  const view = window.visualViewport;
  return {
    height: Math.round(view?.height ?? window.innerHeight),
    top: Math.round(view?.offsetTop ?? 0),
  };
}

// The layout viewport decides the mode. Only the visual viewport shrinks for
// the keyboard, so focusing the question field never changes the pin state.
export function useStudyPanel(active: boolean, ios: boolean, dismiss: () => void) {
  const [sheet, setSheet] = useState(() => studySheetForWindow(ios));
  const [frame, setFrame] = useState(viewport);
  const [ratio, setRatio] = useState(0.68);
  useLayoutEffect(() => {
    if (!active) return;
    const view = window.visualViewport;
    const resize = () => {
      const next = studySheetForWindow(ios);
      setSheet(next);
      const store = useNotebookStore.getState();
      if (store.isNotebookPinned === next) store.setNotebookPin(!next);
      setFrame(viewport());
    };
    const keyboard = () => setFrame(viewport());
    resize();
    window.addEventListener('resize', resize);
    view?.addEventListener('resize', keyboard);
    view?.addEventListener('scroll', keyboard);
    return () => {
      window.removeEventListener('resize', resize);
      view?.removeEventListener('resize', keyboard);
      view?.removeEventListener('scroll', keyboard);
    };
  }, [active, ios]);

  const clamp = (value: number) => Math.min(1, Math.max(0.45, value));
  const drag = useDrag(
    ({ clientY }) => setRatio(clamp(1 - (clientY - frame.top) / frame.height)),
    ({ key }) => setRatio((v) => clamp(v + (key === 'ArrowUp' ? 0.1 : -0.1))),
    ({ canceled, clientY, deltaY }) => {
      if (canceled) setRatio(ratio);
      else if (deltaY > 40 && clientY > frame.top + frame.height * 0.76) dismiss();
    },
    'row-resize',
  );
  const keyboardOpen = frame.height < window.innerHeight - 100;
  const height = Math.min(frame.height, Math.max(360, frame.height * ratio));
  const size = keyboardOpen ? frame.height : height;
  return {
    sheet: active && sheet,
    top: frame.top + frame.height - size,
    height: size,
    bottom: active && !sheet && keyboardOpen ? window.innerHeight - frame.height - frame.top : 0,
    ...drag,
  };
}
