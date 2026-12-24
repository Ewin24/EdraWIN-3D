import { lazy, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSceneStore } from './state/store';
import { loadSceneFromLocation } from './io/shortLink';
import { useUndoShortcuts } from './app/useUndoShortcuts';
import { Viewport } from './scene/Viewport';
import { GridOverlay } from './drawing-aids/GridOverlay';
import { Panel } from './ui/Panel';
import { AidsOverlay } from './drawing-aids/AidsOverlay';
import { PracticeOverlay } from './practice/PracticeOverlay';
import { Stage } from './guide/Stage';
import { useGuideStore } from './guide/guideStore';
import { usePhotoStore } from './photo/photoStore';

const StartDialog = lazy(() => import('./guide/StartDialog').then((m) => ({ default: m.StartDialog })));
const GuideOverlay = lazy(() => import('./guide/GuideOverlay').then((m) => ({ default: m.GuideOverlay })));

const PhotoGuide = lazy(() => import('./photo/PhotoGuide').then((m) => ({ default: m.PhotoGuide })));

export default function App() {
  useUndoShortcuts();
  const { t } = useTranslation();
  const startOpen = useGuideStore((s) => s.startOpen);
  const aspect = useGuideStore((s) => s.active?.aspect);
  const modelGuide = aspect !== undefined;
  const photoGuide = usePhotoStore((s) => s.active !== null);
  const guiding = modelGuide || photoGuide;
  useEffect(() => {
    // Link from the landing page: /app/?draw=<gallery id> starts that guide.
    const draw = new URLSearchParams(location.search).get('draw');
    if (!draw) return;
    history.replaceState(null, '', location.pathname); // reloading must not start it again
    if (draw === 'none') return; // straight to the studio
    useGuideStore.setState({ loading: true });
    void import('./guide/gallery').then(({ GALLERY }) => {
      const { start, openStart } = useGuideStore.getState();
      const entry = GALLERY.find((g) => g.id === draw);
      if (!entry) {
        useGuideStore.setState({ loading: false });
        return openStart();
      }
      return start(entry.spec, entry.id).then(() => useGuideStore.getState().failed && useGuideStore.setState({ startOpen: true }));
    });
  }, []);
  useEffect(() => {
    // Shared link: load it and make it the undo baseline.
    void loadSceneFromLocation(location).then((shared) => {
      if (!shared) return;
      useSceneStore.getState().setScene(shared);
      useSceneStore.temporal.getState().clear();
    });
  }, []);
  return (
    <>
      <div className={guiding ? 'viewport guided' : 'viewport'}>
        <Viewport />
        <GridOverlay />
        <AidsOverlay />
        <PracticeOverlay />
        {modelGuide && !photoGuide && <Stage aspect={aspect} />}
      </div>
      {!photoGuide && <Panel />}
      {!guiding && (
        <button type="button" className="primary guide-open" onClick={useGuideStore.getState().openStart}>{t('start.open')}</button>
      )}
      <Suspense fallback={null}>
        {photoGuide ? <PhotoGuide /> : modelGuide && <GuideOverlay />}
        {startOpen && <StartDialog />}
      </Suspense>
    </>
  );
}
