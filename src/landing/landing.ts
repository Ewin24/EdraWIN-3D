/** Small interactions of the landing page. Everything is readable and every link works without this file. */
const motion = document.documentElement.classList.contains('motion');
Object.assign(window, { landingReady: true });
const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;

// The app opens in the language of the page the visitor came from.
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('a[href^="/app/"]')) return;
  try {
    localStorage.setItem('lang', document.documentElement.lang);
  } catch {
    // Storage blocked: the app falls back to the browser's language.
  }
});

// The sheet: touch a square to move it to its next step, or drag the pencil to move all of them.
const cells = [...document.querySelectorAll<HTMLButtonElement>('.sheet button')];
const label = $<HTMLOutputElement>('.scrub output');
const names = label.dataset.steps!.split('|');
const say = (step: number) => `${label.dataset.word} ${step}: ${names[step - 1]}`;
/** Loads numbered pictures ahead of time, so nothing flashes when they are swapped. */
const load = (name: string, count: number) =>
  Array.from({ length: count }, (_, i) => Object.assign(new Image(), { src: `/landing/${name}-${i + 1}.webp` }));
const drawn = load('portrait', names.length);

function show(cell: HTMLButtonElement, step: number) {
  if (cell.dataset.step === String(step)) return;
  if (motion) {
    // The step before fades out on top of the new one.
    const before = document.createElement('div');
    before.style.cssText = `position:absolute;inset:0;z-index:-1;background:${getComputedStyle(cell).background}`;
    cell.prepend(before);
    before.animate([{ opacity: 1 }, { opacity: 0 }], 260).finished.finally(() => before.remove());
  }
  cell.dataset.step = String(step);
  cell.style.backgroundImage = `url(/landing/portrait-${step}.webp)`;
  cell.setAttribute('aria-label', `${label.dataset.square} ${cell.textContent}, ${say(step)}`);
}
// On arrival the portrait is drawn from step 1, and each square stops at its own step.
const sheet = $('.sheet');
const goals = cells.map((cell) => Number(cell.dataset.step));
let drawing = 0;
const finish = () => {
  if (!drawing) return;
  clearInterval(drawing);
  drawing = 0;
  cells.forEach((cell, i) => show(cell, goals[i]));
};
if (motion) {
  for (const cell of cells) show(cell, 1);
  void Promise.allSettled(drawn.map((img) => img.decode())).then(() => {
    sheet.classList.add('ready');
    let step = 1;
    drawing = window.setInterval(() => {
      if (++step > names.length) return finish();
      cells.forEach((cell, i) => step <= goals[i] && show(cell, step));
    }, 300);
  });
}
for (const cell of cells)
  cell.addEventListener('click', () => {
    finish();
    const step = (Number(cell.dataset.step) % names.length) + 1;
    show(cell, step);
    label.textContent = `${cell.textContent}, ${say(step)}`;
  });
const scrub = $<HTMLInputElement>('#scrub');
scrub.addEventListener('input', () => {
  finish();
  for (const cell of cells) show(cell, Number(scrub.value));
  label.textContent = say(Number(scrub.value));
  scrub.setAttribute('aria-valuetext', label.textContent);
});

const mix = $<HTMLInputElement>('#mix');
mix.addEventListener('input', () => ($<HTMLElement>('.mix').style.setProperty('--mix', String(Number(mix.value) / 100))));

/** Moves a slider by itself, once, to show what it does. Touching it takes over. */
function glide(slider: HTMLInputElement, from: number, ms: number) {
  const to = Number(slider.value);
  const start = performance.now();
  let mine = true;
  const stop = () => (mine = false);
  slider.addEventListener('pointerdown', stop, { once: true });
  slider.addEventListener('keydown', stop, { once: true });
  const frame = (now: number) => {
    if (!mine) return;
    const t = Math.min(1, Math.max(0, (now - start) / ms));
    slider.value = String(from + (to - from) * (1 - (1 - t) ** 3));
    slider.dispatchEvent(new Event('input'));
    if (t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// The studio: the lamp hangs on an arc, and its picture blends the two nearest of 17 renders, one every 10 degrees.
const light = $<HTMLInputElement>('#light');
const lamp = $<SVGGElement>('.lamp');
const pen = $<HTMLCanvasElement>('.stage canvas').getContext('2d')!;
const looks: Record<string, HTMLImageElement[]> = {};
let look = 'natural';
let wipe = 1; // how far the chosen look has replaced the other one, 0-1
function paint() {
  const { width: w, height: h } = pen.canvas;
  const cos = (Number(light.value) / 50 - 1) * Math.cos(Math.PI / 18);
  const angle = Math.acos(cos);
  const [x, y] = [380 + 340 * cos, 430 - 385 * Math.sin(angle)];
  lamp.setAttribute('transform', `translate(${x} ${y}) rotate(${(Math.atan2(350 - y, 380 - x) * 180) / Math.PI - 90})`);
  const at = 17 - (angle * 18) / Math.PI; // 0 = 170 degrees, 16 = 10 degrees
  const i = Math.min(15, Math.max(0, Math.floor(at)));
  const draw = (name: string) => {
    for (const [img, alpha] of [[looks[name]?.[i], 1], [looks[name]?.[i + 1], at - i]] as const) {
      if (!img?.complete || !img.naturalWidth) continue;
      pen.globalAlpha = alpha;
      pen.drawImage(img, 0, 0, w, h);
    }
  };
  draw(wipe < 1 ? (look === 'natural' ? 'tones' : 'natural') : look);
  if (wipe === 1) return;
  pen.save();
  pen.beginPath();
  pen.rect(0, 0, w * wipe, h);
  pen.clip();
  draw(look);
  pen.restore();
}
light.addEventListener('input', paint);
for (const radio of document.querySelectorAll<HTMLInputElement>('[name=look]'))
  radio.addEventListener('change', () => {
    look = radio.value;
    const start = performance.now();
    const frame = (now: number) => {
      wipe = motion ? Math.min(1, Math.max(0, (now - start) / 600)) : 1;
      paint();
      if (wipe < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });

/** Runs once when an element comes within reach of the screen. */
function onReach(elements: Iterable<Element>, rootMargin: string, run: (element: Element) => void) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        run(target);
      }
    },
    { rootMargin },
  );
  for (const element of elements) observer.observe(element);
}
const stage = $('.stage');
onReach([stage], '800px', () => {
  for (const name of ['natural', 'tones']) {
    looks[name] = load(`studio-light-${name}`, 17);
    for (const img of looks[name]) img.addEventListener('load', paint);
  }
});
if (motion) {
  for (const list of document.querySelectorAll('.image ol, .palette')) [...list.children].forEach((child, i) => (child as HTMLElement).style.setProperty('--i', String(i)));
  onReach(document.querySelectorAll('h2, .ruled, .zoom > div, .mix, .wall li, .image ol, .palette, .stage'), '0px 0px -18% 0px', (element) => {
    element.classList.add('in');
    if (element === stage) glide(light, 0, 2600);
    if (element.matches('.mix')) glide(mix, 0, 1600);
  });

  // The features advance with the scroll, so the visitor sets the pace.
  const reels = [...document.querySelectorAll<HTMLElement>('.reel')];
  const advance = () => {
    for (const reel of reels) {
      const { top, height } = reel.getBoundingClientRect();
      const travel = innerHeight - height * 0.6; // from just entering to well inside the screen
      const p = Math.min(1, Math.max(0, (innerHeight - height * 0.4 - top) / travel));
      const pictures = [...reel.querySelectorAll('img')];
      const now = Math.min(pictures.length - 1, Math.floor(p * pictures.length));
      pictures.forEach((img, i) => img.classList.toggle('on', reel.matches('.views') ? i <= now : i === now));
      reel.style.setProperty('--p', String((p * pictures.length) % 1));
      const caption = reel.querySelector<HTMLElement>('[data-each]');
      if (caption) caption.textContent = caption.dataset.each!.split('|')[now];
    }
  };
  addEventListener('scroll', advance, { passive: true });
  advance();
}
