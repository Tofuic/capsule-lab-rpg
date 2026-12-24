// Generates the project flowcharts as SVG pictures from the data below.
// Edit FLOWS when the workflow or game flow changes, then run: npm run flowchart
import { mkdirSync, writeFileSync } from 'node:fs';

/** Palette stops: [fill, stroke, title, subtitle] for the light, file version. */
const RAMPS = {
  purple: ['#EEEDFE', '#534AB7', '#3C3489', '#534AB7'],
  teal: ['#E1F5EE', '#0F6E56', '#085041', '#0F6E56'],
  coral: ['#FAECE7', '#993C1D', '#712B13', '#993C1D'],
  amber: ['#FAEEDA', '#854F0B', '#633806', '#854F0B'],
  gray: ['#EFEFEF', '#5E5E5E', '#2C2C2C', '#5E5E5E'],
};

export const FLOWS = {
  dev: {
    title: 'How a change gets to your iPhone',
    legend: [['purple', 'You'], ['teal', 'Claude on your PC'], ['coral', 'GitHub']],
    loop: 'Repeat',
    nodes: [
      ['purple', 'You ask for a change', 'From the Claude app'],
      ['teal', 'Claude edits the game', 'capsule-lab-rpg folder'],
      ['teal', 'Render 2.5D sprites', 'npm run sprites, if models changed'],
      ['teal', 'Tests and build', 'Must pass before push'],
      ['coral', 'Push to GitHub', 'Tofuic/capsule-lab-rpg'],
      ['coral', 'GitHub Actions', 'Test, build, deploy'],
      ['coral', 'Live on GitHub Pages', 'About 1 minute later'],
      ['purple', 'You play in Safari', 'Refresh, then give feedback'],
    ],
  },
  game: {
    title: 'How a run plays',
    legend: [['gray', 'Story'], ['amber', 'Your choice'], ['teal', 'Room'], ['coral', 'Run over']],
    loop: 'Wake up again: new seed, new lab map',
    nodes: [
      ['gray', 'B11 · Wake up deep underground', 'Tin robot in a lab; Ohm narrates'],
      ['amber', 'Fit your first right arm', 'Mallet, Nibbler Disc or Flip Paddle'],
      ['teal', 'B10 · First battle', 'Rivet Mite, Saw Drone or Ramp Rat', ['coral', 'Lights out', '0 HP, run ends']],
      ['gray', 'Lab map, climbing up', 'Seeded: 3 columns, B9 to B2'],
      ['amber', 'Pick a linked room', '1-3 choices per floor'],
      ['teal', 'Battle, Storage, Shop, Repair', 'Win = level up + part or scrap', ['coral', 'Lights out', '0 HP, run ends']],
      ['amber', 'Fit the part you found', 'Full slot: compare, Swap or Keep', null, { to: 3, label: 'until B2' }],
      ['teal', 'B1 · Last repair bay', 'All routes merge, full repair'],
      ['teal', 'G · Exit gate', 'Grand Compactor boss', ['coral', 'Lights out', '0 HP, run ends']],
      ['gray', 'Out at ground level', 'You escaped, see your build'],
    ],
  },
  battle: {
    title: 'One battle turn',
    legend: [['gray', 'Shown'], ['amber', 'Your choice'], ['teal', 'Resolves'], ['coral', 'Battle over']],
    loop: 'Next turn until one side hits 0 HP',
    nodes: [
      ['gray', 'Foe shows its next move', 'Bubble, plus a hint from Ohm'],
      ['amber', 'Pick an action', 'Tap a tile: skill, Guard, Toolbox'],
      ['teal', 'Your action resolves', 'Damage, repair or buff', ['coral', 'Foe at 0 HP', 'Win: scrap, reward', 'win']],
      ['teal', 'Boss overdrive check', 'Below 50% HP: ATK up'],
      ['teal', 'Foe does its move', 'Guard halves the hit', ['coral', 'You at 0 HP', 'Lights out, run ends']],
      ['gray', 'End of turn', '+1 battery, buffs tick down'],
    ],
  },
};

const H = 56, GAP = 28, TOP = 64, SIDE_W = 150;

/** themed=true uses the chat widget's color classes; false hardcodes light colors for GitHub. */
export function renderFlow(flow, themed) {
  const n = flow.nodes.length;
  const hasSide = flow.nodes.some((x) => x[3]);
  const hasBack = flow.nodes.some((x) => x[4]);
  const pad = hasBack ? 34 : 0;
  const VW = (hasSide ? 480 : 380) + pad, X = (hasSide ? 20 : 60) + pad, W = hasSide ? 240 : 260, CX = X + W / 2;
  const SX = X + W + 36;
  const bottom = TOP + n * H + (n - 1) * GAP;
  const height = bottom + 56;
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const out = [];
  const txt = (cls, color) => (themed ? `class="${cls}"` : `font-family="-apple-system,Segoe UI,Roboto,sans-serif" font-size="${cls === 'ts' ? 12 : 14}" font-weight="${cls === 'th' ? 500 : 400}" fill="${color}"`);
  const line = themed ? 'class="arr" fill="none"' : 'stroke="#878787" stroke-width="1.5" fill="none"';
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${themed ? '100%' : VW}" viewBox="0 0 ${VW} ${height}" role="img">`);
  out.push(`<title>${esc(flow.title)}</title><desc>${esc(flow.nodes.map((x) => x[1]).join(', then '))}</desc>`);
  out.push('<defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="context-stroke" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>');
  if (!themed) out.push(`<rect width="${VW}" height="${height}" fill="#ffffff"/>`);
  out.push(`<text x="${VW / 2}" y="22" text-anchor="middle" dominant-baseline="central" ${txt('th', '#2C2C2C')}>${esc(flow.title)}</text>`);
  // legend
  let lx = 40;
  for (const [ramp, label] of flow.legend) {
    const [fill, stroke, , sub] = RAMPS[ramp];
    out.push(themed ? `<rect class="c-${ramp}" x="${lx}" y="38" width="12" height="12" rx="3" stroke-width="0.5"/>` : `<rect x="${lx}" y="38" width="12" height="12" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="0.5"/>`);
    out.push(`<text x="${lx + 18}" y="44" dominant-baseline="central" ${txt('ts', sub === '#5E5E5E' ? '#5E5E5E' : '#5E5E5E')}>${esc(label)}</text>`);
    lx += 18 + label.length * 7 + 22;
  }
  flow.nodes.forEach(([ramp, title, sub], i) => {
    const y = TOP + i * (H + GAP);
    const [fill, stroke, tc, sc] = RAMPS[ramp];
    if (themed) {
      out.push(`<g class="node c-${ramp}"><rect x="${X}" y="${y}" width="${W}" height="${H}" rx="8" stroke-width="0.5"/>`);
    } else {
      out.push(`<g><rect x="${X}" y="${y}" width="${W}" height="${H}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="0.5"/>`);
    }
    out.push(`<text x="${CX}" y="${y + 19}" text-anchor="middle" dominant-baseline="central" ${txt('th', tc)}>${esc(title)}</text>`);
    out.push(`<text x="${CX}" y="${y + 39}" text-anchor="middle" dominant-baseline="central" ${txt('ts', sc)}>${esc(sub)}</text></g>`);
    const side = flow.nodes[i][3];
    if (side) {
      const [sr, st, ss, edge = 'lose'] = side;
      const [sf, sk, stc, ssc] = RAMPS[sr];
      out.push(themed ? `<g class="node c-${sr}"><rect x="${SX}" y="${y + 4}" width="${SIDE_W}" height="${H - 8}" rx="8" stroke-width="0.5"/>` : `<g><rect x="${SX}" y="${y + 4}" width="${SIDE_W}" height="${H - 8}" rx="8" fill="${sf}" stroke="${sk}" stroke-width="0.5"/>`);
      out.push(`<text x="${SX + SIDE_W / 2}" y="${y + 20}" text-anchor="middle" dominant-baseline="central" ${txt('th', stc)}>${esc(st)}</text>`);
      out.push(`<text x="${SX + SIDE_W / 2}" y="${y + 38}" text-anchor="middle" dominant-baseline="central" ${txt('ts', ssc)}>${esc(ss)}</text></g>`);
      out.push(`<line x1="${X + W + 2}" y1="${y + H / 2}" x2="${SX - 4}" y2="${y + H / 2}" ${line} marker-end="url(#arrow)"/>`);
      out.push(`<text x="${X + W + 18}" y="${y + H / 2 - 9}" text-anchor="middle" dominant-baseline="central" ${txt('ts', '#5E5E5E')}>${esc(edge)}</text>`);
    }
    const back = flow.nodes[i][4];
    if (back) {
      // loop arrow up the left gutter: from this box back to an earlier one
      const yTo = TOP + back.to * (H + GAP) + H / 2, yFrom = y + H / 2, gx = X - 18;
      out.push(`<path d="M ${X} ${yFrom} L ${gx} ${yFrom} L ${gx} ${yTo} L ${X - 6} ${yTo}" ${line} marker-end="url(#arrow)"/>`);
      out.push(`<text x="${gx - 8}" y="${(yFrom + yTo) / 2}" text-anchor="middle" dominant-baseline="central" transform="rotate(-90 ${gx - 8} ${(yFrom + yTo) / 2})" ${txt('ts', '#5E5E5E')}>${esc(back.label)}</text>`);
    }
    if (i < n - 1) out.push(`<line x1="${CX}" y1="${y + H + 2}" x2="${CX}" y2="${y + H + GAP - 4}" ${line} marker-end="url(#arrow)"/>`);
  });
  // loop back from last box to first box along the right gutter
  const yLast = TOP + (n - 1) * (H + GAP) + H / 2, yFirst = TOP + H / 2, gx = hasSide ? SX + SIDE_W + 20 : X + W + 30;
  out.push(`<path d="M ${X + W} ${yLast} L ${gx} ${yLast} L ${gx} ${yFirst} L ${X + W + 6} ${yFirst}" ${line} marker-end="url(#arrow)"/>`);
  out.push(`<text x="${VW / 2}" y="${bottom + 26}" text-anchor="middle" dominant-baseline="central" ${txt('ts', '#5E5E5E')}>↻ ${esc(flow.loop)}</text>`);
  out.push('</svg>');
  return out.join('\n');
}

if (process.argv[1]?.endsWith('flowchart.mjs')) {
  mkdirSync('docs', { recursive: true });
  for (const [key, flow] of Object.entries(FLOWS)) {
    writeFileSync(`docs/flowchart-${key}.svg`, renderFlow(flow, false));
    if (process.argv.includes('--themed')) writeFileSync(`docs/.flowchart-${key}.themed.svg`, renderFlow(flow, true));
  }
  console.log('flowcharts written to docs/');
}
