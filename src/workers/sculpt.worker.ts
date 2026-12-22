import { expose, transfer } from 'comlink';
import { buildBustGeometry, buildHeadGeometry, loomisGuides, type HeadParams } from '../generators/heads/head';
import { buildCreature, type CreatureParams } from '../generators/creatures/creature';
import { buffersOf, pack } from '../generators/sculpt/pack';

expose({
  head(p: HeadParams) {
    const bust = buildBustGeometry(p);
    const d = { geometry: pack(buildHeadGeometry(p)), bust: bust && pack(bust), guides: p.guides ? loomisGuides(p) : null };
    return transfer(d, [...buffersOf(d.geometry), ...(d.bust ? buffersOf(d.bust) : [])]);
  },
  creature(p: CreatureParams) {
    const { geometry, bones } = buildCreature(p);
    const d = { geometry: pack(geometry), bones };
    return transfer(d, buffersOf(d.geometry));
  },
});
