import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import type { RenderMode } from '../state/scene';
import { FALSE_COLOR_LEGEND } from '../render-modes';
import { Check, Select, Slider } from './controls';

const MODES: RenderMode[] = ['pbr', 'flat', 'values', 'notan', 'lines', 'hatching', 'charcoal'];

export function RenderSection() {
  const { t } = useTranslation();
  const render = useSceneStore((s) => s.scene.render);
  const { updateRender } = useSceneStore.getState();
  return (
    <details>
      <summary>{t('section.render')}</summary>
      <Select
        label={t('render.mode')}
        value={render.mode}
        options={MODES.map((m) => ({ value: m, label: t(m === 'hatching' || m === 'charcoal' ? `renderv2.${m}` : `render.${m}`) }))}
        onChange={(mode) => updateRender({ mode })}
      />
      <Slider label={t('render.steps')} value={render.valueSteps} min={2} max={7} step={1} onChange={(valueSteps) => updateRender({ valueSteps })} />
      {(render.mode === 'hatching' || render.mode === 'charcoal') && (
        <>
          <Slider label={t('renderv2.density')} value={render.hatchDensity ?? 4} min={1} max={10} step={0.5} onChange={(hatchDensity) => updateRender({ hatchDensity })} />
          <Slider label={t('renderv2.width')} value={render.hatchWidth ?? 0.4} min={0.1} max={1} step={0.05} onChange={(hatchWidth) => updateRender({ hatchWidth })} />
        </>
      )}
      <Check label={t('render.outlines')} checked={render.outlines} onChange={(outlines) => updateRender({ outlines })} />
      <Slider label={t('render.outlineWidth')} value={render.outlineWidth} min={1} max={8} step={0.5} onChange={(outlineWidth) => updateRender({ outlineWidth })} />
      <Check label={t('renderv1.wireframe')} checked={render.wireframe} onChange={(wireframe) => updateRender({ wireframe })} />
      <Check label={t('renderv1.construction')} checked={render.constructionLines} onChange={(constructionLines) => updateRender({ constructionLines })} />
      <Check label={t('renderv1.falseColor')} checked={render.falseColor} onChange={(falseColor) => updateRender({ falseColor })} />
      {render.falseColor &&
        FALSE_COLOR_LEGEND.map((e) => (
          <div key={e.key} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12 }}>
            <span style={{ width: 12, height: 12, background: e.color, border: '1px solid #888' }} />
            {t(`renderv1.fc.${e.key}`)}
          </div>
        ))}
      <Check label={t('renderv1.ao')} checked={render.ao} onChange={(ao) => updateRender({ ao })} />
    </details>
  );
}
