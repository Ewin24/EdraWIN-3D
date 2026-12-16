import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import type { SceneObject } from '../state/scene';

const label = (o: SceneObject) => `${String(o.params.kind ?? o.generator)} ${o.id.slice(0, 4)}`;

export function OutlinerSection() {
  const { t } = useTranslation();
  const objects = useSceneStore((s) => s.scene.objects);
  const selectedId = useSceneStore((s) => s.selectedId);
  const { select, updateObject, addObject, removeObject } = useSceneStore.getState();
  const duplicate = (o: SceneObject) => {
    const [x, y, z] = o.transform.position;
    const copy: SceneObject = structuredClone({ ...o, id: crypto.randomUUID(), transform: { ...o.transform, position: [x + 1.5, y, z] } });
    addObject(copy);
    select(copy.id);
  };
  return (
    <details>
      <summary>{t('outliner.title')}</summary>
      {objects.length === 0 && <p>{t('outliner.empty')}</p>}
      <ul className="outliner">
        {objects.map((o) => (
          <li key={o.id} aria-current={o.id === selectedId} style={{ opacity: o.hidden ? 0.5 : 1 }}>
            <input
              key={o.name}
              aria-label={t('outliner.rename')}
              defaultValue={o.name ?? ''}
              placeholder={label(o)}
              onFocus={() => !o.locked && select(o.id)}
              onBlur={(e) => e.target.value !== (o.name ?? '') && updateObject(o.id, { name: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
            <button type="button" onClick={() => updateObject(o.id, { hidden: !o.hidden })}>{t(o.hidden ? 'outliner.show' : 'outliner.hide')}</button>
            <button type="button" onClick={() => updateObject(o.id, { locked: !o.locked })}>{t(o.locked ? 'outliner.unlock' : 'outliner.lock')}</button>
            <button type="button" onClick={() => duplicate(o)}>{t('outliner.duplicate')}</button>
            <button type="button" onClick={() => removeObject(o.id)}>{t('outliner.delete')}</button>
          </li>
        ))}
      </ul>
    </details>
  );
}
