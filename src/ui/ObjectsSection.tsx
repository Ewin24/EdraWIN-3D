import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import type { PrimitiveKind, SceneObject } from '../state/scene';
import {
  PRIMITIVE_KINDS, PRIMITIVE_PARAM_SPECS, defaultPrimitiveParams,
} from '../generators/primitives';
import { generateComposition } from '../generators/compositions/random';
import { TERRAIN_PRESETS, type TerrainPreset } from '../generators/landscapes/terrain';
import { useUiStore } from './uiStore';
import { ColorField, Select, Slider } from './controls';

const PRESETS = Object.keys(TERRAIN_PRESETS) as TerrainPreset[];
const MAX_SEED = 0xffffffff;

/** Replace the scene objects with the composition of `seed` (one undo step). */
function applySeed(seed: number) {
  const { scene, setScene, select } = useSceneStore.getState();
  setScene({ ...scene, seed, objects: generateComposition(seed) });
  select(null);
}

function SeedField() {
  const { t } = useTranslation();
  const seed = useSceneStore((s) => s.scene.seed);
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const n = Math.floor(Number(draft));
    if (draft !== null && Number.isFinite(n) && n >= 0 && n <= MAX_SEED && n !== seed) applySeed(n);
    setDraft(null);
  };
  return (
    <>
      <div className="field">
        <label htmlFor="seed">{t('seed')}</label>
        <input
          id="seed"
          type="number"
          min={0}
          max={MAX_SEED}
          step={1}
          value={draft ?? seed}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
        />
      </div>
      <button
        type="button"
        onClick={() => applySeed(crypto.getRandomValues(new Uint32Array(1))[0])}
      >
        {t('random')}
      </button>
    </>
  );
}

function SelectedObject({ o }: { o: SceneObject }) {
  const { t } = useTranslation();
  const update = useSceneStore((s) => s.updateObject);
  const primitive = o.generator !== 'landscape';
  const kind = o.params.kind as PrimitiveKind;
  return (
    <>
      {primitive && PRIMITIVE_KINDS.includes(kind) && (
        <>
          <Select
            label={t('object.kind')}
            value={kind}
            options={PRIMITIVE_KINDS.map((k) => ({ value: k, label: t(`kind.${k}`) }))}
            onChange={(k) => update(o.id, { params: defaultPrimitiveParams(k) })}
          />
          {PRIMITIVE_PARAM_SPECS[kind].map((s) => (
            <Slider
              key={s.key}
              label={t(`param.${s.key}`)}
              value={Number(o.params[s.key])}
              min={s.min}
              max={s.max}
              step={s.step}
              onChange={(v) => update(o.id, { params: { ...o.params, [s.key]: v } })}
            />
          ))}
        </>
      )}
      <ColorField
        label={t('object.color')}
        value={o.material.color}
        onChange={(color) => update(o.id, { material: { ...o.material, color } })}
      />
      <Slider
        label={t('object.roughness')}
        value={o.material.roughness}
        min={0}
        max={1}
        step={0.05}
        onChange={(roughness) => update(o.id, { material: { ...o.material, roughness } })}
      />
    </>
  );
}

function Landscape() {
  const { t } = useTranslation();
  const busy = useUiStore((s) => s.busy > 0);
  const [preset, setPreset] = useState<TerrainPreset>('hills');
  const [p, setP] = useState(TERRAIN_PRESETS.hills);
  const [resolution, setResolution] = useState(128);
  const generate = () => {
    const { scene, setScene, select } = useSceneStore.getState();
    const o: SceneObject = {
      id: crypto.randomUUID(),
      generator: 'landscape',
      params: { preset, size: 20, resolution, ...p, seed: scene.seed },
      transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
      material: { color: '#9aa58a', roughness: 0.9 },
    };
    setScene({ ...scene, objects: [o] });
    select(null);
  };
  const slider = (key: keyof typeof p, min: number, max: number, step: number) => (
    <Slider
      label={t(`landscape.${key}`)}
      value={p[key]}
      min={min}
      max={max}
      step={step}
      onChange={(v) => setP({ ...p, [key]: v })}
    />
  );
  return (
    <>
      <Select
        label={t('landscape.preset')}
        value={preset}
        options={PRESETS.map((k) => ({ value: k, label: t(`preset.${k}`) }))}
        onChange={(k) => {
          setPreset(k);
          setP(TERRAIN_PRESETS[k]);
        }}
      />
      {slider('height', 0.5, 12, 0.1)}
      {slider('scale', 0.5, 6, 0.1)}
      {slider('octaves', 1, 8, 1)}
      {slider('erosion', 0, 1, 0.05)}
      <Select
        label={t('landscape.resolution')}
        value={resolution}
        options={[128, 256].map((v) => ({ value: v, label: `${v}×${v}` }))}
        onChange={setResolution}
      />
      <button type="button" onClick={generate} disabled={busy}>{t('landscape.generate')}</button>
      {busy && <p role="status">{t('landscape.busy')}</p>}
    </>
  );
}

export function ObjectsSection() {
  const { t } = useTranslation();
  const selected = useSceneStore((s) => s.scene.objects.find((o) => o.id === s.selectedId));
  const [kind, setKind] = useState<PrimitiveKind>('sphere');
  const mode = useUiStore((s) => s.transformMode);
  const setUi = useUiStore((s) => s.set);
  const add = () => {
    const { addObject, select } = useSceneStore.getState();
    const id = crypto.randomUUID();
    addObject({
      id,
      generator: 'primitive',
      params: defaultPrimitiveParams(kind),
      transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
      material: { color: '#c8c8c8', roughness: 0.6 },
    });
    select(id);
  };
  return (
    <>
      <details open>
        <summary>{t('section.generate')}</summary>
        <SeedField />
        <Select
          label={t('object.kind')}
          value={kind}
          options={PRIMITIVE_KINDS.map((k) => ({ value: k, label: t(`kind.${k}`) }))}
          onChange={setKind}
        />
        <button type="button" onClick={add}>{t('object.add')}</button>
      </details>
      <details>
        <summary>{t('section.landscape')}</summary>
        <Landscape />
      </details>
      <details open>
        <summary>{t('section.selected')}</summary>
        <div className="row" role="group" aria-label={t('gizmo.label')}>
          {(['translate', 'rotate', 'scale'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setUi({ transformMode: m })}>
              {t(`gizmo.${m}`)}
            </button>
          ))}
        </div>
        {selected ? (
          <>
            <SelectedObject key={selected.id} o={selected} />
            <button type="button" onClick={() => useSceneStore.getState().removeObject(selected.id)}>
              {t('object.delete')}
            </button>
          </>
        ) : (
          <p>{t('object.none')}</p>
        )}
      </details>
    </>
  );
}
