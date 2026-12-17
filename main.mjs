// SPDX-License-Identifier: MIT
// Fastest bulk IBAN checksum validator.
//
// One pass over the raw input bytes. For each line: spaces are skipped and
// a-z is folded to A-Z by a 256-entry lookup table, so no string is ever
// built for a line. A line is valid when, after removing spaces and
// upper-casing, it is 15-34 characters, matches /^[A-Z]{2}\d{2}[A-Z0-9]+$/,
// and the number formed by moving its first four characters to the end and
// replacing each letter A-Z by 10-35 is 1 mod 97. No country list or
// per-country length is checked. The answer is "CC VALID"/"CC INVALID"
// where CC is the first two characters when both are A-Z, else "XX INVALID".
//
// The checksum is accumulated incrementally over the body (characters from
// position 4 on) as a plain number, reduced mod 97 only when it grows past
// 1e7, so it always stays a small integer (one more *100 step is still
// under 2^30) and there is no BigInt and no division per character. The
// first four characters are folded in at the end of the line, which is
// exactly the rotation the brief asks for. A line that is already known invalid (bad
// character, letter in the check digits, a 35th character) is skipped to
// its newline with Buffer.indexOf instead of being scanned byte by byte.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
const buf = readFileSync(inDir + '/' + name);
const n = buf.length;

// Byte classification table. Codes:
//   0      invalid byte (punctuation, control, any byte >= 128: every
//          non-ASCII letter is multi-byte UTF-8 and never matches)
//   1      space (skipped wherever it appears)
//   2      newline (ends the line)
//   3..12  digit, value = code - 3 (0..9)
//   13..38 letter A-Z or a-z, value = code - 3 (10..35)
const T = new Uint8Array(256);
T[32] = 1;
T[10] = 2;
for (let d = 0; d < 10; d++) T[48 + d] = 3 + d;
for (let c = 0; c < 26; c++) {
  T[65 + c] = 13 + c;
  T[97 + c] = 13 + c;
}

// Output is at most 11 bytes per line ("XX INVALID\n"); start with room
// for the common case and grow only if empty/short lines demand it.
let cap = n + 64;
let out = Buffer.allocUnsafe(cap);
let o = 0;
let i = 0;

while (i < n) {
  if (o + 11 > cap) {
    while (cap < o + 11) cap *= 2;
    const grown = Buffer.allocUnsafe(cap);
    out.copy(grown, 0, 0, o);
    out = grown;
  }

  let c0 = 88; // 'X'
  let c1 = 88;
  let t0 = 88;
  let h0 = 0;
  let h1 = 0;
  let h2 = 0;
  let h3 = 0;
  let pos = 0; // non-space characters seen on this line
  let rem = 0; // running checksum over the body, reduced lazily
  let bad = 0;
  let ended = 0; // newline (or EOF) already consumed

  // Head: the first four non-space characters, AA99. CC is only set once
  // both leading letters are confirmed, so any earlier failure stays XX.
  while (pos < 4 && i < n) {
    const b = buf[i];
    const code = T[b];
    i++;
    if (code >= 3) {
      if (pos < 2) {
        if (code < 13) { bad = 1; break; } // digit among the two letters
        if (pos === 0) { t0 = b & 223; h0 = code - 3; }
        else { c0 = t0; c1 = b & 223; h1 = code - 3; }
      } else {
        if (code >= 13) { bad = 1; break; } // letter in the check digits
        if (pos === 2) h2 = code - 3;
        else h3 = code - 3;
      }
      pos++;
    } else if (code === 1) {
      // space: skip
    } else if (code === 2) {
      ended = 1;
      break;
    } else {
      bad = 1;
      break;
    }
  }

  // Body: every further character must be alphanumeric; fold its value
  // into the running remainder (a letter contributes two digits).
  if (!bad && !ended && pos === 4) {
    while (i < n) {
      const code = T[buf[i]];
      i++;
      if (code >= 3) {
        pos++;
        if (pos > 34) { bad = 1; break; } // 35th character: too long
        rem = rem * (code < 13 ? 10 : 100) + code - 3;
        if (rem > 10000000) rem %= 97;
      } else if (code === 1) {
        // space: skip
      } else if (code === 2) {
        ended = 1;
        break;
      } else {
        bad = 1;
        break;
      }
    }
  }

  if (bad) {
    // Already known invalid: jump straight to the next line.
    const nl = buf.indexOf(10, i);
    i = nl < 0 ? n : nl + 1;
  }

  let valid = 0;
  if (!bad && pos >= 15) {
    // Fold the first four characters in last: the brief's rotation.
    rem %= 97;
    rem = rem * 100 + h0;
    rem = rem * 100 + h1;
    rem = rem * 10 + h2;
    rem = rem * 10 + h3;
    valid = rem % 97 === 1 ? 1 : 0;
  }

  out[o] = c0;
  out[o + 1] = c1;
  out[o + 2] = 32; // ' '
  if (valid) {
    out[o + 3] = 86; // V
    out[o + 4] = 65; // A
    out[o + 5] = 76; // L
    out[o + 6] = 73; // I
    out[o + 7] = 68; // D
    out[o + 8] = 10; // \n
    o += 9;
  } else {
    out[o + 3] = 73; // I
    out[o + 4] = 78; // N
    out[o + 5] = 86; // V
    out[o + 6] = 65; // A
    out[o + 7] = 76; // L
    out[o + 8] = 73; // I
    out[o + 9] = 68; // D
    out[o + 10] = 10; // \n
    o += 11;
  }
}

const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
writeFileSync(outDir + '/' + outName, out.subarray(0, o));
