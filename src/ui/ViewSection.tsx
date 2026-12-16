import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import { QUICK_VIEWS, viewPosition } from '../scene/camera/math';
import { capture } from '../scene/capture';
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
  const { camera, aids } = useSceneStore((s) => s.scene);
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
      </details>
      <details>
        <summary>{t('section.aids')}</summary>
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
