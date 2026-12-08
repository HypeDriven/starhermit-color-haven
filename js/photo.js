import { CONTENT_VERSION, tierSpec } from './content.js';
import { hashString } from './rules.js';

/** Weighted median cut on the already downsampled pixels. */
export function photoLevel(rgba, w, h, limit) {
  const frequencies = new Map();
  const pixels = Array.from({ length: w * h }, (_, i) => {
    const k = i * 4;
    const hex = (rgba[k] << 16) | (rgba[k + 1] << 8) | rgba[k + 2];
    frequencies.set(hex, (frequencies.get(hex) ?? 0) + 1);
    return hex;
  });
  const groups = [colorBox([...frequencies].map(([hex, count]) => ({ hex, count, rgb: [hex >> 16, (hex >> 8) & 255, hex & 255] })))];
  while (groups.length < limit) {
    groups.sort((a, b) => b.priority - a.priority);
    if (!groups[0].priority) break;
    const box = groups.shift();
    const ordered = box.colors.sort((a, b) => a.rgb[box.axis] - b.rgb[box.axis] || a.hex - b.hex);
    let sum = 0, split = 1;
    while (split < ordered.length - 1 && (sum += ordered[split - 1].count) < box.total / 2) split++;
    groups.push(colorBox(ordered.slice(0, split)), colorBox(ordered.slice(split)));
  }
  const assignment = new Map();
  const colors = groups.map((box, i) => {
    const rgb = [0, 0, 0];
    for (const point of box.colors) {
      assignment.set(point.hex, i);
      point.rgb.forEach((channel, axis) => { rgb[axis] += channel * point.count; });
    }
    return rgb.reduce((hex, channel) => (hex << 8) | Math.round(channel / box.total), 0);
  });
  const targets = pixels.map((px) => assignment.get(px));
  const id = `photo-${hashString(JSON.stringify([w, h, colors, targets])).toString(36)}`;
  const tier = Math.max(w, h) > 16 ? 4 : 2;
  return {
    v: CONTENT_VERSION, id, title: 'Photo to paper', subject: 'photos', seed: id, w, h, targets,
    colors, paletteSize: colors.length, theme: 'daybreak', tier, tierLabel: tierSpec(tier).label, genId: 'photo',
    par: { moves: targets.length, timeMs: targets.length * tierSpec(tier).timePerCellMs },
    mechanics: { hints: true, undo: true, moveLimit: null, timeTargetMs: null },
  };
}

function colorBox(colors) {
  const low = [255, 255, 255], high = [0, 0, 0];
  let total = 0;
  for (const { rgb, count } of colors) {
    total += count;
    rgb.forEach((value, i) => { low[i] = Math.min(low[i], value); high[i] = Math.max(high[i], value); });
  }
  const ranges = high.map((value, i) => value - low[i]);
  const spread = Math.max(...ranges);
  return { colors, total, axis: ranges.indexOf(spread), priority: spread * Math.sqrt(total) };
}
