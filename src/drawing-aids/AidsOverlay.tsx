import { useEffect } from 'react';
import { useSceneStore } from '../state/store';
import { capture } from '../scene/capture';
import { frameRect } from './frame';
import { useOverlayStore } from './overlayStore';
import { valuePercent } from './value';

const clamp = (v: number, max: number) => Math.min(max - 12, Math.max(12, v));
const canvas = () => document.querySelector<HTMLCanvasElement>('.viewport canvas');

/** Paper frame, horizon, vanishing points, mirror mode and value picker (RF-64, 81, 82, 83). */
export function AidsOverlay() {
  const { camera, aids } = useSceneStore((s) => s.scene);
  const { w, h, horizonY, vps, value } = useOverlayStore();

  // Mirror (RF-82): flip the canvas only; M toggles it.
  useEffect(() => {
    const c = canvas();
    if (c) c.style.transform = aids.mirror ? 'scaleX(-1)' : '';
    document.querySelector('.viewport')?.classList.toggle('mirrored', aids.mirror);
  }, [aids.mirror, w]); // w: re-apply once the canvas exists
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest('input,textarea,select,[contenteditable]')) return;
      if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const { updateAids } = useSceneStore.getState();
        updateAids({ mirror: !useSceneStore.getState().scene.aids.mirror });
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  // Value picker (RF-83): listens in capture phase on the canvas, so orbit keeps working.
  useEffect(() => {
    const c = canvas();
    if (!aids.valuePicker || !c) {
      useOverlayStore.setState({ value: null });
      return;
    }
    const pick = (e: PointerEvent) => {
      const { gl, scene, camera: cam } = capture;
      if (!gl || !scene || !cam) return;
      const r = c.getBoundingClientRect();
      const fx = (aids.mirror ? r.right - e.clientX : e.clientX - r.left) / r.width;
      const px = Math.min(c.width - 1, Math.floor(fx * c.width));
      const py = Math.min(c.height - 1, Math.floor((1 - (e.clientY - r.top) / r.height) * c.height));
      gl.render(scene, cam); // fresh frame, then read synchronously before the buffer is cleared
      const out = new Uint8Array(4);
      gl.getContext().readPixels(px, py, 1, 1, gl.getContext().RGBA, gl.getContext().UNSIGNED_BYTE, out);
      const rgb: [number, number, number] = [out[0], out[1], out[2]];
      useOverlayStore.setState({ value: { pct: valuePercent(...rgb), rgb, x: e.clientX, y: e.clientY } });
    };
    c.addEventListener('pointerdown', pick, true);
    return () => c.removeEventListener('pointerdown', pick, true);
  }, [aids.valuePicker, aids.mirror, w]);

  if (!w || !h) return null;
  const f = frameRect(w, h, camera.frame, camera.frameLandscape);
  const m = camera.frameMargin * Math.min(f.w, f.h);
  return (
    <>
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        {camera.frame !== 'none' && (
          <>
            <path d={`M0 0H${w}V${h}H0Z M${f.x} ${f.y}h${f.w}v${f.h}h${-f.w}Z`} fill="rgba(0,0,0,0.45)" fillRule="evenodd" />
            {m > 0 && <rect x={f.x + m} y={f.y + m} width={f.w - 2 * m} height={f.h - 2 * m} fill="none" stroke="#fff" strokeDasharray="6 4" />}
          </>
        )}
        {aids.horizon && horizonY !== null && <line x1={0} x2={w} y1={horizonY} y2={horizonY} stroke="#0a7" strokeWidth={1.5} />}
        {aids.horizon &&
          vps.map((v) => (
            <circle key={v.axis} cx={clamp(v.x, w)} cy={clamp(v.y, h)} r={v.x < 0 || v.x > w || v.y < 0 || v.y > h ? 4 : 6} fill="#e60" />
          ))}
      </svg>
      {value && (
        <div style={{ position: 'fixed', left: value.x + 12, top: value.y + 12, background: '#fff', border: '1px solid #333', padding: '2px 6px', pointerEvents: 'none', font: '12px sans-serif', display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={{ width: 14, height: 14, background: `rgb(${value.rgb})`, border: '1px solid #333' }} />
          {value.pct} %
        </div>
      )}
    </>
  );
}
