import { useEffect, useEffectEvent, useState } from 'react';

const hasFiles = (event: DragEvent) =>
  event.dataTransfer?.types.includes('Files') ?? false;

/** Takes a file dropped anywhere on the page. Returns true while a file is over the page. */
export function useFileDrop(on: {
  enter: () => void;
  drop: (file: File) => void;
}) {
  const [over, setOver] = useState(false);
  const enter = useEffectEvent(on.enter);
  const drop = useEffectEvent(on.drop);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let inside = 0; // every element under the pointer sends its own enter and leave
    const listen = (type: string, handle: (event: DragEvent) => void) =>
      window.addEventListener(
        type,
        (event) => {
          if (hasFiles(event as DragEvent)) handle(event as DragEvent);
        },
        { signal },
      );
    listen('dragenter', () => {
      inside++;
      enter();
      setOver(true);
    });
    listen('dragleave', () => {
      inside = Math.max(0, inside - 1);
      if (!inside) setOver(false);
    });
    listen('dragover', (event) => event.preventDefault());
    listen('drop', (event) => {
      event.preventDefault();
      inside = 0;
      setOver(false);
      const file = event.dataTransfer?.files[0];
      if (file) drop(file);
    });
    return () => controller.abort();
  }, []);
  return over;
}
