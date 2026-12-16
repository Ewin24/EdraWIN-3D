import { useSceneStore } from '../state/store';
import { gridDims } from './grid';

/** Proportion grid above the canvas (interior lines only, like the PNG export). */
export function GridOverlay() {
  const aids = useSceneStore((s) => s.scene.aids);
  const dims = gridDims(aids);
  if (!dims) return null;
  const [cols, rows] = dims;
  const lines = [];
  for (let i = 1; i < cols; i++) lines.push(<line key={`c${i}`} x1={(100 * i) / cols} y1={0} x2={(100 * i) / cols} y2={100} />);
  for (let j = 1; j < rows; j++) lines.push(<line key={`r${j}`} x1={0} y1={(100 * j) / rows} x2={100} y2={(100 * j) / rows} />);
  return (
    <svg className="grid-overlay" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {lines}
    </svg>
  );
}
