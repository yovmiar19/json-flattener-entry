import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

let inName = '';
for (const f of readdirSync(inDir)) {
  if (f.endsWith('.in')) { inName = f; break; }
}
const rows = JSON.parse(readFileSync(inDir + '/' + inName, 'utf8'));

// Quote exactly when a field holds a comma, quote, LF or CR; double quotes.
// One regex scan instead of four includes() scans: most fields are clean,
// and a clean field otherwise pays four full passes before staying bare.
const NEEDS_QUOTE = /[,"\n\r]/;
function quote(s) {
  return NEEDS_QUOTE.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
}

// Column registry: full dotted name -> discovery index. Null-prototype maps
// keep keys like __proto__ and constructor ordinary.
const names = [];
const colOf = Object.create(null);
// Trie of key segments: a repeated path costs one short-key lookup per
// segment instead of rebuilding and rehashing its whole dotted name.
// A node caches its column index; distinct nodes whose full names collide
// (a dotted key vs the same nested path) share one column through colOf.
const root = { c: Object.create(null), i: -1, n: '' };

// Cells of every row in two flat arrays; starts[r]..starts[r+1] is row r.
// Cells are stored already in their final CSV form, quoted where needed.
const cellCol = [];
const cellVal = [];
const starts = [];

function walk(obj, node) {
  for (const k in obj) {
    const v = obj[k];
    let child = node.c[k];
    if (child === undefined) {
      child = { c: Object.create(null), i: -1, n: node.n === '' ? k : node.n + '.' + k };
      node.c[k] = child;
    }
    const t = typeof v;
    if (t === 'object' && v !== null && !Array.isArray(v)) {
      walk(v, child);
    } else {
      let idx = child.i;
      if (idx < 0) {
        idx = colOf[child.n];
        if (idx === undefined) {
          idx = names.length;
          names.push(child.n);
          colOf[child.n] = idx;
        }
        child.i = idx;
      }
      cellCol.push(idx);
      if (t === 'string') cellVal.push(quote(v));
      else if (t === 'number') cellVal.push(String(v));
      else if (v === null) cellVal.push('');
      else if (t === 'boolean') cellVal.push(v ? 'true' : 'false');
      else if (v.length === 0) cellVal.push('[]');
      else if (v.length > 1) cellVal.push('"' + JSON.stringify(v).replaceAll('"', '""') + '"');
      else cellVal.push(quote(JSON.stringify(v)));
    }
  }
}

for (let r = 0; r < rows.length; r++) {
  starts.push(cellCol.length);
  walk(rows[r], root);
}
starts.push(cellCol.length);

// Header order is JavaScript's default string sort (UTF-16 code units).
const sorted = names.slice().sort();
const posOf = Object.create(null);
for (let i = 0; i < sorted.length; i++) posOf[sorted[i]] = i;
const colPos = new Array(names.length);
for (let i = 0; i < names.length; i++) colPos[i] = posOf[names[i]];

const nCols = sorted.length;
const commas = ','.repeat(nCols);
// Short comma runs cached once: sparse rows ask for the same small gaps
// over and over, and a lookup beats allocating a fresh slice per cell.
// Capped at 128 so the cache stays tiny however wide the table gets;
// longer gaps still slice the full run above.
const commaRun = [''];
for (let i = 1, cap = Math.min(nCols, 128); i <= cap; i++) commaRun.push(commas.slice(0, i));
// Scratch slots for dense rows, reused across rows: allocating and filling
// a fresh nCols array per row costs O(nCols) even before the join, while
// resetting only the slots a row touched costs O(cells in that row).
const line = new Array(nCols).fill('');
let out = sorted.map(quote).join(',') + '\n';
for (let r = 0; r < rows.length; r++) {
  const a = starts[r];
  const b = starts[r + 1];
  if (nCols === 0) { out += '\n'; continue; }
  if ((b - a) * 6 >= nCols) {
    // Dense row: fill a slot per column and join, then clear the slots.
    for (let j = a; j < b; j++) line[colPos[cellCol[j]]] = cellVal[j];
    out += line.join(',') + '\n';
    for (let j = a; j < b; j++) line[colPos[cellCol[j]]] = '';
  } else {
    // Sparse row: sort its few cells by column position (insertion sort,
    // in place) and emit runs of commas for the empty columns between.
    for (let j = a; j < b; j++) cellCol[j] = colPos[cellCol[j]];
    for (let j = a + 1; j < b; j++) {
      const p = cellCol[j];
      const v = cellVal[j];
      let k = j - 1;
      while (k >= a && cellCol[k] > p) {
        cellCol[k + 1] = cellCol[k];
        cellVal[k + 1] = cellVal[k];
        k--;
      }
      cellCol[k + 1] = p;
      cellVal[k + 1] = v;
    }
    let prev = -1;
    for (let j = a; j < b; j++) {
      const gap = prev < 0 ? cellCol[j] : cellCol[j] - prev;
      out += (gap <= 128 ? commaRun[gap] : commas.slice(0, gap)) + cellVal[j];
      prev = cellCol[j];
    }
    const tail = prev < 0 ? nCols - 1 : nCols - 1 - prev;
    out += (tail <= 128 ? commaRun[tail] : commas.slice(0, tail)) + '\n';
  }
}

writeFileSync(outDir + '/' + inName.slice(0, -3) + '.out', out);
