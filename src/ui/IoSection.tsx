import * as THREE from 'three';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import { exportPng, makeThumbnail } from '../io/png';
import { encodeScene, isTooLongForUrl, shareUrl } from '../io/url';
import { deleteScene, listScenes, saveScene, type SavedScene } from '../io/storage';
import { gridDims } from '../drawing-aids/grid';
import { capture, liveScene } from '../scene/capture';
import { createShortLink } from '../io/shortLink';
import { exportSceneJson, importSceneJson } from '../io/json';
import { exportGlb } from '../io/gltf';
import { Check, Select } from './controls';
import { defaultViews, exportSheetPdf, exportSheetPng, renderViews, type Paper, type SheetCount } from '../io/sheet';

function ReferenceSheet() {
  const { t } = useTranslation();
  const [count, setCount] = useState<SheetCount>(4);
  const [paper, setPaper] = useState<Paper>('a4');
  const [landscape, setLandscape] = useState(false);
  const [withGrid, setWithGrid] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = async (kind: 'pdf' | 'png') => {
    const { camera, controls } = capture;
    if (!camera) return;
    setBusy(true);
    try {
      const sc = useSceneStore.getState().scene;
      const target: [number, number, number] = controls ? [controls.target.x, controls.target.y, controls.target.z] : [...sc.camera.target];
      const dist = camera.position.distanceTo(new THREE.Vector3(...target));
      const views = defaultViews(count, target, dist);
      const rendered = await renderViews(views, 800, 4 / 3, withGrid ? gridDims(sc.aids) : null);
      const title = `${t('sheet.title')} - ${t('sheet.caption', { seed: sc.seed, date: new Date().toLocaleDateString() })}`;
      const o = { views: rendered, count, paper, landscape, title, labelOf: (v: string) => t(`sheet.view.${v}`) };
      if (kind === 'pdf') exportSheetPdf(o);
      else await exportSheetPng(o);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Select label={t('sheet.views')} value={count} options={([4, 6, 9] as SheetCount[]).map((v) => ({ value: v, label: String(v) }))} onChange={setCount} />
      <Select label={t('sheet.paper')} value={paper} options={[{ value: 'a4' as Paper, label: 'A4' }, { value: 'letter' as Paper, label: 'Letter' }]} onChange={setPaper} />
      <Check label={t('sheet.landscape')} checked={landscape} onChange={setLandscape} />
      <Check label={t('sheet.grid')} checked={withGrid} onChange={setWithGrid} />
      <button type="button" disabled={busy} onClick={() => void run('pdf')}>{t('sheet.pdf')}</button>
      <button type="button" disabled={busy} onClick={() => void run('png')}>{t('sheet.png')}</button>
    </>
  );
}

function ExportShare() {
  const { t } = useTranslation();
  const [maxSide, setMaxSide] = useState(2048);
  const [withGrid, setWithGrid] = useState(false);
  const [tooLong, setTooLong] = useState(false);
  const [copied, setCopied] = useState(false);
  const [importFailed, setImportFailed] = useState(false);
  const exportIt = () => {
    const { gl, scene, camera } = capture;
    if (!gl || !scene || !camera) return;
    const dims = gridDims(useSceneStore.getState().scene.aids);
    void exportPng({ gl, scene, camera, maxSide, grid: withGrid ? dims : null });
  };
  const copy = async () => {
    const s = liveScene();
    const long = isTooLongForUrl(encodeScene(s));
    let url = shareUrl(s);
    let failed = false;
    if (long) {
      try {
        url = `${location.origin}${location.pathname}?s=${await createShortLink(s)}`;
      } catch {
        failed = true; // quota exhausted / no KV: offer the long URL
      }
    }
    setTooLong(failed);
    history.replaceState(null, '', url);
    await navigator.clipboard.writeText(url);
    setCopied(true);
  };
  return (
    <>
      <Select
        label={t('io.maxSide')}
        value={maxSide}
        options={[1024, 2048, 4096].map((v) => ({ value: v, label: `${v} px` }))}
        onChange={setMaxSide}
      />
      <Check label={t('io.withGrid')} checked={withGrid} onChange={setWithGrid} />
      <button type="button" onClick={exportIt}>{t('io.exportPng')}</button>
      <button type="button" onClick={() => void copy()}>{t('io.copyLink')}</button>
      {copied && <p role="status">{t('io.copied')}</p>}
      {tooLong && <p role="alert" className="warn">{t('io.tooLong')} {t('share.shortFailed')}</p>}
      <button type="button" onClick={() => exportSceneJson(liveScene())}>{t('share.exportJson')}</button>
      <label className="field">
        {t('share.importJson')}
        <input
          type="file"
          accept="application/json,.json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            void importSceneJson(f).then((sc) => {
              if (!sc) return setImportFailed(true);
              setImportFailed(false);
              useSceneStore.getState().setScene(sc);
              useSceneStore.getState().select(null);
            });
          }}
        />
      </label>
      {importFailed && <p role="alert" className="warn">{t('share.importFailed')}</p>}
      <button type="button" onClick={() => capture.scene && void exportGlb(capture.scene)}>{t('share.exportGlb')}</button>
    </>
  );
}

function Saved() {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [list, setList] = useState<SavedScene[]>([]);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    void listScenes().then(setList);
  }, [tick]);
  const save = async () => {
    const { gl, scene, camera } = capture;
    if (!gl || !scene || !camera) return;
    await saveScene(name.trim() || new Date().toLocaleString(), liveScene(), makeThumbnail(gl, scene, camera));
    setName('');
    setTick((n) => n + 1);
  };
  return (
    <>
      <div className="field">
        <label htmlFor="save-name">{t('io.name')}</label>
        <input id="save-name" type="text" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <button type="button" onClick={() => void save()}>{t('io.save')}</button>
      <ul className="saved">
        {list.map((s) => (
          <li key={s.id}>
            <img src={s.thumbnail} alt="" width={64} />
            <span>{s.name}</span>
            <button
              type="button"
              onClick={() => {
                useSceneStore.getState().setScene(s.scene);
                useSceneStore.getState().select(null);
              }}
            >
              {t('io.load')}
            </button>
            <button type="button" onClick={() => void deleteScene(s.id).then(() => setTick((n) => n + 1))}>
              {t('io.delete')}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function IoSection() {
  const { t } = useTranslation();
  return (
    <>
      <details>
        <summary>{t('section.export')}</summary>
        <ExportShare />
      </details>
      <details>
        <summary>{t('sheet.title')}</summary>
        <ReferenceSheet />
      </details>
      <details>
        <summary>{t('section.saved')}</summary>
        <Saved />
      </details>
    </>
  );
}
