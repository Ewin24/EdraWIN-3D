import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';

const R = 60;

/** Top-down view of the light hemisphere: centre = elevation 90, rim = -90, angle = azimuth. */
export function LightPad({ disabled = false }: { disabled?: boolean }) {
  const { t } = useTranslation();
  const key = useSceneStore((s) => s.scene.lights.key);
  const [drag, setDrag] = useState<{ azimuth: number; elevation: number } | null>(null);
  const a = drag ?? key;
  const r = ((90 - a.elevation) / 180) * R;
  const px = R + Math.sin((a.azimuth * Math.PI) / 180) * r;
  const py = R - Math.cos((a.azimuth * Math.PI) / 180) * r;

  const fromEvent = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - box.left) / box.width) * 2 * R - R;
    const dy = ((e.clientY - box.top) / box.height) * 2 * R - R;
    return {
      azimuth: ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360,
      elevation: 90 - (Math.min(Math.hypot(dx, dy), R) / R) * 180,
    };
  };
  return (
    <svg
      className="light-pad"
      aria-disabled={disabled}
      style={disabled ? { opacity: 0.4, pointerEvents: 'none' } : undefined}
      viewBox={`0 0 ${2 * R} ${2 * R}`}
      role="img"
      aria-label={t('light.pad')}
      tabIndex={0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag(fromEvent(e));
      }}
      onPointerMove={(e) => drag && setDrag(fromEvent(e))}
      onPointerUp={(e) => {
        const v = fromEvent(e);
        setDrag(null);
        const st = useSceneStore.getState();
        st.updateLights({ key: { ...st.scene.lights.key, ...v }, preset: '' }); // one undo step per drag
      }}
    >
      <circle cx={R} cy={R} r={R - 1} />
      <circle cx={R} cy={R} r={(R - 1) / 2} className="ring" />
      <circle cx={px} cy={py} r={6} className="dot" />
    </svg>
  );
}
