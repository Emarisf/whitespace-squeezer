// Whitespace Squeezer: collapse space/tab runs to one space, trim each line,
// preserve LF structure exactly. In-place byte pass over the file Buffer;
// long word/blank runs are block-copied, dense text uses a plain byte loop.
// The choice is made from delimiter density in a leading sample.
import { readFileSync, writeSync } from "node:fs";

const buf = readFileSync(process.argv[2]);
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
if (w > 0) writeSync(1, buf, 0, w);
