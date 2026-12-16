import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import type { PrimitiveKind, SceneObject } from '../state/scene';
import { PRIMITIVE_KINDS } from '../generators/primitives';
import { ORGANIC_PRESETS, ORGANIC_SPECS, type OrganicPreset } from '../generators/shapes/organic';
import { PROFILE_MAX, PROFILE_MIN, formatProfile, parseProfile, randomVaseProfile } from '../generators/shapes/lathe';
import { PRESETS } from '../generators/shapes/presets';
import { Check, Select, Slider } from './controls';

const crypto32 = () => crypto.getRandomValues(new Uint32Array(1))[0];
const NOKIND = PRIMITIVE_KINDS.filter((k) => k !== 'plane');

const make = (generator: SceneObject['generator'], params: SceneObject['params'], name: string, color = '#c8c8c8'): SceneObject => ({
  id: crypto.randomUUID(), generator, params, name,
  transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
  material: { color, roughness: 0.6 },
});

function add(o: SceneObject) {
  const { addObject, select } = useSceneStore.getState();
  addObject(o);
  select(o.id);
}

/** Draggable radii of a lathe profile; commits one store write on pointer up. */
function ProfileEditor({ o }: { o: SceneObject }) {
  const { t } = useTranslation();
  const stored = parseProfile(o.params.profile);
  const [draft, setDraft] = useState<number[] | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const prof = draft ?? stored;
  const W = 100, H = 120, X0 = 10, SPAN = 80;
  const y = (i: number) => H - 10 - (i / Math.max(1, prof.length - 1)) * (H - 20);
  const x = (r: number) => X0 + (r / PROFILE_MAX) * SPAN;
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    if (drag === null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const r = ((((e.clientX - rect.left) / rect.width) * W - X0) / SPAN) * PROFILE_MAX;
    setDraft(prof.map((v, i) => (i === drag ? Math.min(PROFILE_MAX, Math.max(PROFILE_MIN, r)) : v)));
  };
  const up = () => {
    if (draft) useSceneStore.getState().updateObject(o.id, { params: { ...o.params, profile: formatProfile(draft) } });
    setDraft(null);
    setDrag(null);
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={t('shapes.profile')} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ touchAction: 'none', background: '#fff', border: '1px solid #999' }}>
      <line x1={X0} x2={X0} y1={5} y2={H - 5} stroke="#bbb" />
      <polyline fill="none" stroke="#444" points={prof.map((r, i) => `${x(r)},${y(i)}`).join(' ')} />
      {prof.map((r, i) => (
        <circle key={i} cx={x(r)} cy={y(i)} r={4} fill="#ff2d55" style={{ cursor: 'ew-resize' }}
          onPointerDown={(e) => { e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId); setDrag(i); }} />
      ))}
    </svg>
  );
}

function setParam(o: SceneObject, key: string, v: number | string | boolean) {
  useSceneStore.getState().updateObject(o.id, { params: { ...o.params, [key]: v } });
}

export function ShapesSection() {
  const { t } = useTranslation();
  const selected = useSceneStore((s) => s.scene.objects.find((o) => o.id === s.selectedId));
  const seed = useSceneStore((s) => s.scene.seed);
  const sel = selected?.generator;
  const load = (name: keyof typeof PRESETS) => {
    const { scene, setScene, select } = useSceneStore.getState();
    setScene({ ...scene, objects: PRESETS[name](scene.seed) });
    select(null);
  };
  const kinds = NOKIND.map((k) => ({ value: k, label: t(`kind.${k}`) }));
  return (
    <details>
      <summary>{t('shapes.title')}</summary>
      <h4>{t('shapes.organic')}</h4>
      <button type="button" onClick={() => add(make('organic', { preset: 'rock', intensity: 0.3, detail: 3, scale: 1, seed: crypto32() }, t('shapes.organic'), '#8f8a80'))}>{t('shapes.addOrganic')}</button>
      <button type="button" onClick={() => add(make('organic', { preset: ORGANIC_PRESETS[crypto32() % ORGANIC_PRESETS.length], intensity: 0.2 + (crypto32() % 80) / 100, detail: 3, scale: 1, seed: crypto32() }, t('shapes.organic'), '#a89f91'))}>{t('shapes.randomOrganic')}</button>
      {selected && sel === 'organic' && (
        <>
          <Select label={t('shapes.preset')} value={selected.params.preset as OrganicPreset} options={ORGANIC_PRESETS.map((p) => ({ value: p, label: t(`shapes.organicPreset.${p}`) }))} onChange={(v) => setParam(selected, 'preset', v)} />
          {ORGANIC_SPECS.map((s) => (
            <Slider key={s.key} label={t(`shapes.${s.key}`)} value={Number(selected.params[s.key])} min={s.min} max={s.max} step={s.step} onChange={(v) => setParam(selected, s.key, v)} />
          ))}
        </>
      )}
      <h4>{t('shapes.lathe')}</h4>
      <button type="button" onClick={() => { const s = crypto32(); add(make('lathe', { profile: formatProfile(randomVaseProfile(s)), height: 2, segments: 32, seed: s }, t('shapes.lathe'), '#b08968')); }}>{t('shapes.randomVase')}</button>
      {selected && sel === 'lathe' && (
        <>
          <Slider label={t('shapes.height')} value={Number(selected.params.height)} min={0.5} max={5} step={0.1} onChange={(v) => setParam(selected, 'height', v)} />
          <ProfileEditor key={selected.id + String(selected.params.profile)} o={selected} />
        </>
      )}
      <h4>{t('shapes.presets')}</h4>
      {(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map((k) => (
        <button key={k} type="button" title={`seed ${seed}`} onClick={() => load(k)}>{t(`shapes.preset_${k}`)}</button>
      ))}
      <h4>{t('shapes.csg')}</h4>
      <button type="button" onClick={() => add(make('csg', { a: 'sphere', b: 'cube', offset: 0.8, cut: false, cutAxis: 'y', cutOffset: 1, showIntersection: true }, t('shapes.csg'), '#9db4c0'))}>{t('shapes.addCsg')}</button>
      {selected && sel === 'csg' && (
        <>
          <Select label="A" value={selected.params.a as PrimitiveKind} options={kinds} onChange={(v) => setParam(selected, 'a', v)} />
          <Select label="B" value={selected.params.b as PrimitiveKind} options={kinds} onChange={(v) => setParam(selected, 'b', v)} />
          <Slider label={t('shapes.offset')} value={Number(selected.params.offset)} min={-3} max={3} step={0.05} onChange={(v) => setParam(selected, 'offset', v)} />
          <Check label={t('shapes.showIntersection')} checked={Boolean(selected.params.showIntersection)} onChange={(v) => setParam(selected, 'showIntersection', v)} />
          <Check label={t('shapes.cut')} checked={Boolean(selected.params.cut)} onChange={(v) => setParam(selected, 'cut', v)} />
          <Select label={t('shapes.cutAxis')} value={selected.params.cutAxis as 'x' | 'y' | 'z'} options={(['x', 'y', 'z'] as const).map((a) => ({ value: a, label: a }))} onChange={(v) => setParam(selected, 'cutAxis', v)} />
          <Slider label={t('shapes.cutOffset')} value={Number(selected.params.cutOffset)} min={-3} max={5} step={0.05} onChange={(v) => setParam(selected, 'cutOffset', v)} />
        </>
      )}
    </details>
  );
}
