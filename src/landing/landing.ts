/** Small interactions of the landing page. Everything is readable and every link works without this file. */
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
names.forEach((_, i) => (new Image().src = `/landing/portrait-${i + 1}.webp`)); // no flash while dragging

function show(cell: HTMLButtonElement, step: number) {
  cell.dataset.step = String(step);
  cell.style.backgroundImage = `url(/landing/portrait-${step}.webp)`;
  cell.setAttribute('aria-label', `${label.dataset.square} ${cell.textContent}, ${say(step)}`);
}
for (const cell of cells)
  cell.addEventListener('click', () => {
    const step = (Number(cell.dataset.step) % names.length) + 1;
    show(cell, step);
    label.textContent = `${cell.textContent}, ${say(step)}`;
  });
const scrub = $<HTMLInputElement>('#scrub');
scrub.addEventListener('input', () => {
  for (const cell of cells) show(cell, Number(scrub.value));
  label.textContent = say(Number(scrub.value));
  scrub.setAttribute('aria-valuetext', label.textContent);
});

const mix = $<HTMLInputElement>('#mix');
mix.addEventListener('input', () => ($<HTMLElement>('.mix').style.setProperty('--mix', String(Number(mix.value) / 100))));

const light = $<HTMLInputElement>('#light');
light.addEventListener('input', () => ($<HTMLImageElement>('#lit').src = `/landing/light-${light.value}.webp`));
