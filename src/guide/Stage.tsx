import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useUiStore } from '../ui/uiStore';
import { useGuideStore } from './guideStore';
import { cellView, sizeOf, useStage } from './stageStore';
import './guide.css';

const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
export const cellName = (i: number) => 'ABC'[i % 3] + (Math.floor(i / 3) + 1);

/** Magnifying glass: enlarge, or go back to the whole picture. */
const Lens = ({ out = false }) => (
  <svg className="lens" viewBox="0 0 16 16" aria-hidden="true">
    <path d={`M10.5 10.5 15 15M4.2 6.5H8.8${out ? '' : 'M6.5 4.2V8.8'}`} />
    <circle cx="6.5" cy="6.5" r="5.2" />
  </svg>
);

/**
 * Frame with the proportions of the paper and its grid, over the reference (`children`, or the 3D view behind it).
 * It also keeps the 3D view still: touching a square enlarges it instead of turning the model.
 */
export function Stage({ aspect, children }: { aspect: number; children?: ReactNode }) {
  const { t } = useTranslation();
  const { grid, cell, moving, drawing, envelope, set, compare, adjust } = useStage();
  const first = useGuideStore((s) => s.active?.steps[s.active.step] === 'frame');
  const box = first && envelope && !children && cell === null ? sizeOf(envelope) : null;
  const busy = useUiStore((s) => s.busy > 0) && !children;
  const drag = useRef<[number, number] | null>(null);
  // Same view as the camera's, for the flat layers. A 1x1 canvas of the frame's own proportion.
  const v = cell === null ? null : cellView(aspect, 1, aspect, cell);
  const zoom = v ? `scale(3) translate(${(-100 * v.x) / aspect}%, ${-100 * v.y}%)` : '';
  return (
    <div className="stage" style={{ pointerEvents: moving ? 'none' : 'auto' }}>
      <div className="stage-frame" style={{ aspectRatio: aspect, '--a': aspect } as React.CSSProperties}>
        {children && <div className="stage-layer" style={{ transform: zoom }}>{children}</div>}
        {drawing && (
          <img
            className="stage-layer stage-drawing"
            src={drawing.url}
            alt={t('guide.compare.alt')}
            draggable={false}
            style={{
              opacity: drawing.opacity / 100,
              transform: `translate(${drawing.x}%, ${drawing.y}%) rotate(${drawing.turn}deg) scale(${drawing.size / 100})`,
            }}
            onError={() => compare(null)}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = [e.clientX, e.clientY];
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              const r = e.currentTarget.parentElement!.getBoundingClientRect();
              adjust({ x: drawing.x + (100 * (e.clientX - drag.current[0])) / r.width, y: drawing.y + (100 * (e.clientY - drag.current[1])) / r.height });
              drag.current = [e.clientX, e.clientY];
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          />
        )}
        {grid && cell === null && (
          <svg className="stage-grid" viewBox="0 0 3 3" preserveAspectRatio="none" aria-hidden="true">
            <path d="M1 0V3M2 0V3M0 1H3M0 2H3" />
          </svg>
        )}
        {box && (
          <svg className="stage-envelope" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
            <rect x={box.x} y={box.y} width={box.w} height={box.h} />
            <polygon points={envelope!.join(' ')} />
          </svg>
        )}
        {busy && <p className="stage-busy" role="status">{t('guide.preparing')}</p>}
        {!moving && !drawing && (
          <div className={cell === null ? 'stage-cells' : 'stage-cells one'} role="group" aria-label={t('guide.cells')}>
            {(cell === null ? CELLS : [cell]).map((i) => (
              <button
                key={cell === null ? i : 'back'}
                type="button"
                aria-label={t(cell === null ? 'guide.zoomIn' : 'guide.zoomOut', { cell: cellName(i) })}
                onClick={() => set({ cell: cell === null ? i : null })}
              >
                {(grid || cell !== null) && <span aria-hidden="true">{cellName(i)}<Lens out={cell !== null} />{cell !== null && t('guide.zoomBack')}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      {cell !== null && (
        // Where the enlarged square is, and a way to go straight to another one.
        <div className="stage-map" role="group" aria-label={t('guide.cells')}>
          {CELLS.map((i) => (
            <button key={i} type="button" title={cellName(i)} aria-label={t('guide.zoomIn', { cell: cellName(i) })} aria-current={i === cell || undefined} onClick={() => set({ cell: i })} />
          ))}
        </div>
      )}
    </div>
  );
}
