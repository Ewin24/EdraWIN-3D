import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import type { SceneObject } from '../state/scene';
import { suggestComposition, toWorldParams, type WorldParams } from '../generators/world/world';
import { generateWorldAsync } from '../workers/world';
import { useUiStore } from './uiStore';
import { Check, Select, Slider } from './controls';

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000_000;

async function applyComposition(seed: number, p: WorldParams) {
  useUiStore.getState().addBusy(1);
  try {
    const c = suggestComposition(await generateWorldAsync(seed, p), p);
    useSceneStore.getState().updateCamera({ position: c.position, target: c.target });
  } finally {
    useUiStore.getState().addBusy(-1);
  }
}

export function WorldSection() {
  const { t } = useTranslation();
  const world = useSceneStore((s) => s.scene.objects.find((o) => o.generator === 'world'));
  const seed = useSceneStore((s) => s.scene.seed);
  const [draft, setDraft] = useState<Partial<WorldParams>>({});
  const p: WorldParams = { ...toWorldParams(world?.params ?? {}), ...draft };
  const [effective, setEffective] = useState<number | null>(null);
  const wp = world?.params;
  useEffect(() => {
    if (!wp || wp.blocky !== true) return;
    let off = false;
    generateWorldAsync(Number(wp.seed ?? 1), toWorldParams(wp)).then((d) => !off && setEffective(d.effectiveBlockSize), () => {});
    return () => {
      off = true;
    };
  }, [wp]);
  const set = <K extends keyof WorldParams>(k: K, v: WorldParams[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const generate = (s: number) => {
    const st = useSceneStore.getState();
    const params = { ...p, seed: s };
    if (world) st.updateObject(world.id, { params });
    else {
      const obj: SceneObject = {
        id: `world-${s}`,
        generator: 'world',
        name: t('world.title'),
        params,
        transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
        material: { color: '#ffffff', roughness: 0.95 },
      };
      st.addObject(obj);
    }
    setDraft({});
  };

  const randomWorld = () => {
    const s = randomSeed(), st = useSceneStore.getState();
    // Generator defaults keep buildings/clouds at 0 so old worlds stay identical (RNF-10);
    // a fresh random world turns them on unless the user already picked a value.
    const rp = { ...p, buildings: p.buildings || 0.5, clouds: p.clouds || 0.4 };
    const obj: SceneObject = {
      id: `world-${s}`,
      generator: 'world',
      name: t('world.title'),
      params: { ...rp, seed: s },
      transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
      material: { color: '#ffffff', roughness: 0.95 },
    };
    const env = st.scene.environment;
    st.setScene({
      ...st.scene,
      seed: s,
      objects: [obj],
      environment: { ...env, ground: false, backgroundMode: 'sky', fog: { ...env.fog, enabled: true, density: 0.006, color: '#cfd8e3' } },
    });
    st.select(null);
    setDraft({});
    void applyComposition(s, rp);
  };

  return (
    <details open>
      <summary>{t('world.title')}</summary>
      <button type="button" onClick={randomWorld}>{t('world.random')}</button>
      <div className="field">
        <label>
          {t('world.seed')}{' '}
          <input type="number" value={seed} min={0} onChange={(e) => useSceneStore.getState().setSeed(Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
        </label>
      </div>
      <Slider label={t('world.size')} value={p.size} min={64} max={512} step={16} onChange={(v) => set('size', v)} />
      <Select label={t('world.resolution')} value={p.resolution} options={[64, 128, 192, 256].map((v) => ({ value: v, label: String(v) }))} onChange={(v) => set('resolution', v as WorldParams['resolution'])} />
      <Slider label={t('world.seaLevel')} value={p.seaLevel} min={0.2} max={0.7} step={0.01} onChange={(v) => set('seaLevel', v)} />
      <Slider label={t('world.heightScale')} value={p.heightScale} min={4} max={80} step={1} onChange={(v) => set('heightScale', v)} />
      <Slider label={t('world.biomeScale')} value={p.biomeScale} min={0.4} max={3} step={0.05} onChange={(v) => set('biomeScale', v)} />
      <Slider label={t('world.vegetation')} value={p.vegetation} min={0} max={1} step={0.05} onChange={(v) => set('vegetation', v)} />
      <Slider label={t('world.buildings')} value={p.buildings} min={0} max={1} step={0.05} onChange={(v) => set('buildings', v)} />
      <Slider label={t('world.clouds')} value={p.clouds} min={0} max={1} step={0.05} onChange={(v) => set('clouds', v)} />
      {p.clouds > 0 && <Slider label={t('world.cloudHeight')} value={p.cloudHeight} min={20} max={150} step={5} onChange={(v) => set('cloudHeight', v)} />}
      <Check label={t('world.blocky')} checked={p.blocky} onChange={(v) => set('blocky', v)} />
      {p.blocky && <Slider label={t('world.blockSize')} value={p.blockSize} min={0.5} max={8} step={0.5} onChange={(v) => set('blockSize', v)} />}
      {p.blocky && world?.params.blocky === true && effective !== null && effective !== p.blockSize && <p className="hint">{t('world.effectiveBlockSize', { size: effective })}</p>}
      <button type="button" onClick={() => generate(seed)}>{t('world.generate')}</button>
      {world && (
        <button type="button" onClick={() => void applyComposition(Number(world.params.seed ?? seed), toWorldParams(world.params))}>
          {t('world.guided')}
        </button>
      )}
    </details>
  );
}
