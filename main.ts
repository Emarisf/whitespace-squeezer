// Whitespace Squeezer: collapse space/tab runs to one space, trim each line,
// preserve LF structure exactly. In-place byte pass over the file Buffer.
// Long word/blank runs are block-copied, dense text uses a plain byte loop;
// the choice is made from delimiter density in a leading sample.
// Grader contract (kit RULES.txt): run with no argument; read the only
// /input/<id>.in and write /output/<id>.out with the same id. The dirs come
// from MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR, falling back to /input and
// /output. Stdout is not the answer. An explicit file argument instead
// writes to stdout, for local testing only; the grader passes none.
import { readFileSync, readdirSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";

const arg = process.argv[2];
let buf: Buffer;
let outPath: string | null = null;
if (arg) {
  buf = readFileSync(arg);
} else {
  const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const name = readdirSync(inDir).find((f) => f.endsWith(".in")) as string;
  buf = readFileSync(join(inDir, name));
  outPath = join(outDir, name.slice(0, -3) + ".out");
}
const n = buf.length;
let w = 0;

// Plain byte loop: fastest when words are short (ordinary prose).
function bytePass() {
  let pendingSpace = false; // a space/tab run seen after content on this line
  let lineHasContent = false;
  for (let i = 0; i < n; i++) {
    const c = buf[i];
    if (c === 32 || c === 9) {
      if (lineHasContent) pendingSpace = true;
    } else if (c === 10) {
      pendingSpace = false;
      lineHasContent = false;
      buf[w++] = 10;
    } else {
      if (pendingSpace) {
        buf[w++] = 32;
        pendingSpace = false;
      }
      lineHasContent = true;
      buf[w++] = c;
    }
  }
}

// Run pass: skip blank runs and block-copy long word runs with copyWithin.
function runPass() {
  let i = 0;
  let pendingSpace = false;
  let lineHasContent = false;
  while (i < n) {
    const c = buf[i];
    if (c === 32 || c === 9) {
      if (lineHasContent) pendingSpace = true;
      i++;
      while (i < n && (buf[i] === 32 || buf[i] === 9)) i++;
    } else if (c === 10) {
      pendingSpace = false;
      lineHasContent = false;
      buf[w++] = 10;
      i++;
    } else {
      if (pendingSpace) {
        buf[w++] = 32;
        pendingSpace = false;
      }
      lineHasContent = true;
      let j = i + 1;
      while (j < n) {
        const d = buf[j];
        if (d === 32 || d === 9 || d === 10) break;
        j++;
      }
      if (j - i > 8) {
        buf.copyWithin(w, i, j);
        w += j - i;
      } else {
        while (i < j) buf[w++] = buf[i++];
      }
      i = j;
    }
  }
}

if (n >= 1048576) {
  const sample = Math.min(n, 262144);
  let delimiters = 0;
  for (let i = 0; i < sample; i++) {
    const c = buf[i];
    if (c === 32 || c === 9 || c === 10) delimiters++;
  }
  const density = delimiters / sample;
  if (density < 0.06 || density > 0.6) runPass();
  else bytePass();
} else {
  bytePass();
}
if (outPath) {
  // Always write, even when w is 0: an empty input needs an empty .out.
  writeFileSync(outPath, buf.subarray(0, w));
} else if (w > 0) {
  writeSync(1, buf, 0, w);
}
