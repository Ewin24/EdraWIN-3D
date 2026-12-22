import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import type { SceneObject } from '../state/scene';
import {
  ARCHETYPES,
  CREATURE_PARAM_SPECS,
  POSES,
  creatureParamsFrom,
  defaultCreatureParams,
  randomCreatureParams,
} from '../generators/creatures/creature';
import { Check, Select, Slider } from './controls';

const newCreature = (params: Record<string, number | string | boolean>): SceneObject => ({
  id: crypto.randomUUID(),
  generator: 'creature',
  params,
  transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
  material: { color: '#a8b08c', roughness: 0.8 },
});

export function CreatureSection() {
  const { t } = useTranslation();
  const { addObject, updateObject, select } = useSceneStore.getState();
  const sel = useSceneStore((s) => s.scene.objects.find((o) => o.id === s.selectedId && o.generator === 'creature'));
  const p = sel && creatureParamsFrom(sel.params);
  const kind = p?.archetype;
  const poses: readonly string[] | null = kind === 'figure' || kind === 'hand' ? POSES[kind] : null;
  // Only the sliders that change this kind of body.
  const applies = (k: keyof typeof CREATURE_PARAM_SPECS) =>
    kind === 'hand' ? false : kind === 'figure' ? k === 'bulk' : k !== 'legs' || kind === 'quadruped' || kind === 'insect' || kind === 'random';
  const patch = (v: Record<string, number | string | boolean>) => sel && updateObject(sel.id, { params: { ...sel.params, ...v } });
  const random = () => {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const r = randomCreatureParams(seed);
    // Pick the archetype from the seed too, so "random" always yields a concrete, editable one.
    const archetype = ARCHETYPES[seed % ARCHETYPES.length];
    if (sel) return patch({ ...r, archetype, showSkeleton: p!.showSkeleton });
    const o = newCreature({ ...r, archetype });
    addObject(o);
    select(o.id);
  };
  return (
    <div>
      <button
        onClick={() => {
          const o = newCreature({ ...defaultCreatureParams() });
          addObject(o);
          select(o.id);
        }}
      >
        {t('creature.add')}
      </button>{' '}
      <button onClick={random}>{t('creature.random')}</button>
      {p && (
        <>
          <Select
            label={t('creature.archetype')}
            value={p.archetype}
            options={[...ARCHETYPES, 'figure' as const, 'hand' as const, 'random' as const].map((a) => ({ value: a, label: t(`creature.archetypes.${a}`) }))}
            onChange={(archetype) => patch({ archetype })}
          />
          {poses && (
            <Select label={t('creature.pose')} value={poses.includes(p.pose) ? p.pose : poses[0]} options={poses.map((v) => ({ value: v, label: t(`creature.poses.${v}`) }))} onChange={(pose) => patch({ pose })} />
          )}
          {(Object.keys(CREATURE_PARAM_SPECS) as (keyof typeof CREATURE_PARAM_SPECS)[]).filter(applies).map((k) => (
            <Slider key={k} label={t(`creature.${k}`)} value={p[k]} {...CREATURE_PARAM_SPECS[k]} onChange={(v) => patch({ [k]: v })} />
          ))}
          <Check label={t('creature.skeleton')} checked={p.showSkeleton} onChange={(showSkeleton) => patch({ showSkeleton })} />
          <Check label={t('creature.volumes')} checked={p.volumes} onChange={(volumes) => patch({ volumes })} />
        </>
      )}
    </div>
  );
}
