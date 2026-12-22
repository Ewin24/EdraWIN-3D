import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import type { SceneObject } from '../state/scene';
import { EXPRESSIONS, HEAD_PARAM_SPECS, defaultHeadParams, headParamsFrom, randomHeadParams } from '../generators/heads/head';
import { Check, Select, Slider } from './controls';

const newHead = (params: Record<string, number | boolean>): SceneObject => ({
  id: crypto.randomUUID(),
  generator: 'head',
  params,
  transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
  material: { color: '#d9b8a0', roughness: 0.7 },
});

export function HeadSection() {
  const { t } = useTranslation();
  const { addObject, updateObject, select } = useSceneStore.getState();
  const head = useSceneStore((s) => s.scene.objects.find((o) => o.id === s.selectedId && o.generator === 'head'));
  const p = head && headParamsFrom(head.params);
  const patch = (v: Record<string, number | boolean>) => head && updateObject(head.id, { params: { ...head.params, ...v } });
  const random = () => {
    const r = randomHeadParams(crypto.getRandomValues(new Uint32Array(1))[0]);
    if (p && head) return patch({ ...r, detail: p.detail, faceted: p.faceted, guides: p.guides, neck: p.neck, torso: p.torso });
    const o = newHead({ ...r });
    addObject(o);
    select(o.id);
  };
  return (
    <div>
      <button
        onClick={() => {
          const o = newHead({ ...defaultHeadParams() });
          addObject(o);
          select(o.id);
        }}
      >
        {t('head.add')}
      </button>{' '}
      <button onClick={random}>{t('head.random')}</button>
      {p && (
        <>
          <Check label={t('head.faceted')} checked={p.faceted} onChange={(faceted) => patch({ faceted })} />
          <Check label={t('head.guides')} checked={p.guides} onChange={(guides) => patch({ guides })} />
          <Check label={t('head.neck')} checked={p.neck} onChange={(neck) => patch({ neck })} />
          <Check label={t('head.torso')} checked={p.torso} onChange={(torso) => patch({ torso })} />
          <Select label={t('head.hair')} value={String(p.hair)} options={['0', '1', '2', '3'].map((v) => ({ value: v, label: t(`head.hairStyle.${v}`) }))} onChange={(v) => patch({ hair: +v })} />
          {(Object.keys(HEAD_PARAM_SPECS) as (keyof typeof HEAD_PARAM_SPECS)[])
            .filter((k) => k !== 'hair' && !(EXPRESSIONS as readonly string[]).includes(k))
            .map((k) => (
              <Slider key={k} label={t(`head.${k}`)} value={p[k]} {...HEAD_PARAM_SPECS[k]} onChange={(v) => patch({ [k]: v })} />
            ))}
          <strong>{t('head.expressions')}</strong>
          <div>
            {[{ id: 'neutral' }, ...EXPRESSIONS.map((id) => ({ id, [id]: 1 }))].map(({ id, ...w }) => (
              <button key={id} onClick={() => patch({ smile: 0, anger: 0, surprise: 0, ...w })}>
                {t(`head.${id}`)}
              </button>
            ))}
          </div>
          {EXPRESSIONS.map((k) => (
            <Slider key={k} label={t(`head.${k}`)} value={p[k]} {...HEAD_PARAM_SPECS[k]} onChange={(v) => patch({ [k]: v })} />
          ))}
        </>
      )}
    </div>
  );
}
