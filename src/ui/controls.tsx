import { useId } from 'react';
import { useSceneStore } from '../state/store';

/** Labelled range input. A drag writes live but collapses into ONE undo step on release. */
export function Slider(p: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  const id = useId();
  const begin = () => {
    const t = useSceneStore.temporal;
    const start = t.getState().pastStates.length;
    window.addEventListener(
      'pointerup',
      () => {
        // pastStates[start] is the state before the first live change of this drag.
        const { pastStates } = t.getState();
        if (pastStates.length > start + 1) t.setState({ pastStates: pastStates.slice(0, start + 1) });
      },
      { once: true },
    );
  };
  return (
    <div className="field">
      <label htmlFor={id}>
        {p.label}: <output>{Number(p.value.toFixed(2))}</output>
      </label>
      <input
        id={id}
        type="range"
        min={p.min}
        max={p.max}
        step={p.step}
        value={p.value}
        onPointerDown={begin}
        onChange={(e) => p.onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function Select<T extends string | number>(p: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{p.label}</label>
      <select
        id={id}
        value={p.value}
        onChange={(e) => {
          const o = p.options.find((x) => String(x.value) === e.target.value);
          if (o) p.onChange(o.value);
        }}
      >
        {p.options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

export function Check(p: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={p.checked} onChange={(e) => p.onChange(e.target.checked)} /> {p.label}
    </label>
  );
}

export function ColorField(p: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{p.label}</label>
      <input id={id} type="color" value={p.value} onChange={(e) => p.onChange(e.target.value)} />
    </div>
  );
}
