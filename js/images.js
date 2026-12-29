/*
 * Cúpula Meta — js/images.js
 * Limpeza de metadados de imagens (JPEG, PNG/APNG, WebP, GIF) sem recompressão.
 * A rotação sem perda de JPEG usa o módulo local vendor/jpegtran (IJG libjpeg 10).
 * Exceção: WebP com orientação EXIF é girado e regravado em WebP (qualidade 95%).
 *
 * AUTORIA E TITULARIDADE: Cúpula Meta — removedor local de metadados para fotos e vídeos.
 * © 2026 Cúpula Meta · Dev Vyctor. Todos os direitos reservados.
 *
 * PROIBIÇÃO DE CÓPIA, PLÁGIO E CLONAGEM: uso permitido; copiar, reproduzir, plagiar,
 * clonar, modificar, redistribuir ou publicar esta obra, no todo ou em parte, sem
 * autorização prévia, expressa e por escrito do autor, é proibido, inclusive por
 * sistemas automatizados, agentes ou ferramentas de IA (Lei nº 9.610/1998 e
 * Lei nº 9.609/1998). Estes termos valem pelo simples acesso ou uso, mesmo sem
 * baixar o arquivo LICENSE, que traz a licença completa na raiz do projeto.
 */

import { sniffFile, asciiBytes as ascii } from './sniff.js';

export const IMAGE_LIMIT_BYTES = 100 * 1024 * 1024;

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

const u16be = (b, i) => (b[i] << 8) | b[i + 1];
const u32be = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const u16le = (b, i) => b[i] | (b[i + 1] << 8);
const u32le = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const u24le = (b, i) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);

function concat(parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

function pushMeta(map, label, detail) {
  const item = map.get(label) || { label, count: 0, detail: '' };
  item.count += 1;
  if (!item.detail && detail) item.detail = detail;
  map.set(label, item);
}

function metaList(map) {
  return [...map.values()];
}

function previewText(text, max = 48) {
  const clean = String(text).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

/* ------------------------------------------------------------------ */
/* EXIF (orientação)                                                   */
/* ------------------------------------------------------------------ */

/** Lê a tag Orientation (0x0112) de um bloco TIFF/EXIF. Retorna 1–8 ou null. */
export function exifOrientation(bytes, offset = 0) {
  const len = bytes.length - offset;
  if (len < 8) return null;
  const le = bytes[offset] === 0x49 && bytes[offset + 1] === 0x49;
  const be = bytes[offset] === 0x4d && bytes[offset + 1] === 0x4d;
  if (!le && !be) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, len);
  if (view.getUint16(2, le) !== 42) return null;
  const ifd = view.getUint32(4, le);
  if (ifd + 2 > len) return null;
  const count = view.getUint16(ifd, le);
  for (let i = 0; i < count; i++) {
    const off = ifd + 2 + i * 12;
    if (off + 12 > len) break;
    if (view.getUint16(off, le) === 0x0112) {
      const type = view.getUint16(off + 2, le);
      const value = type === 3 ? view.getUint16(off + 8, le) : view.getUint32(off + 8, le);
      return value >= 1 && value <= 8 ? value : null;
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* JPEG                                                                */
/* ------------------------------------------------------------------ */

const JPEG_SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function startsWith(bytes, offset, text) {
  if (offset + text.length > bytes.length) return false;
  for (let i = 0; i < text.length; i++) if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  return true;
}

function jpegAppLabel(marker, bytes, start, end) {
  const payload = () => ascii(bytes, start, Math.min(end - start, 32));
  if (marker === 0xe0) {
    if (startsWith(bytes, start, 'JFIF\0')) return 'APP0 (JFIF: densidade/miniatura)';
    if (startsWith(bytes, start, 'JFXX\0')) return 'APP0 (JFXX: miniatura)';
    return 'APP0';
  }
  if (marker === 0xe1) {
    if (startsWith(bytes, start, 'Exif\0\0')) return 'EXIF (aparelho, data, GPS)';
    if (startsWith(bytes, start, 'http://ns.adobe.com/xap/1.0/\0')) return 'XMP';
    if (startsWith(bytes, start, 'http://ns.adobe.com/xmp/extension/\0')) return 'XMP estendido';
    return 'APP1';
  }
  if (marker === 0xe2) {
    if (startsWith(bytes, start, 'ICC_PROFILE\0')) return 'Perfil de cor (ICC)';
    if (startsWith(bytes, start, 'MPF\0')) return 'MPF (imagem múltipla)';
    return 'APP2';
  }
  if (marker === 0xe3) return startsWith(bytes, start, 'Meta\0\0') ? 'APP3 (Meta)' : 'APP3';
  if (marker === 0xeb) return startsWith(bytes, start, 'JP\0\0') || startsWith(bytes, start, 'jumb') ? 'APP11 (JUMBF/C2PA)' : 'APP11';
  if (marker === 0xec) return payload().startsWith('Ducky') ? 'APP12 (Ducky)' : 'APP12';
  if (marker === 0xed) return 'APP13 (IPTC/Photoshop)';
  if (marker === 0xee) return 'APP14 (Adobe)';
  return `APP${marker - 0xe0}`;
}

function parseJpeg(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('JPEG inválido.');
  const segments = [];
  let width = 0;
  let height = 0;
  let orientation = null;
  let progressive = false;
  let eoiEnd = -1;
  let malformed = false;
  let i = 2;

  while (i < bytes.length) {
    if (bytes[i] !== 0xff) {
      malformed = true;
      break;
    }
    let j = i;
    while (j < bytes.length && bytes[j] === 0xff) j++;
    if (j >= bytes.length) {
      malformed = true;
      break;
    }
    const marker = bytes[j];
    const markerStart = j - 1;
    if (marker === 0xd9) {
      eoiEnd = j + 1;
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i = j + 1;
      continue;
    }
    if (marker === 0x00 || j + 3 > bytes.length) {
      malformed = true;
      break;
    }
    const len = u16be(bytes, j + 1);
    if (len < 2 || j + 1 + len > bytes.length) {
      malformed = true;
      break;
    }
    const seg = { marker, bodyStart: j + 1, payloadStart: j + 3, payloadEnd: j + 1 + len, end: j + 1 + len };
    if (marker === 0xda) {
      let k = seg.end;
      while (k < bytes.length) {
        if (bytes[k] === 0xff) {
          const next = bytes[k + 1];
          if (next === undefined) {
            k = bytes.length;
            break;
          }
          if (next === 0x00 || next === 0xff || (next >= 0xd0 && next <= 0xd7)) {
            k += next === 0xff ? 1 : 2;
            continue;
          }
          break;
        }
        k++;
      }
      seg.end = k;
      segments.push(seg);
      i = k;
      continue;
    }
    if (JPEG_SOF.has(marker) && seg.payloadStart + 5 <= bytes.length) {
      height = u16be(bytes, seg.payloadStart + 1);
      width = u16be(bytes, seg.payloadStart + 3);
      if (marker === 0xc2) progressive = true;
    }
    if (marker === 0xe1 && startsWith(bytes, seg.payloadStart, 'Exif\0\0')) {
      const o = exifOrientation(bytes, seg.payloadStart + 6);
      if (o) orientation = o;
    }
    segments.push(seg);
    i = seg.end;
  }

  return { segments, width, height, orientation, progressive, eoiEnd, malformed, markerStart: 0 };
}

function collectJpegMetadata(bytes, info) {
  const map = new Map();
  for (const seg of info.segments) {
    if (seg.marker >= 0xe0 && seg.marker <= 0xef) {
      pushMeta(map, jpegAppLabel(seg.marker, bytes, seg.payloadStart, seg.payloadEnd));
    } else if (seg.marker === 0xfe) {
      const text = previewText(ascii(bytes, seg.payloadStart, Math.min(seg.payloadEnd - seg.payloadStart, 120)));
      pushMeta(map, 'Comentário', text ? `"${text}"` : '');
    }
  }
  if (info.eoiEnd >= 0 && bytes.length > info.eoiEnd) pushMeta(map, 'Dados anexados após o fim da imagem');
  return metaList(map);
}

export function analyzeJpeg(bytes) {
  const info = parseJpeg(bytes);
  if (info.malformed || info.eoiEnd < 0) throw new Error('JPEG incompleto ou corrompido.');
  const metadata = collectJpegMetadata(bytes, info);
  return {
    format: 'jpeg',
    label: 'JPEG',
    mime: 'image/jpeg',
    width: info.width,
    height: info.height,
    orientation: info.orientation || 1,
    progressive: info.progressive,
    metadata,
    clean: metadata.length === 0,
  };
}

/** Remove todos os APPn, comentários e dados após o EOI, preservando os dados DCT. */
export function stripJpeg(bytes) {
  const info = parseJpeg(bytes);
  if (info.malformed || info.eoiEnd < 0) throw new Error('JPEG incompleto ou corrompido.');
  const removed = collectJpegMetadata(bytes, info);
  const parts = [Uint8Array.of(0xff, 0xd8)];
  for (const seg of info.segments) {
    if ((seg.marker >= 0xe0 && seg.marker <= 0xef) || seg.marker === 0xfe) continue;
    parts.push(Uint8Array.of(0xff, seg.marker), bytes.subarray(seg.bodyStart, seg.end));
  }
  parts.push(Uint8Array.of(0xff, 0xd9));
  return { bytes: concat(parts), removed, info };
}

let jpegTranPromise = null;
let jpegRotatorPromise = null;

function loadJpegTran() {
  if (!jpegTranPromise) {
    jpegTranPromise = import('../vendor/jpegtran/dist/index.js').catch((err) => {
      jpegTranPromise = null;
      throw err;
    });
  }
  return jpegTranPromise;
}

async function getJpegRotator() {
  if (!jpegRotatorPromise) {
    jpegRotatorPromise = loadJpegTran()
      .then((mod) => mod.createRotator())
      .catch((err) => {
        jpegRotatorPromise = null;
        throw err;
      });
  }
  return jpegRotatorPromise;
}

async function transformJpeg(bytes, orientation) {
  const mod = await loadJpegTran();
  const rotator = await getJpegRotator();
  const T = mod.TRANSFORM;
  const table = {
    2: T.flipHorizontal,
    3: T.rotate180,
    4: T.flipVertical,
    5: T.transpose,
    6: T.rotate90,
    7: T.transverse,
    8: T.rotate270,
  };
  const transform = table[orientation];
  if (transform === undefined) throw new Error('Orientação EXIF desconhecida.');
  const perfect = rotator.perfectPossible(bytes, transform);
  const out = rotator.transformDetailed(bytes, { transform, copy: 0, perfect: false });
  return { data: out.data, width: out.width, height: out.height, perfect };
}

/* ------------------------------------------------------------------ */
/* PNG / APNG                                                          */
/* ------------------------------------------------------------------ */

const PNG_KEEP = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'acTL', 'fcTL', 'fdAT']);
const PNG_LABELS = {
  eXIf: 'EXIF',
  tEXt: 'Texto (tEXt)',
  zTXt: 'Texto comprimido (zTXt)',
  iTXt: 'Texto internacional (iTXt)',
  iCCP: 'Perfil de cor (iCCP)',
  sRGB: 'Espaço de cor (sRGB)',
  gAMA: 'Correção de gama (gAMA)',
  cHRM: 'Cromaticidade (cHRM)',
  cICP: 'Info. de cor (cICP)',
  mDCv: 'Info. de cor (mDCv)',
  cLLi: 'Info. de cor (cLLi)',
  pHYs: 'Densidade (pHYs)',
  tIME: 'Data de modificação (tIME)',
  bKGD: 'Cor de fundo (bKGD)',
  sBIT: 'Bits significativos (sBIT)',
  hIST: 'Histograma (hIST)',
  sPLT: 'Paleta sugerida (sPLT)',
  oFFs: 'Deslocamento (oFFs)',
  pCAL: 'Calibração (pCAL)',
  sCAL: 'Escala (sCAL)',
  sTER: 'Estereoscopia (sTER)',
  caBX: 'JUMBF/C2PA (caBX)',
};

function parsePng(bytes) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 8 || !sig.every((v, i) => bytes[i] === v)) throw new Error('PNG inválido.');
  const chunks = [];
  let pos = 8;
  let ended = false;
  while (pos + 12 <= bytes.length) {
    const length = u32be(bytes, pos);
    const type = ascii(bytes, pos + 4, 4);
    const end = pos + 12 + length;
    if (end > bytes.length) break;
    chunks.push({ type, start: pos, dataStart: pos + 8, dataEnd: pos + 8 + length, end });
    pos = end;
    if (type === 'IEND') {
      ended = true;
      break;
    }
  }
  return { chunks, ended, endPos: pos };
}

export function analyzePng(bytes) {
  const png = parsePng(bytes);
  if (!png.ended) throw new Error('PNG incompleto ou corrompido.');
  let width = 0;
  let height = 0;
  const map = new Map();
  for (const chunk of png.chunks) {
    if (chunk.type === 'IHDR' && chunk.dataEnd - chunk.dataStart >= 8) {
      width = u32be(bytes, chunk.dataStart);
      height = u32be(bytes, chunk.dataStart + 4);
    }
    if (PNG_KEEP.has(chunk.type)) continue;
    let detail = '';
    if (['tEXt', 'zTXt', 'iTXt'].includes(chunk.type)) {
      const raw = ascii(bytes, chunk.dataStart, Math.min(48, chunk.dataEnd - chunk.dataStart));
      const key = raw.split('\u0000')[0].replace(/[^\x20-\x7e]/g, '').trim();
      if (key) detail = `chave "${previewText(key, 24)}"`;
      const lower = key.toLowerCase();
      if (lower === 'xml:com.adobe.xmp') {
        pushMeta(map, 'XMP', detail);
        continue;
      }
      if (lower === 'c2pa') {
        pushMeta(map, 'JUMBF/C2PA', detail);
        continue;
      }
    }
    pushMeta(map, PNG_LABELS[chunk.type] || `Chunk desconhecido (${previewText(chunk.type, 4)})`, detail);
  }
  if (bytes.length > png.endPos) pushMeta(map, 'Dados anexados após o fim da imagem');
  const metadata = metaList(map);
  return {
    format: 'png',
    label: 'PNG',
    mime: 'image/png',
    width,
    height,
    orientation: 1,
    animated: png.chunks.some((c) => c.type === 'acTL'),
    metadata,
    clean: metadata.length === 0,
  };
}

/** Mantém apenas os chunks funcionais (IHDR, PLTE, IDAT, IEND, tRNS, acTL, fcTL, fdAT). */
export function stripPng(bytes) {
  const png = parsePng(bytes);
  if (!png.ended) throw new Error('PNG incompleto ou corrompido.');
  const parts = [bytes.subarray(0, 8)];
  for (const chunk of png.chunks) {
    if (PNG_KEEP.has(chunk.type)) parts.push(bytes.subarray(chunk.start, chunk.end));
  }
  return { bytes: concat(parts) };
}

/* ------------------------------------------------------------------ */
/* WebP                                                                */
/* ------------------------------------------------------------------ */

const WEBP_KEEP = new Set(['VP8X', 'VP8 ', 'VP8L', 'ALPH', 'ANIM', 'ANMF']);
const WEBP_LABELS = {
  ICCP: 'Perfil de cor (ICCP)',
  EXIF: 'EXIF (aparelho, data, GPS)',
  'XMP ': 'XMP',
  C2PA: 'JUMBF/C2PA',
};

function parseWebp(bytes) {
  if (bytes.length < 12 || ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') throw new Error('WebP inválido.');
  const declared = u32le(bytes, 4) + 8;
  const limit = Math.min(bytes.length, declared);
  const chunks = [];
  let pos = 12;
  while (pos + 8 <= limit) {
    const type = ascii(bytes, pos, 4);
    const size = u32le(bytes, pos + 4);
    const dataStart = pos + 8;
    const dataEnd = dataStart + size;
    if (dataEnd > bytes.length) break;
    const end = dataEnd + (size & 1);
    chunks.push({ type, size, start: pos, dataStart, dataEnd, end: Math.min(end, bytes.length) });
    pos = end;
  }
  return { chunks, declared, trailing: bytes.length - Math.min(bytes.length, declared) };
}

function webpDimensions(bytes, chunks) {
  const vp8x = chunks.find((c) => c.type === 'VP8X');
  if (vp8x && vp8x.size >= 10) {
    return { width: 1 + u24le(bytes, vp8x.dataStart + 4), height: 1 + u24le(bytes, vp8x.dataStart + 7) };
  }
  const lossy = chunks.find((c) => c.type === 'VP8 ');
  if (lossy && lossy.size >= 10 && bytes[lossy.dataStart + 3] === 0x9d && bytes[lossy.dataStart + 4] === 0x01 && bytes[lossy.dataStart + 5] === 0x2a) {
    return { width: u16le(bytes, lossy.dataStart + 6) & 0x3fff, height: u16le(bytes, lossy.dataStart + 8) & 0x3fff };
  }
  const lossless = chunks.find((c) => c.type === 'VP8L');
  if (lossless && lossless.size >= 5 && bytes[lossless.dataStart] === 0x2f) {
    const bits = u32le(bytes, lossless.dataStart + 1);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  return { width: 0, height: 0 };
}

function webpExifOrientation(bytes, chunks) {
  const exif = chunks.find((c) => c.type === 'EXIF');
  if (!exif) return null;
  const start = exif.dataStart;
  if (startsWith(bytes, start, 'Exif\0\0')) return exifOrientation(bytes, start + 6);
  return exifOrientation(bytes, start);
}

function cleanAnmf(bytes, chunk) {
  const dataStart = chunk.dataStart;
  const dataEnd = chunk.dataEnd;
  if (dataEnd - dataStart < 16) return { data: bytes.subarray(dataStart, dataEnd), dropped: 0 };
  const header = bytes.subarray(dataStart, dataStart + 16);
  const kept = [];
  let pos = dataStart + 16;
  let dropped = 0;
  let changed = false;
  while (pos + 8 <= dataEnd) {
    const type = ascii(bytes, pos, 4);
    const size = u32le(bytes, pos + 4);
    const end = pos + 8 + size + (size & 1);
    if (pos + 8 + size > dataEnd) break;
    if (type === 'VP8 ' || type === 'VP8L' || type === 'ALPH') {
      kept.push(bytes.subarray(pos, Math.min(end, dataEnd)));
    } else {
      dropped += 1;
      changed = true;
    }
    pos = end;
  }
  if (pos < dataEnd) {
    kept.push(bytes.subarray(pos, dataEnd));
    changed = true;
  }
  if (!changed) return { data: bytes.subarray(dataStart, dataEnd), dropped: 0 };
  return { data: concat([header, ...kept]), dropped };
}

function webpChunk(type, data) {
  const pad = data.length & 1;
  const out = new Uint8Array(8 + data.length + pad);
  for (let i = 0; i < 4; i++) out[i] = type.charCodeAt(i);
  out[4] = data.length & 0xff;
  out[5] = (data.length >>> 8) & 0xff;
  out[6] = (data.length >>> 16) & 0xff;
  out[7] = (data.length >>> 24) & 0xff;
  out.set(data, 8);
  return out;
}

export function analyzeWebp(bytes) {
  const webp = parseWebp(bytes);
  const dims = webpDimensions(bytes, webp.chunks);
  const orientation = webpExifOrientation(bytes, webp.chunks) || 1;
  const map = new Map();
  let animated = false;
  for (const chunk of webp.chunks) {
    if (chunk.type === 'ANIM' || chunk.type === 'ANMF') animated = true;
    if (chunk.type === 'ANMF') {
      const sub = cleanAnmf(bytes, chunk);
      if (sub.dropped > 0) pushMeta(map, 'Subchunk desconhecido em quadro animado');
      continue;
    }
    if (WEBP_KEEP.has(chunk.type)) continue;
    let detail = '';
    if (chunk.type === 'EXIF' && orientation > 1) detail = `orientação ${orientation}`;
    pushMeta(map, WEBP_LABELS[chunk.type] || `Chunk desconhecido (${previewText(chunk.type, 4)})`, detail);
  }
  if (webp.trailing > 0) pushMeta(map, 'Dados anexados após o fim da imagem');
  const metadata = metaList(map);
  return {
    format: 'webp',
    label: 'WebP',
    mime: 'image/webp',
    width: dims.width,
    height: dims.height,
    orientation,
    animated,
    metadata,
    clean: metadata.length === 0,
  };
}

/** Remove ICCP, EXIF, XMP e chunks desconhecidos; limpa bits do VP8X e subchunks de ANMF. */
export function stripWebp(bytes) {
  const webp = parseWebp(bytes);
  const parts = [];
  for (const chunk of webp.chunks) {
    if (chunk.type === 'VP8X') {
      const data = Uint8Array.from(bytes.subarray(chunk.dataStart, chunk.dataEnd));
      if (data.length > 0) data[0] &= ~(0x20 | 0x08 | 0x04);
      parts.push(webpChunk('VP8X', data));
    } else if (chunk.type === 'ANMF') {
      const cleaned = cleanAnmf(bytes, chunk);
      parts.push(webpChunk('ANMF', cleaned.data));
    } else if (WEBP_KEEP.has(chunk.type)) {
      parts.push(webpChunk(chunk.type, bytes.subarray(chunk.dataStart, chunk.dataEnd)));
    }
  }
  const body = concat(parts);
  const out = new Uint8Array(12 + body.length);
  out.set([0x52, 0x49, 0x46, 0x46], 0);
  const riffSize = 4 + body.length;
  out[4] = riffSize & 0xff;
  out[5] = (riffSize >>> 8) & 0xff;
  out[6] = (riffSize >>> 16) & 0xff;
  out[7] = (riffSize >>> 24) & 0xff;
  out.set([0x57, 0x45, 0x42, 0x50], 8);
  out.set(body, 12);
  return { bytes: out };
}

/** Gira um WebP com orientação EXIF e regrava em WebP (qualidade 95%). */
async function rotateWebp(bytes, orientation = 1) {
  const blob = new Blob([bytes], { type: 'image/webp' });
  let bitmap;
  try {
    // 'none': não deixa o navegador aplicar a orientação sozinho (nem todos aplicam
    // EXIF de WebP); a transformação é feita abaixo, de forma determinística.
    bitmap = await createImageBitmap(blob, { imageOrientation: 'none' });
  } catch {
    bitmap = await createImageBitmap(blob);
  }
  const sw = bitmap.width;
  const sh = bitmap.height;
  const swap = orientation >= 5;
  const width = swap ? sh : sw;
  const height = swap ? sw : sh;
  let canvas;
  let ctx;
  if (typeof OffscreenCanvas !== 'undefined') {
    canvas = new OffscreenCanvas(width, height);
    ctx = canvas.getContext('2d');
  } else {
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    ctx = canvas.getContext('2d');
  }
  // Matrizes das 8 orientações EXIF (x' = a*x + c*y + e; y' = b*x + d*y + f).
  const matrices = {
    1: [1, 0, 0, 1, 0, 0],
    2: [-1, 0, 0, 1, sw, 0],
    3: [-1, 0, 0, -1, sw, sh],
    4: [1, 0, 0, -1, 0, sh],
    5: [0, 1, 1, 0, 0, 0],
    6: [0, 1, -1, 0, sh, 0],
    7: [0, -1, -1, 0, sh, sw],
    8: [0, -1, 1, 0, 0, sw],
  };
  const m = matrices[orientation] || matrices[1];
  ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
  ctx.drawImage(bitmap, 0, 0);
  if (bitmap.close) bitmap.close();
  const outBlob = canvas.convertToBlob
    ? await canvas.convertToBlob({ type: 'image/webp', quality: 0.95 })
    : await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.95));
  if (!outBlob || outBlob.type !== 'image/webp') throw new Error('Falha ao regravar WebP.');
  return { bytes: new Uint8Array(await outBlob.arrayBuffer()), width, height };
}

/* ------------------------------------------------------------------ */
/* GIF                                                                 */
/* ------------------------------------------------------------------ */

function gifSkipSubBlocks(bytes, pos) {
  let p = pos;
  while (p < bytes.length) {
    const size = bytes[p];
    p += 1;
    if (size === 0) return p;
    p += size;
  }
  return p;
}

function parseGif(bytes) {
  if (bytes.length < 13) throw new Error('GIF inválido.');
  const header = ascii(bytes, 0, 6);
  if (header !== 'GIF87a' && header !== 'GIF89a') throw new Error('GIF inválido.');
  const width = u16le(bytes, 6);
  const height = u16le(bytes, 8);
  const packed = bytes[10];
  let pos = 13;
  if (packed & 0x80) pos += 3 * (1 << ((packed & 0x07) + 1));
  const blocks = [];
  let frames = 0;
  let loop = false;
  let ended = false;
  while (pos < bytes.length) {
    const introducer = bytes[pos];
    if (introducer === 0x3b) {
      blocks.push({ kind: 'trailer', start: pos, end: pos + 1 });
      pos += 1;
      ended = true;
      break;
    }
    if (introducer === 0x21) {
      if (pos + 2 > bytes.length) break;
      const label = bytes[pos + 1];
      if (label === 0xf9) {
        const end = gifSkipSubBlocks(bytes, pos + 2);
        blocks.push({ kind: 'gce', start: pos, end });
        pos = end;
        continue;
      }
      if (label === 0xff) {
        const blockSize = bytes[pos + 2];
        const appId = ascii(bytes, pos + 3, Math.min(blockSize, 11));
        const end = gifSkipSubBlocks(bytes, pos + 2 + 1 + blockSize);
        if (appId === 'NETSCAPE2.0' || appId === 'ANIMEXTS1.0') {
          loop = true;
          blocks.push({ kind: 'app-keep', start: pos, end });
        } else {
          blocks.push({ kind: 'app-drop', appId, start: pos, end });
        }
        pos = end;
        continue;
      }
      const end = gifSkipSubBlocks(bytes, pos + 2);
      if (label === 0x01) blocks.push({ kind: 'plaintext', start: pos, end });
      else blocks.push({ kind: 'ext-drop', label, start: pos, end });
      pos = end;
      continue;
    }
    if (introducer === 0x2c) {
      if (pos + 10 > bytes.length) break;
      const imgPacked = bytes[pos + 9];
      let p = pos + 10;
      if (imgPacked & 0x80) p += 3 * (1 << ((imgPacked & 0x07) + 1));
      if (p >= bytes.length) break;
      p += 1; // LZW minimum code size
      const end = gifSkipSubBlocks(bytes, p);
      blocks.push({ kind: 'image', start: pos, end });
      frames += 1;
      pos = end;
      continue;
    }
    if (introducer === 0x00) {
      pos += 1;
      continue;
    }
    // Estrutura inesperada: encerra a leitura para não gerar arquivo inválido.
    break;
  }
  return { width, height, blocks, frames, loop, ended, endPos: pos, version: header };
}

export function analyzeGif(bytes) {
  const gif = parseGif(bytes);
  if (!gif.ended) throw new Error('GIF incompleto ou corrompido.');
  const map = new Map();
  for (const block of gif.blocks) {
    if (block.kind === 'app-drop') {
      const id = block.appId.replace(/\u0000+$/g, '').trim();
      let label = `Extensão de aplicação (${previewText(id, 16)})`;
      if (/^XMP/i.test(id)) label = 'XMP';
      else if (/^ICCRGBG/i.test(id)) label = 'Perfil de cor (ICC)';
      else if (/^C2PA/i.test(id)) label = 'JUMBF/C2PA';
      pushMeta(map, label);
    } else if (block.kind === 'ext-drop') {
      if (block.label === 0xfe) {
        const text = previewText(ascii(bytes, block.start + 2, Math.min(block.end - block.start - 2, 120)), 48);
        pushMeta(map, 'Comentário', text ? `"${text}"` : '');
      } else {
        pushMeta(map, `Extensão GIF (0x${block.label.toString(16).padStart(2, '0')})`);
      }
    }
  }
  if (gif.endPos < bytes.length) pushMeta(map, 'Dados anexados após o fim da imagem');
  const metadata = metaList(map);
  return {
    format: 'gif',
    label: 'GIF',
    mime: 'image/gif',
    width: gif.width,
    height: gif.height,
    orientation: 1,
    animated: gif.frames > 1,
    frames: gif.frames,
    loop: gif.loop,
    metadata,
    clean: metadata.length === 0,
  };
}

/** Remove comentários e extensões de aplicação que não sejam de animação (loop). */
export function stripGif(bytes) {
  const gif = parseGif(bytes);
  if (!gif.ended) throw new Error('GIF incompleto ou corrompido.');
  let prefixEnd = 13;
  if (bytes[10] & 0x80) prefixEnd += 3 * (1 << ((bytes[10] & 0x07) + 1));
  const parts = [bytes.subarray(0, prefixEnd)];
  for (const block of gif.blocks) {
    if (block.kind === 'trailer') {
      parts.push(Uint8Array.of(0x3b));
      break;
    }
    if (block.kind === 'app-drop' || block.kind === 'ext-drop') continue;
    parts.push(bytes.subarray(block.start, block.end));
  }
  return { bytes: concat(parts) };
}

/* ------------------------------------------------------------------ */
/* API pública                                                         */
/* ------------------------------------------------------------------ */

/**
 * Analisa uma imagem e lista os metadados encontrados.
 * @param {Uint8Array} bytes
 */
export function analyzeImage(bytes) {
  const kind = sniffFile(bytes);
  if (kind.kind !== 'image') throw new Error('Formato de imagem não suportado.');
  if (kind.format === 'jpeg') return analyzeJpeg(bytes);
  if (kind.format === 'png') return analyzePng(bytes);
  if (kind.format === 'webp') return analyzeWebp(bytes);
  if (kind.format === 'gif') return analyzeGif(bytes);
  throw new Error('Formato de imagem não suportado.');
}

/**
 * Remove os metadados de uma imagem.
 * @param {Uint8Array} bytes
 * @param {{fixOrientation?: boolean}} [options]
 */
export async function cleanImage(bytes, options = {}) {
  const fixOrientation = options.fixOrientation !== false;
  const kind = sniffFile(bytes);
  if (kind.kind !== 'image') throw new Error('Formato de imagem não suportado.');
  const analysis = analyzeImage(bytes);
  const warnings = [];
  const notes = [];
  const changes = analysis.metadata.map((m) => m.label);

  if (kind.format === 'jpeg') {
    const stripped = stripJpeg(bytes);
    let result = stripped.bytes;
    let width = analysis.width;
    let height = analysis.height;
    let orientationApplied = false;
    let perfect = null;
    const orientation = analysis.orientation || 1;
    if (orientation > 1) {
      if (fixOrientation) {
        try {
          const fixed = await transformJpeg(stripped.bytes, orientation);
          result = stripJpeg(fixed.data).bytes;
          width = fixed.width;
          height = fixed.height;
          orientationApplied = true;
          perfect = fixed.perfect;
          notes.push(
            perfect
              ? `Orientação EXIF ${orientation} aplicada sem perda, no domínio DCT.`
              : `Orientação EXIF ${orientation} aplicada sem perda. A foto não é múltipla do bloco MCU, então houve um ajuste mínimo de borda.`
          );
        } catch {
          warnings.push('Não foi possível corrigir a orientação desta foto. Os metadados foram removidos, mas ela pode aparecer girada em alguns visualizadores.');
        }
      } else {
        warnings.push('A orientação EXIF foi removida sem correção: a foto pode aparecer girada em alguns visualizadores.');
      }
    }
    return {
      bytes: result,
      outputFormat: 'jpeg',
      ext: 'jpg',
      mime: 'image/jpeg',
      label: 'JPEG',
      changes,
      notes,
      warnings,
      width,
      height,
      orientationApplied,
      perfect,
    };
  }

  if (kind.format === 'png') {
    return { bytes: stripPng(bytes).bytes, outputFormat: 'png', ext: 'png', mime: 'image/png', label: 'PNG', changes, notes, warnings, width: analysis.width, height: analysis.height };
  }

  if (kind.format === 'gif') {
    return {
      bytes: stripGif(bytes).bytes,
      outputFormat: 'gif',
      ext: 'gif',
      mime: 'image/gif',
      label: 'GIF',
      changes,
      notes,
      warnings,
      width: analysis.width,
      height: analysis.height,
      frames: analysis.frames,
    };
  }

  if (kind.format === 'webp') {
    const orientation = analysis.orientation || 1;
    if (orientation > 1 && fixOrientation) {
      if (analysis.animated) {
        warnings.push('O WebP animado tinha orientação EXIF, mas não foi girado para não perder a animação. Os metadados foram removidos; a imagem pode aparecer girada.');
      } else {
        try {
          const rotated = await rotateWebp(bytes, orientation);
          notes.push(`O WebP tinha orientação EXIF ${orientation} e foi girado; para manter o formato, a imagem foi regravada em WebP (qualidade 95%).`);
          return {
            bytes: stripWebp(rotated.bytes).bytes,
            outputFormat: 'webp',
            ext: 'webp',
            mime: 'image/webp',
            label: 'WebP',
            changes: [...changes, 'Rotação de WebP (regravado em WebP)'],
            notes,
            warnings,
            width: rotated.width,
            height: rotated.height,
            orientationApplied: true,
          };
        } catch {
          warnings.push('O WebP tinha orientação EXIF, mas não foi possível girá-lo. Os metadados foram removidos; a imagem pode aparecer girada.');
        }
      }
    } else if (orientation > 1) {
      warnings.push('A orientação EXIF do WebP foi removida sem correção: a imagem pode aparecer girada em alguns visualizadores.');
    }
    return {
      bytes: stripWebp(bytes).bytes,
      outputFormat: 'webp',
      ext: 'webp',
      mime: 'image/webp',
      label: 'WebP',
      changes,
      notes,
      warnings,
      width: analysis.width,
      height: analysis.height,
    };
  }

  throw new Error('Formato de imagem não suportado.');
}
