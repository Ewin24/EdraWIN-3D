import { lazy, Suspense, useEffect } from 'react';
import { useSceneStore } from './state/store';
import { loadSceneFromLocation } from './io/shortLink';
import { useUndoShortcuts } from './app/useUndoShortcuts';
import { Viewport } from './scene/Viewport';
import { GridOverlay } from './drawing-aids/GridOverlay';
import { Panel } from './ui/Panel';
import { AidsOverlay } from './drawing-aids/AidsOverlay';
import { PracticeOverlay } from './practice/PracticeOverlay';
import { useGuideStore } from './guide/guideStore';

const StartDialog = lazy(() => import('./guide/StartDialog').then((m) => ({ default: m.StartDialog })));
const GuideOverlay = lazy(() => import('./guide/GuideOverlay').then((m) => ({ default: m.GuideOverlay })));

export default function App() {
  useUndoShortcuts();
  const startOpen = useGuideStore((s) => s.startOpen);
  const guiding = useGuideStore((s) => s.active !== null);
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
      </div>
      <Panel />
      <Suspense fallback={null}>
        {guiding && <GuideOverlay />}
        {startOpen && <StartDialog />}
      </Suspense>
    </>
  );
}
