import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import { useUiStore } from './uiStore';
import { Check, Select, Slider } from './controls';
import { LightPad } from './LightPad';

const MAP_SIZES = [512, 1024, 2048, 4096] as const;

export function LightingSection() {
  const { t } = useTranslation();
  const { key, ambient, fill, shadows } = useSceneStore((s) => s.scene.lights);
  const { updateKeyLight, updateLights } = useSceneStore.getState();
  const place = useUiStore((s) => s.placeHighlight);
  const setUi = useUiStore((s) => s.set);
  return (
    <details open>
      <summary>{t('section.light')}</summary>
      <LightPad />
      <button type="button" aria-pressed={place} onClick={() => setUi({ placeHighlight: !place })}>
        {t('light.place')}
      </button>
      <p className="hint">{t('light.placeHint')}</p>
      <Slider label={t('light.azimuth')} value={key.azimuth} min={0} max={360} step={1} onChange={(azimuth) => updateKeyLight({ azimuth })} />
      <Slider label={t('light.elevation')} value={key.elevation} min={-90} max={90} step={1} onChange={(elevation) => updateKeyLight({ elevation })} />
      <Slider label={t('light.intensity')} value={key.intensity} min={0} max={10} step={0.1} onChange={(intensity) => updateKeyLight({ intensity })} />
      <Slider label={t('light.kelvin')} value={key.kelvin} min={2000} max={10000} step={100} onChange={(kelvin) => updateKeyLight({ kelvin })} />
      <Slider label={t('light.ambient')} value={ambient} min={0} max={2} step={0.05} onChange={(v) => updateLights({ ambient: v })} />
      <Slider label={t('light.fill')} value={fill} min={0} max={2} step={0.05} onChange={(v) => updateLights({ fill: v })} />
      <Check label={t('light.shadows')} checked={shadows.enabled} onChange={(enabled) => updateLights({ shadows: { ...shadows, enabled } })} />
      <Slider label={t('light.softness')} value={shadows.softness} min={0} max={1} step={0.05} onChange={(softness) => updateLights({ shadows: { ...shadows, softness } })} />
      <Select
        label={t('light.mapSize')}
        value={shadows.mapSize}
        options={MAP_SIZES.map((v) => ({ value: v, label: String(v) }))}
        onChange={(mapSize) => updateLights({ shadows: { ...shadows, mapSize } })}
      />
    </details>
  );
}
