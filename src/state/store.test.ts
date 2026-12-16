import { describe, it, expect, beforeEach } from 'vitest';
import { useSceneStore, undo, redo } from './store';
import { defaultScene } from './scene';

const first = () => useSceneStore.getState().scene.objects[0];
const setX = (x: number) =>
  useSceneStore.getState().updateObject(first().id, {
    transform: { ...first().transform, position: [x, 0, 0] },
  });

beforeEach(() => {
  useSceneStore.setState({ scene: defaultScene(), selectedId: null });
  useSceneStore.temporal.getState().clear();
});

describe('history', () => {
  it('undoes and redoes updateObject', () => {
    setX(5);
    expect(first().transform.position[0]).toBe(5);
    undo();
    expect(first().transform.position[0]).toBe(0);
    redo();
    expect(first().transform.position[0]).toBe(5);
  });

  it('keeps at least 50 steps', () => {
    for (let i = 1; i <= 60; i++) setX(i);
    for (let i = 0; i < 50; i++) undo();
    expect(first().transform.position[0]).toBe(10);
  });

  it('select() creates no history entry', () => {
    useSceneStore.getState().select('sphere-1');
    expect(useSceneStore.temporal.getState().pastStates.length).toBe(0);
  });
});
