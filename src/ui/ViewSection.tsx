import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import { QUICK_VIEWS, viewPosition } from '../scene/camera/math';
import { capture } from '../scene/capture';
import { useState } from 'react';
import { useOverlayStore } from '../drawing-aids/overlayStore';
import { Select, Slider } from './controls';

const GRIDS = ['none', '3x3', '4x4', 'custom'] as const;

/** Camera as currently orbited, so switching view/type starts from what the user sees. */
function liveCamera() {
  const { camera, controls } = capture;
  const cam = useSceneStore.getState().scene.camera;
  if (!camera || !controls) return cam;
  return {
    ...cam,
    position: [camera.position.x, camera.position.y, camera.position.z] as [number, number, number],
    target: [controls.target.x, controls.target.y, controls.target.z] as [number, number, number],
  };
}

export function ViewSection() {
  const { t } = useTranslation();
  const { camera, aids, cameras } = useSceneStore((s) => s.scene);
  const [name, setName] = useState('');
  const picked = useOverlayStore((s) => s.value);
  const setCameras = (c: typeof cameras) => {
    const { scene, setScene } = useSceneStore.getState();
    setScene({ ...scene, cameras: c });
  };
  const save = () => {
    const live = liveCamera();
    if (cameras.length < 10) setCameras([...cameras, { name: name.trim() || `#${cameras.length + 1}`, type: live.type, focalMm: live.focalMm, position: live.position, target: live.target }]);
    setName('');
  };
  const frames = ['none', 'a4', 'a5', 'letter', 'square', '16:9'] as const;
  const { updateCamera, updateAids } = useSceneStore.getState();
  const setCustom = (i: 0 | 1, v: number) => {
    const g: [number, number] = [...aids.gridCustom];
    g[i] = Math.min(20, Math.max(1, Math.floor(v) || 1));
    updateAids({ gridCustom: g });
  };
  return (
    <>
      <details open>
        <summary>{t('section.camera')}</summary>
        <Select
          label={t('camera.type')}
          value={camera.type}
          options={[
            { value: 'perspective', label: t('camera.perspective') },
            { value: 'orthographic', label: t('camera.orthographic') },
          ]}
          onChange={(type) => {
            const live = liveCamera();
            updateCamera({ type, position: live.position, target: live.target });
          }}
        />
        <Slider label={t('camera.focal')} value={camera.focalMm} min={14} max={200} step={1} onChange={(focalMm) => updateCamera({ focalMm })} />
        <div className="row" role="group" aria-label={t('camera.views')}>
          {QUICK_VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                const live = liveCamera();
                const d = Math.hypot(...live.position.map((c, i) => c - live.target[i])) || 8;
                updateCamera({ target: live.target, position: viewPosition(v, live.target, d) });
              }}
            >
              {t(`view.${v}`)}
            </button>
          ))}
        </div>
        <Slider label={t('viewv1.near')} value={camera.near} min={0.01} max={10} step={0.01} onChange={(near) => updateCamera({ near })} />
        <Slider label={t('viewv1.far')} value={camera.far} min={10} max={2000} step={10} onChange={(far) => updateCamera({ far })} />
        <label>
          <input type="checkbox" checked={camera.section.enabled} onChange={(e) => updateCamera({ section: { ...camera.section, enabled: e.target.checked } })} />
          {t('viewv1.section')}
        </label>
        {camera.section.enabled && (
          <>
            <Select
              label={t('viewv1.sectionAxis')}
              value={camera.section.axis}
              options={(['x', 'y', 'z'] as const).map((a) => ({ value: a, label: a.toUpperCase() }))}
              onChange={(axis) => updateCamera({ section: { ...camera.section, axis } })}
            />
            <Slider label={t('viewv1.sectionOffset')} value={camera.section.offset} min={-10} max={10} step={0.1} onChange={(offset) => updateCamera({ section: { ...camera.section, offset } })} />
          </>
        )}
        <Select
          label={t('viewv1.frame')}
          value={camera.frame}
          options={frames.map((f) => ({ value: f, label: t(`viewv1.${f}`) }))}
          onChange={(frame) => updateCamera({ frame })}
        />
        {camera.frame !== 'none' && (
          <>
            <label>
              <input type="checkbox" checked={camera.frameLandscape} onChange={(e) => updateCamera({ frameLandscape: e.target.checked })} />
              {t('viewv1.landscape')}
            </label>
            <Slider label={t('viewv1.margin')} value={camera.frameMargin} min={0} max={0.2} step={0.01} onChange={(frameMargin) => updateCamera({ frameMargin })} />
          </>
        )}
      </details>
      <details>
        <summary>{t('viewv1.cams')}</summary>
        <div className="row">
          <input aria-label={t('viewv1.camName')} placeholder={t('viewv1.camName')} value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
          <button type="button" disabled={cameras.length >= 10} title={cameras.length >= 10 ? t('viewv1.camMax') : undefined} onClick={save}>
            {t('viewv1.camSave')}
          </button>
        </div>
        {cameras.map((c, i) => (
          <div className="row" key={i}>
            <span>{c.name}</span>
            <button type="button" onClick={() => updateCamera({ type: c.type, focalMm: c.focalMm, position: c.position, target: c.target })}>
              {t('viewv1.camLoad')}
            </button>
            <button type="button" onClick={() => setCameras(cameras.filter((_, j) => j !== i))}>
              {t('viewv1.camDelete')}
            </button>
          </div>
        ))}
      </details>
      <details>
        <summary>{t('section.aids')}</summary>
        <label>
          <input type="checkbox" checked={aids.horizon} onChange={(e) => updateAids({ horizon: e.target.checked })} />
          {t('viewv1.horizon')}
        </label>
        <label>
          <input type="checkbox" checked={aids.mirror} onChange={(e) => updateAids({ mirror: e.target.checked })} />
          {t('viewv1.mirror')}
        </label>
        <label>
          <input type="checkbox" checked={aids.valuePicker} onChange={(e) => updateAids({ valuePicker: e.target.checked })} />
          {t('viewv1.picker')}
        </label>
        {aids.valuePicker && picked && <output>{t('viewv1.value')}: {picked.pct} %</output>}
        <Select
          label={t('aids.grid')}
          value={aids.grid}
          options={GRIDS.map((g) => ({ value: g, label: t(`aids.${g}`) }))}
          onChange={(grid) => updateAids({ grid })}
        />
        {aids.grid === 'custom' && (
          <div className="row">
            {([0, 1] as const).map((i) => (
              <label key={i}>
                {t(i === 0 ? 'aids.cols' : 'aids.rows')}
                <input type="number" min={1} max={20} value={aids.gridCustom[i]} onChange={(e) => setCustom(i, Number(e.target.value))} />
              </label>
            ))}
          </div>
        )}
      </details>
    </>
  );
}
