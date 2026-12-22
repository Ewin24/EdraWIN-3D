import { useEffect, useRef, useState } from 'react';
import { useUiStore } from '../ui/uiStore';

/**
 * Latest result of a slow job. While a slider moves only one job runs at a time and the ones in
 * between are dropped; the previous result stays on screen meanwhile.
 */
export function useSculpt<T>(key: string, job: () => Promise<T>): T | null {
  const [result, setResult] = useState<T | null>(null);
  const state = useRef<{ alive: boolean; running: boolean; next: (() => Promise<T>) | null }>({ alive: true, running: false, next: null });
  useEffect(() => {
    const s = state.current;
    s.alive = true;
    return () => {
      s.alive = false;
    };
  }, []);
  useEffect(() => {
    const s = state.current;
    s.next = job;
    if (s.running) return;
    const run = async () => {
      s.running = true;
      useUiStore.getState().addBusy(1);
      try {
        while (s.next && s.alive) {
          const current = s.next;
          s.next = null;
          const r = await current();
          if (s.alive && !s.next) setResult(r);
        }
      } finally {
        s.running = false;
        useUiStore.getState().addBusy(-1);
      }
    };
    run().catch((e) => console.error(e));
    // `key` identifies the job.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return result;
}
