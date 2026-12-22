import { useEffect, useState } from 'react';
import { useStage } from '../guide/stageStore';

const STROKE_MS = 260;

/** How many of `total` lines to show: they appear one by one, in drawing order. All at once with reduced motion. */
export function useStrokes(total: number): number {
  const replay = useStage((s) => s.replay);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let n = still ? total : 0;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShown(n);
    if (still) return;
    const id = setInterval(() => {
      setShown(++n);
      if (n >= total) clearInterval(id);
    }, STROKE_MS);
    return () => clearInterval(id);
  }, [total, replay]);
  return shown;
}
