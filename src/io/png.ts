import * as THREE from 'three';

export function computeExportSize(width: number, height: number, maxSide: number) {
  const target = Math.min(maxSide, 4096);
  const k = target / Math.max(width, height);
  return { width: Math.round(width * k), height: Math.round(height * k) };
}

// Interior lines only (no border).
export function drawGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cols: number,
  rows: number,
  color = 'rgba(255,0,0,0.8)',
  lineWidth = 2,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (let i = 1; i < cols; i++) {
    ctx.moveTo((width * i) / cols, 0);
    ctx.lineTo((width * i) / cols, height);
  }
  for (let j = 1; j < rows; j++) {
    ctx.moveTo(0, (height * j) / rows);
    ctx.lineTo(width, (height * j) / rows);
  }
  ctx.stroke();
  ctx.restore();
}

// Renders at (w, h) and copies the result into a 2D canvas, then restores the renderer.
// The copy happens synchronously right after render, so preserveDrawingBuffer is not needed.
export function renderToCanvas(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  w: number,
  h: number,
): HTMLCanvasElement {
  const prevSize = gl.getSize(new THREE.Vector2());
  const prevRatio = gl.getPixelRatio();
  const setAspect = (width: number, height: number) => {
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.aspect = width / height;
    } else if (camera instanceof THREE.OrthographicCamera) {
      // Keep the vertical extent, rescale the horizontal one to the new ratio.
      const half = (camera.top - camera.bottom) / 2;
      camera.left = (-half * width) / height;
      camera.right = (half * width) / height;
    }
    (camera as THREE.PerspectiveCamera).updateProjectionMatrix();
  };
  gl.setPixelRatio(1);
  gl.setSize(w, h, false);
  setAspect(w, h);
  gl.render(scene, camera);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(gl.domElement, 0, 0, w, h);
  gl.setPixelRatio(prevRatio);
  gl.setSize(prevSize.x, prevSize.y, false);
  setAspect(prevSize.x, prevSize.y);
  gl.render(scene, camera);
  return canvas;
}

export async function exportPng(opts: {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
  maxSide: number;
  grid?: [number, number] | null;
  filename?: string;
}): Promise<void> {
  const { gl, scene, camera, maxSide, grid, filename = 'sketch.png' } = opts;
  const cur = gl.getSize(new THREE.Vector2());
  const { width, height } = computeExportSize(cur.x, cur.y, maxSide);
  const canvas = renderToCanvas(gl, scene, camera, width, height);
  if (grid) drawGrid(canvas.getContext('2d')!, width, height, grid[0], grid[1]);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
  if (!blob) throw new Error('PNG export failed');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function makeThumbnail(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  side = 256,
): string {
  const cur = gl.getSize(new THREE.Vector2());
  const { width, height } = computeExportSize(cur.x, cur.y, side);
  return renderToCanvas(gl, scene, camera, width, height).toDataURL('image/jpeg', 0.8);
}
