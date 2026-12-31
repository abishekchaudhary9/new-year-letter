/* =====================================================================
   Compact Self-Contained QR Code Renderer (Byte mode, ECC Level L)
   Versions 1..15 (up to 520 bytes) — zero external dependencies.
   Exposes window.renderQR(canvas, text, options)
   ===================================================================== */
(function () {
  'use strict';

  // Version -> [totalCodewords, ecCodewordsPerBlock, numBlocksGroup1, dataCodewordsGroup1, numBlocksGroup2, dataCodewordsGroup2]
  const VERSIONS = [
    null,
    [26, 7, 1, 19, 0, 0],
    [44, 10, 1, 34, 0, 0],
    [70, 15, 1, 55, 0, 0],
    [100, 20, 1, 80, 0, 0],
    [134, 26, 1, 108, 0, 0],
    [172, 18, 2, 68, 0, 0],
    [196, 20, 2, 78, 0, 0],
    [242, 24, 2, 97, 0, 0],
    [292, 30, 2, 116, 0, 0],
    [346, 18, 2, 68, 2, 69],
    [404, 20, 4, 81, 0, 0],
    [466, 24, 2, 92, 2, 93],
    [532, 26, 4, 107, 0, 0],
    [581, 30, 3, 115, 1, 116],
    [655, 22, 5, 87, 1, 88]
  ];

  // Alignment pattern centers per version
  const ALIGN = [
    null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
    [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
    [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70]
  ];

  // GF(256) exp/log tables (primitive poly 0x11d)
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(data.length + ecLen);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  function pickVersion(byteLen) {
    for (let v = 1; v < VERSIONS.length; v++) {
      const [, , b1, d1, b2, d2] = VERSIONS[v];
      const capBytes = b1 * d1 + b2 * d2;
      const headerBits = 4 + (v <= 9 ? 8 : 16);
      const neededBytes = Math.ceil((headerBits + byteLen * 8) / 8);
      if (neededBytes <= capBytes) return v;
    }
    return -1;
  }

  function buildDataCodewords(bytes, version) {
    const [, , b1, d1, b2, d2] = VERSIONS[version];
    const totalData = b1 * d1 + b2 * d2;
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);

    // Terminator
    const maxBits = totalData * 8;
    for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const out = new Uint8Array(totalData);
    for (let i = 0; i < bits.length / 8; i++) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i * 8 + j];
      out[i] = byte;
    }
    const pads = [0xec, 0x11];
    for (let i = bits.length / 8, p = 0; i < totalData; i++, p++) {
      out[i] = pads[p & 1];
    }
    return out;
  }

  function interleave(data, version) {
    const [totalCw, ecPerBlock, b1, d1, b2, d2] = VERSIONS[version];
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < b1; i++) {
      const blk = data.slice(offset, offset + d1);
      offset += d1;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, ecPerBlock));
    }
    for (let i = 0; i < b2; i++) {
      const blk = data.slice(offset, offset + d2);
      offset += d2;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, ecPerBlock));
    }
    const out = new Uint8Array(totalCw);
    let idx = 0;
    const maxData = Math.max(d1, d2);
    for (let c = 0; c < maxData; c++) {
      for (const blk of dataBlocks) if (c < blk.length) out[idx++] = blk[c];
    }
    for (let c = 0; c < ecPerBlock; c++) {
      for (const blk of ecBlocks) out[idx++] = blk[c];
    }
    return out;
  }

  function bchFormat(mask) {
    const data = (0b01 << 3) | mask; // ECC L = 01
    let d = data << 10;
    const poly = 0b10100110111;
    for (let i = 14; i >= 10; i--) {
      if ((d >>> i) & 1) d ^= poly << (i - 10);
    }
    return ((data << 10) | d) ^ 0b101010000010010;
  }

  function bchVersion(version) {
    let d = version << 12;
    const poly = 0b1111100100101;
    for (let i = 17; i >= 12; i--) {
      if ((d >>> i) & 1) d ^= poly << (i - 12);
    }
    return (version << 12) | d;
  }

  function encodeQR(text) {
    const bytes = new TextEncoder().encode(text);
    const version = pickVersion(bytes.length);
    if (version < 0) throw new Error('Link too long for QR code');

    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setMod = (r, c, dark, fn = true) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      modules[r][c] = dark ? 1 : 0;
      if (fn) isFunc[r][c] = 1;
    };

    // Finder patterns + separators
    const drawFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const border = inOuter && (r === 0 || r === 6 || c === 0 || c === 6);
          const center = inOuter && r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setMod(r0 + r, c0 + c, border || center, true);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setMod(6, i, i % 2 === 0, true);
      setMod(i, 6, i % 2 === 0, true);
    }

    // Alignment patterns
    const pts = ALIGN[version];
    for (let i = 0; i < pts.length; i++) {
      for (let j = 0; j < pts.length; j++) {
        const cr = pts[i], cc = pts[j];
        if ((i === 0 && j === 0) || (i === 0 && j === pts.length - 1) || (i === pts.length - 1 && j === 0)) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            const dark = Math.max(Math.abs(r), Math.abs(c)) === 2 || (r === 0 && c === 0);
            setMod(cr + r, cc + c, dark, true);
          }
        }
      }
    }

    // Dark module + reserve format areas
    setMod(size - 8, 8, true, true);
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setMod(8, i, false, true);
      if (!isFunc[i][8]) setMod(i, 8, false, true);
    }
    for (let i = 0; i < 8; i++) {
      setMod(8, size - 1 - i, false, true);
      if (i < 7) setMod(size - 1 - i, 8, false, true);
    }

    // Version info for >= 7
    if (version >= 7) {
      const vb = bchVersion(version);
      for (let i = 0; i < 18; i++) {
        const bit = (vb >>> i) & 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        setMod(r, c, bit, true);
        setMod(c, r, bit, true);
      }
    }

    // Place data codewords (zigzag upward/downward)
    const cw = interleave(buildDataCodewords(bytes, version), version);
    let bitIdx = 0;
    const totalBits = cw.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          const upward = ((right + 1) & 2) === 0;
          const r = upward ? size - 1 - vert : vert;
          if (!isFunc[r][c]) {
            let dark = 0;
            if (bitIdx < totalBits) {
              dark = (cw[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            modules[r][c] = dark;
          }
        }
      }
    }

    // Apply mask pattern 0 ((r + c) % 2 === 0) and write format info
    const mask = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunc[r][c] && (r + c) % 2 === 0) {
          modules[r][c] ^= 1;
        }
      }
    }
    const fmt = bchFormat(mask);
    for (let i = 0; i <= 5; i++) setMod(8, i, (fmt >>> i) & 1, true);
    setMod(8, 7, (fmt >>> 6) & 1, true);
    setMod(8, 8, (fmt >>> 7) & 1, true);
    setMod(7, 8, (fmt >>> 8) & 1, true);
    for (let i = 9; i < 15; i++) setMod(14 - i, 8, (fmt >>> i) & 1, true);

    for (let i = 0; i < 8; i++) setMod(size - 1 - i, 8, (fmt >>> i) & 1, true);
    for (let i = 8; i < 15; i++) setMod(8, size - 15 + i, (fmt >>> i) & 1, true);

    return modules;
  }

  window.renderQR = function renderQR(canvas, text, opts) {
    const o = Object.assign({ quiet: 3, fg: '#231b13', bg: '#f8f0e0' }, opts);
    const matrix = encodeQR(text);
    const n = matrix.length;
    const total = n + o.quiet * 2;
    const size = canvas.width;
    const cell = size / total;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = o.bg;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = o.fg;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c] === 1) {
          ctx.fillRect(
            Math.floor((c + o.quiet) * cell),
            Math.floor((r + o.quiet) * cell),
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }
  };
})();
