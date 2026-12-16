import { Suspense, type ReactNode } from 'react';

/** Suspense wrappers for on-demand chunks: nothing in the scene, a small "…" in the panel. */
export const SceneLazy = ({ children }: { children: ReactNode }) => <Suspense fallback={null}>{children}</Suspense>;
export const PanelLazy = ({ children }: { children: ReactNode }) => <Suspense fallback={<p>…</p>}>{children}</Suspense>;
