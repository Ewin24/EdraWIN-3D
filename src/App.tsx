import { useEffect } from 'react';
import { useSceneStore } from './state/store';
import { sceneFromLocation } from './io/url';
import { useUndoShortcuts } from './app/useUndoShortcuts';
import { Viewport } from './scene/Viewport';
import { GridOverlay } from './drawing-aids/GridOverlay';
import { Panel } from './ui/Panel';
import { AidsOverlay } from './drawing-aids/AidsOverlay';
import { PracticeOverlay } from './practice/PracticeOverlay';

export default function App() {
  useUndoShortcuts();
  useEffect(() => {
    // Shared link: load it and make it the undo baseline.
    const shared = sceneFromLocation(location);
    if (shared) {
      useSceneStore.getState().setScene(shared);
      useSceneStore.temporal.getState().clear();
    }
  }, []);
  return (
    <>
      <div className="viewport">
        <Viewport />
        <GridOverlay />
        <AidsOverlay />
        <PracticeOverlay />
      </div>
      <Panel />
    </>
  );
}
