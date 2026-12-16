import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import { useUiStore } from './uiStore';
import type { ExtraLight } from '../state/scene';
import { LIGHT_PRESETS } from '../lighting/presets';
import { HDRIS } from '../lighting/hdri';
import { Check, ColorField, Select, Slider } from './controls';
import { LightPad } from './LightPad';

const MAP_SIZES = [512, 1024, 2048, 4096] as const;
const MAX_EXTRA = 4;
const PRESET_NAMES = Object.keys(LIGHT_PRESETS) as (keyof typeof LIGHT_PRESETS)[];

/**
 * Day cycle: 24 h in 60 s, written to the store 4x per second (throttle) so Lights.tsx re-renders cheaply.
 * Undo history is paused while playing, so the whole run becomes one undo step instead of flooding it.
 */
function useDayCycle(playing: boolean) {
  useEffect(() => {
    if (!playing) return;
    const temporal = useSceneStore.temporal.getState();
    const before = useSceneStore.getState().scene;
    temporal.pause();
    const id = setInterval(() => {
      const { scene, updateLights } = useSceneStore.getState();
      updateLights({ sun: { ...scene.lights.sun, hour: (scene.lights.sun.hour + 0.1) % 24 } });
    }, 250);
    return () => {
      clearInterval(id);
      // Record the run as a single step: rewind silently, then write the end state once with history on.
      const after = useSceneStore.getState().scene;
      if (after !== before) useSceneStore.setState({ scene: before });
      temporal.resume();
      if (after !== before) useSceneStore.getState().setScene(after);
    };
  }, [playing]);
}

export function LightingSection() {
  const { t } = useTranslation();
  const { key, ambient, fill, shadows, extra, preset, sun, hdri = '', hdriIntensity = 1, hdriBackground = false } = useSceneStore((s) => s.scene.lights);
  const cam = useSceneStore((s) => s.scene.camera);
  const { updateLights: rawUpdate } = useSceneStore.getState();
  // Any manual change drops the preset name.
  const updateLights: typeof rawUpdate = (p) => rawUpdate({ ...p, preset: '' });
  const updateKeyLight = (p: Partial<typeof key>) => updateLights({ key: { ...key, ...p } });
  const [playing, setPlaying] = useState(false);
  useDayCycle(playing);
  const setExtra = (id: string, p: Partial<ExtraLight>) => updateLights({ extra: extra.map((l) => (l.id === id ? { ...l, ...p } : l)) });
  const camAz = (Math.atan2(cam.position[0] - cam.target[0], cam.position[2] - cam.target[2]) * 180) / Math.PI;
  const applyPreset = (name: string) => {
    if (!name) return;
    const p = LIGHT_PRESETS[name as keyof typeof LIGHT_PRESETS](camAz);
    rawUpdate({ ...p, shadows: { ...shadows, ...p.shadows }, preset: name });
  };
  const place = useUiStore((s) => s.placeHighlight);
  const setUi = useUiStore((s) => s.set);
  return (
    <details open>
      <summary>{t('section.light')}</summary>
      <Select
        label={t('lightv1.preset')}
        value={preset}
        options={[{ value: '', label: t('lightv1.custom') }, ...PRESET_NAMES.map((n) => ({ value: n as string, label: t('lightv1.presets.' + n) }))]}
        onChange={applyPreset}
      />
      <Check label={t('lightv1.sun')} checked={sun.enabled} onChange={(enabled) => updateLights({ sun: { ...sun, enabled } })} />
      {sun.enabled && (
        <>
          <Slider label={t('lightv1.hour')} value={sun.hour} min={0} max={24} step={0.1} onChange={(hour) => updateLights({ sun: { ...sun, hour } })} />
          <Check label={t('lightv1.play')} checked={playing} onChange={setPlaying} />
        </>
      )}
      <LightPad disabled={sun.enabled} />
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
      <Select
        label={t('lightv2.hdri')}
        value={hdri}
        options={[{ value: '', label: t('lightv2.none') }, ...HDRIS.map((h) => ({ value: h, label: t(`lightv2.hdris.${h}`) }))]}
        onChange={(v) => updateLights({ hdri: v })}
      />
      {hdri && (
        <>
          <Slider label={t('lightv2.hdriIntensity')} value={hdriIntensity} min={0} max={3} step={0.05} onChange={(v) => updateLights({ hdriIntensity: v })} />
          <Check label={t('lightv2.hdriBackground')} checked={hdriBackground} onChange={(v) => updateLights({ hdriBackground: v })} />
        </>
      )}
      <Check label={t('light.shadows')} checked={shadows.enabled} onChange={(enabled) => updateLights({ shadows: { ...shadows, enabled } })} />
      <Slider label={t('light.softness')} value={shadows.softness} min={0} max={1} step={0.05} onChange={(softness) => updateLights({ shadows: { ...shadows, softness } })} />
      <Select
        label={t('light.mapSize')}
        value={shadows.mapSize}
        options={MAP_SIZES.map((v) => ({ value: v, label: String(v) }))}
        onChange={(mapSize) => updateLights({ shadows: { ...shadows, mapSize } })}
      />
      <h4>{t('lightv1.extra')}</h4>
      {extra.map((l) => (
        <div key={l.id} className="extra-light">
          <Select
            label={t('lightv1.type')}
            value={l.type}
            options={(['point', 'spot', 'rim'] as const).map((v) => ({ value: v, label: t('lightv1.types.' + v) }))}
            onChange={(type) => setExtra(l.id, { type })}
          />
          <ColorField label={t('lightv1.color')} value={l.color} onChange={(color) => setExtra(l.id, { color })} />
          <Slider label={t('lightv1.intensity')} value={l.intensity} min={0} max={10} step={0.1} onChange={(intensity) => setExtra(l.id, { intensity })} />
          {l.type === 'rim' ? (
            <p className="hint">{t('lightv1.types.rimHint')}</p>
          ) : (
            (['X', 'Y', 'Z'] as const).map((axis, i) => (
              <Slider
                key={axis}
                label={axis}
                value={l.position[i]}
                min={-20}
                max={20}
                step={0.5}
                onChange={(v) => setExtra(l.id, { position: l.position.map((c, j) => (j === i ? v : c)) as ExtraLight['position'] })}
              />
            ))
          )}
          {l.type === 'spot' && (
            <>
              <Slider label={t('lightv1.angle')} value={l.angle} min={5} max={90} step={1} onChange={(angle) => setExtra(l.id, { angle })} />
              <Slider label={t('lightv1.penumbra')} value={l.penumbra} min={0} max={1} step={0.05} onChange={(penumbra) => setExtra(l.id, { penumbra })} />
            </>
          )}
          <button type="button" onClick={() => updateLights({ extra: extra.filter((x) => x.id !== l.id) })}>{t('lightv1.remove')}</button>
        </div>
      ))}
      <button
        type="button"
        disabled={extra.length >= MAX_EXTRA}
        onClick={() =>
          updateLights({ extra: [...extra, { id: crypto.randomUUID(), type: 'point', color: '#ffffff', intensity: 1, position: [4, 4, 4], angle: 30, penumbra: 0.3 }] })
        }
      >
        {t('lightv1.add')}
      </button>
    </details>
  );
}
