import { useTranslation } from 'react-i18next';
import { useStore } from 'zustand';
import { undo, redo, useSceneStore } from '../state/store';
import { useUiStore } from './uiStore';
import { ObjectsSection } from './ObjectsSection';
import { LightingSection } from './LightingSection';
import { ViewSection } from './ViewSection';
import { IoSection } from './IoSection';
import { RenderSection } from './RenderSection';
import { EnvironmentSection } from './EnvironmentSection';
import { WorldSection } from './WorldSection';
import { HeadSection } from './HeadSection';
import { CreatureSection } from './CreatureSection';
import { ShapesSection } from './ShapesSection';
import { OutlinerSection } from './OutlinerSection';
import { PracticeSection } from '../practice/PracticeSection';

export function Panel() {
  const { t, i18n } = useTranslation();
  const open = useUiStore((s) => s.panelOpen);
  const setUi = useUiStore((s) => s.set);
  const canUndo = useStore(useSceneStore.temporal, (s) => s.pastStates.length > 0);
  const canRedo = useStore(useSceneStore.temporal, (s) => s.futureStates.length > 0);
  return (
    <>
      <button
        type="button"
        className="panel-toggle"
        aria-expanded={open}
        aria-controls="panel"
        onClick={() => setUi({ panelOpen: !open })}
      >
        {open ? t('panel.hide') : t('panel.show')}
      </button>
      <aside id="panel" className={open ? 'panel' : 'panel closed'} aria-label={t('panel.label')}>
        <h1>{t('app.title')}</h1>
        <div className="row">
          <button type="button" onClick={undo} disabled={!canUndo}>{t('undo')}</button>
          <button type="button" onClick={redo} disabled={!canRedo}>{t('redo')}</button>
          <label>
            {t('language')}{' '}
            <select value={i18n.language} onChange={(e) => void i18n.changeLanguage(e.target.value)}>
              <option value="es">Español</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
        <ObjectsSection />
        <OutlinerSection />
        <ShapesSection />
        <WorldSection />
        <HeadSection />
        <CreatureSection />
        <LightingSection />
        <ViewSection />
        <RenderSection />
        <EnvironmentSection />
        <PracticeSection />
        <IoSection />
      </aside>
    </>
  );
}
