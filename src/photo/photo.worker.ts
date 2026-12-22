import { expose, transfer } from 'comlink';
import { analyze } from './analyze';

expose({
  analyze(img: Parameters<typeof analyze>[0]) {
    const r = analyze(img);
    return transfer(r, r.steps.map((s) => s.buffer));
  },
});
