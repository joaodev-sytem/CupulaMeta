/*
 * Cúpula Meta — js/video.js
 * Limpeza de metadados de vídeos (MP4, MOV, M4V, WebM, MKV) por remux sem recodificação.
 * O motor local de vídeo é o FFmpeg compilado para WebAssembly (vendor/ffmpeg, licenças próprias).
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

import { crc32 } from './crc32.js';
import { asciiBytes as ascii } from './sniff.js';

export const VIDEO_LIMIT_BYTES = 500 * 1024 * 1024;

const u16be = (b, i) => (b[i] << 8) | b[i + 1];
const u32be = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;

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

function previewText(text, max = 48) {
  const clean = String(text).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

function decodeUtf8(bytes, start, end, max = 120) {
  const slice = bytes.subarray(start, Math.min(end, start + max));
  try {
    return new TextDecoder('utf-8', { fatal: false }).decode(slice);
  } catch {
    return ascii(bytes, start, Math.min(end - start, max));
  }
}

function pushMeta(map, label, detail) {
  const item = map.get(label) || { label, count: 0, detail: '' };
  item.count += 1;
  if (!item.detail && detail) item.detail = detail;
  map.set(label, item);
}

/* ================================================================== */
/* MP4 / MOV                                                           */
/* ================================================================== */

const MP4_CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'dinf', 'mvex', 'moof', 'traf', 'mfra']);

const ILST_LABELS = {
  '\u00a9nam': 'Título',
  '\u00a9ART': 'Artista',
  aART: 'Artista do álbum',
  '\u00a9alb': 'Álbum',
  '\u00a9cmt': 'Comentário',
  '\u00a9day': 'Data',
  '\u00a9too': 'Codificador',
  '\u00a9xyz': 'Localização (GPS)',
  '\u00a9gen': 'Gênero',
  gnre: 'Gênero',
  '\u00a9wrt': 'Compositor',
  '\u00a9grp': 'Agrupamento',
  '\u00a9lyr': 'Letra',
  desc: 'Descrição',
  ldes: 'Descrição longa',
  covr: 'Capa',
  trkn: 'Faixa',
  disk: 'Disco',
  tmpo: 'Andamento',
  cpil: 'Compilação',
  '\u00a9mak': 'Fabricante',
  '\u00a9mod': 'Modelo',
  '\u00a9swr': 'Software',
  '\u00a9enc': 'Codificador',
  '\u00a9prd': 'Produtor',
  '\u00a9dir': 'Diretor',
  '\u00a9src': 'Fonte',
  '\u00a9st3': 'Subtítulo',
  '\u00a9nrt': 'Narração',
  '\u00a9pub': 'Editora',
  '\u00a9con': 'Condutor',
  '\u00a9aut': 'Autor',
  '\u00a9com': 'Compositor',
};

const MP4_DROP_TYPES = new Set(['udta', 'meta', 'uuid', 'chpl', 'XMP_']);
const C2PA_UUID = 'd8fec3d61b0e483c92975828877ec481';
const XMP_UUID = 'be7acfcb97a942e89c71999491e3afac';

function mp4Boxes(bytes, start, end) {
  const boxes = [];
  let p = start;
  while (p + 8 <= end) {
    let size = u32be(bytes, p);
    const type = ascii(bytes, p + 4, 4);
    let header = 8;
    if (size === 1) {
      if (p + 16 > end) break;
      const view = new DataView(bytes.buffer, bytes.byteOffset + p, 16);
      size = Number(view.getBigUint64(8));
      header = 16;
    } else if (size === 0) {
      size = end - p;
    }
    if (size < header || p + size > end) break;
    boxes.push({ type, start: p, dataStart: p + header, end: p + size, size, header });
    p += size;
  }
  return boxes;
}

function mp4Children(bytes, box) {
  if (box.type === 'meta') return mp4Boxes(bytes, box.dataStart + 4, box.end);
  return mp4Boxes(bytes, box.dataStart, box.end);
}

function findBox(bytes, parent, type) {
  for (const box of mp4Children(bytes, parent)) {
    if (box.type === type) return box;
    if (MP4_CONTAINERS.has(box.type) || box.type === 'meta') {
      const found = findBox(bytes, box, type);
      if (found) return found;
    }
  }
  return null;
}

function keyLabel(key) {
  if (ILST_LABELS[key]) return ILST_LABELS[key];
  let readable = '';
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    readable += c >= 0x20 && c < 0x7f ? key[i] : `[${c.toString(16).padStart(2, '0')}]`;
  }
  return `Campo (${readable})`;
}

function ilstDetail(bytes, dataBox, key) {
  if (['covr', 'trkn', 'disk', 'tmpo', 'cpil', 'gnre'].includes(key)) return '';
  const start = dataBox.dataStart + 8;
  if (start >= dataBox.end) return '';
  const raw = bytes.subarray(start, dataBox.end);
  let printable = 0;
  for (let i = 0; i < Math.min(raw.length, 64); i++) if (raw[i] >= 0x20 || raw[i] === 0x0a || raw[i] === 0x0d || raw[i] === 0x09) printable++;
  if (printable < Math.min(raw.length, 64) * 0.8) return '';
  return previewText(decodeUtf8(bytes, start, dataBox.end, 120), 40);
}

function inspectUdta(bytes, udta, map, inTrack) {
  let found = false;
  const prefix = inTrack ? 'udta da faixa' : 'udta';
  for (const box of mp4Children(bytes, udta)) {
    if (box.type === 'meta') {
      let metaFound = false;
      for (const mb of mp4Children(bytes, box)) {
        if (mb.type !== 'ilst') continue;
        const items = mp4Children(bytes, mb);
        if (!items.length) {
          pushMeta(map, `${prefix}/meta/ilst (metadados)`);
          metaFound = true;
        }
        for (const item of items) {
          metaFound = true;
          const dataBox = mp4Children(bytes, item).find((x) => x.type === 'data');
          pushMeta(map, keyLabel(item.type), dataBox ? ilstDetail(bytes, dataBox, item.type) : '');
        }
      }
      if (!metaFound) pushMeta(map, `${prefix}/meta (metadados)`);
      found = true;
    } else if (box.type === 'chpl') {
      pushMeta(map, 'Capítulos (chpl)');
      found = true;
    } else if (box.type === 'uuid' || box.type === 'XMP_') {
      pushMeta(map, 'XMP/UUID');
      found = true;
    } else if (box.type !== 'free' && box.type !== 'skip') {
      pushMeta(map, keyLabel(box.type));
      found = true;
    }
  }
  if (!found) pushMeta(map, `${prefix} (vazio)`);
}

const VISUAL_ENTRIES = new Set(['avc1', 'avc3', 'hvc1', 'hev1', 'vp09', 'av01', 'mp4v', 'encv']);
const AUDIO_ENTRIES = new Set(['mp4a', 'alac', 'ac-3', 'ec-3', 'Opus', 'fLaC', 'sowt', 'twos', 'lpcm', 'enca', 'samr', 'sawb', 'ulaw', 'alaw', 'ima4']);

function hasNonZero(bytes, start, end) {
  for (let i = start; i < end; i++) if (bytes[i] !== 0) return true;
  return false;
}

function uuidLabel(bytes, box) {
  if (box.end - box.dataStart >= 16) {
    let hex = '';
    for (let i = 0; i < 16; i++) hex += bytes[box.dataStart + i].toString(16).padStart(2, '0');
    if (hex === C2PA_UUID) return 'JUMBF/C2PA (uuid)';
    if (hex === XMP_UUID) return 'XMP (uuid)';
  }
  return 'XMP/UUID';
}

/** Lista compressorname, vendor e SEI do hvcC presentes nas entradas de amostra. */
function inspectStsd(bytes, box, map) {
  let p = box.dataStart + 8;
  while (p + 8 <= box.end) {
    const size = u32be(bytes, p);
    const type = ascii(bytes, p + 4, 4);
    if (size < 8 || p + size > box.end) break;
    const body = p + 8;
    if (VISUAL_ENTRIES.has(type) && size > 86) {
      if (hasNonZero(bytes, body + 42, body + 74)) pushMeta(map, 'Nome do compressor (compressorname)');
      if (hasNonZero(bytes, body + 12, body + 16)) pushMeta(map, 'Identificador do fornecedor (vendor)');
      if (type === 'hvc1' || type === 'hev1') {
        for (const child of mp4Boxes(bytes, p + 86, p + size)) {
          if (child.type !== 'hvcC' || child.end - child.dataStart < 23) continue;
          const count = bytes[child.dataStart + 22];
          let pos = child.dataStart + 23;
          let sei = 0;
          for (let a = 0; a < count && pos + 3 <= child.end; a++) {
            const nalType = bytes[pos] & 0x3f;
            const num = u16be(bytes, pos + 1);
            pos += 3;
            for (let n = 0; n < num && pos + 2 <= child.end; n++) {
              const len = u16be(bytes, pos);
              pos += 2 + len;
            }
            if (nalType === 39 || nalType === 40) sei += 1;
          }
          if (sei > 0) pushMeta(map, 'SEI do codificador HEVC (hvcC)');
        }
      }
    } else if (AUDIO_ENTRIES.has(type) && size >= 24) {
      if (hasNonZero(bytes, body + 12, body + 16)) pushMeta(map, 'Identificador do fornecedor (vendor)');
    }
    p += size;
  }
}

/** Analisa metadados de um arquivo MP4/MOV/M4V. */
export function analyzeMp4(bytes) {
  const top = mp4Boxes(bytes, 0, bytes.length);
  const moov = top.find((b) => b.type === 'moov');
  if (!moov) throw new Error('MP4 inválido.');
  const map = new Map();
  const scan = (parent, inTrack) => {
    for (const box of mp4Children(bytes, parent)) {
      if (box.type === 'udta') inspectUdta(bytes, box, map, inTrack);
      else if (box.type === 'meta') pushMeta(map, inTrack ? 'meta da faixa' : 'meta (metadados)');
      else if (box.type === 'uuid' || box.type === 'XMP_') pushMeta(map, box.type === 'uuid' ? uuidLabel(bytes, box) : 'XMP');
      else if (box.type === 'chpl') pushMeta(map, 'Capítulos (chpl)');
      else if (box.type === 'stsd') inspectStsd(bytes, box, map);
      else if (MP4_CONTAINERS.has(box.type)) scan(box, inTrack || box.type === 'trak');
    }
  };
  for (const box of top) {
    if (box.type === 'udta') inspectUdta(bytes, box, map, false);
    else if (box.type === 'meta') pushMeta(map, 'meta (metadados)');
    else if (box.type === 'uuid' || box.type === 'XMP_') pushMeta(map, box.type === 'uuid' ? uuidLabel(bytes, box) : 'XMP');
    else if (box.type === 'chpl') pushMeta(map, 'Capítulos (chpl)');
  }
  scan(moov, false);
  const metadata = [...map.values()];
  return { format: 'mp4', metadata, clean: metadata.length === 0, codec: detectVideoCodec(bytes, 'mp4') };
}

function makeBox(type, parts) {
  let length = 8;
  for (const p of parts) length += p.length;
  const out = new Uint8Array(length);
  out[0] = (length >>> 24) & 0xff;
  out[1] = (length >>> 16) & 0xff;
  out[2] = (length >>> 8) & 0xff;
  out[3] = length & 0xff;
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  let pos = 8;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

function dropLabel(type, bytes, box) {
  if (type === 'udta') return 'udta (metadados QuickTime)';
  if (type === 'meta') return 'meta (metadados)';
  if (type === 'uuid') return bytes && box ? uuidLabel(bytes, box) : 'XMP/UUID';
  if (type === 'chpl') return 'Capítulos (chpl)';
  return 'XMP';
}

/**
 * Remove arrays de SEI (NAL types 39 e 40) do hvcC (HEVC) sem tocar nas demais arrays.
 * Retorna os bytes da caixa hvcC (com cabeçalho) e quantas arrays foram removidas.
 */
function cleanHvcC(boxBytes) {
  if (boxBytes.length < 8 + 23) return { box: boxBytes, dropped: 0 };
  const payload = boxBytes.subarray(8);
  const arraysStart = 23;
  const count = payload[22];
  const kept = [];
  let pos = arraysStart;
  let dropped = 0;
  for (let a = 0; a < count; a++) {
    if (pos + 3 > payload.length) break;
    const header = payload[pos];
    const num = u16be(payload, pos + 1);
    const arrayStart = pos;
    pos += 3;
    for (let n = 0; n < num; n++) {
      if (pos + 2 > payload.length) {
        pos = payload.length;
        break;
      }
      const len = u16be(payload, pos);
      pos += 2 + len;
    }
    if (pos > payload.length) pos = payload.length;
    const nalType = header & 0x3f;
    if (nalType === 39 || nalType === 40) dropped += 1;
    else kept.push(payload.subarray(arrayStart, pos));
  }
  if (dropped === 0) return { box: boxBytes, dropped: 0 };
  const head = payload.subarray(0, 22);
  const newPayload = concat([head, Uint8Array.of(kept.length), ...kept]);
  return { box: makeBox('hvcC', [newPayload]), dropped };
}

function rewriteStsd(bytes, box, removed) {
  if (box.end - box.dataStart < 8) return bytes.subarray(box.start, box.end);
  const parts = [bytes.subarray(box.dataStart, box.dataStart + 8)];
  let p = box.dataStart + 8;
  while (p + 8 <= box.end) {
    const size = u32be(bytes, p);
    const type = ascii(bytes, p + 4, 4);
    if (size < 8 || p + size > box.end) {
      parts.push(bytes.subarray(p, box.end));
      break;
    }
    // Entrada visual: 8 bytes de cabeçalho + 78 bytes fixos (inclui vendor em 12..16 e compressorname em 42..74).
    if (VISUAL_ENTRIES.has(type) && size > 86) {
      const header = Uint8Array.from(bytes.subarray(p + 8, p + 86));
      const samples = [];
      let changed = false;
      if (hasNonZero(header, 12, 16)) {
        header.fill(0, 12, 16);
        changed = true;
        removed.add('Identificador do fornecedor (vendor)');
      }
      let nameDirty = false;
      for (let i = 42; i < 74; i++) {
        if (header[i] !== 0) {
          nameDirty = true;
          break;
        }
      }
      if (nameDirty) {
        header.fill(0, 42, 74);
        changed = true;
        removed.add('Nome do compressor (compressorname)');
      }
      if (type === 'hvc1' || type === 'hev1') {
        for (const child of mp4Boxes(bytes, p + 86, p + size)) {
          if (child.type === 'hvcC') {
            const cleaned = cleanHvcC(bytes.subarray(child.start, child.end));
            if (cleaned.dropped > 0) {
              changed = true;
              removed.add('SEI do codificador HEVC (hvcC)');
            }
            samples.push(cleaned.box);
          } else {
            samples.push(bytes.subarray(child.start, child.end));
          }
        }
      } else {
        samples.push(bytes.subarray(p + 86, p + size));
      }
      if (changed) parts.push(makeBox(type, [header, ...samples]));
      else parts.push(bytes.subarray(p, p + size));
    } else if (AUDIO_ENTRIES.has(type) && size >= 24) {
      // Entrada de áudio: vendor também fica nos bytes 12..16 do corpo.
      if (hasNonZero(bytes, p + 8 + 12, p + 8 + 16)) {
        const entry = Uint8Array.from(bytes.subarray(p, p + size));
        entry.fill(0, 8 + 12, 8 + 16);
        removed.add('Identificador do fornecedor (vendor)');
        parts.push(entry);
      } else {
        parts.push(bytes.subarray(p, p + size));
      }
    } else {
      parts.push(bytes.subarray(p, p + size));
    }
    p += size;
  }
  return makeBox('stsd', parts);
}

function rewriteTree(bytes, box, removed) {
  if (MP4_DROP_TYPES.has(box.type)) {
    removed.add(dropLabel(box.type, bytes, box));
    return null;
  }
  if (box.type === 'stsd') return rewriteStsd(bytes, box, removed);
  if (MP4_CONTAINERS.has(box.type)) {
    const parts = [];
    for (const child of mp4Children(bytes, box)) {
      const rewritten = rewriteTree(bytes, child, removed);
      if (rewritten) parts.push(rewritten);
    }
    return makeBox(box.type, parts);
  }
  return bytes.subarray(box.start, box.end);
}

function rewriteMoov(bytes, moov, removed) {
  return rewriteTree(bytes, moov, removed);
}

function patchChunkOffsets(out, start, end, delta) {
  if (delta === 0) return;
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  for (const box of mp4Boxes(out, start, end)) {
    if (box.type === 'stco') {
      const count = u32be(out, box.dataStart + 4);
      for (let i = 0; i < count; i++) {
        const off = box.dataStart + 8 + i * 4;
        if (off + 4 > box.end) break;
        const value = u32be(out, off) + delta;
        if (value < 0 || value > 0xffffffff) continue;
        out[off] = (value >>> 24) & 0xff;
        out[off + 1] = (value >>> 16) & 0xff;
        out[off + 2] = (value >>> 8) & 0xff;
        out[off + 3] = value & 0xff;
      }
    } else if (box.type === 'co64') {
      const count = u32be(out, box.dataStart + 4);
      for (let i = 0; i < count; i++) {
        const off = box.dataStart + 8 + i * 8;
        if (off + 8 > box.end) break;
        const value = view.getBigUint64(off) + BigInt(delta);
        if (value < 0n) continue;
        view.setBigUint64(off, value);
      }
    } else if (MP4_CONTAINERS.has(box.type)) {
      patchChunkOffsets(out, box.dataStart, box.end, delta);
    }
  }
}

function zeroAacIdent(out, moovStart, moovEnd) {
  const moov = { type: 'moov', start: moovStart, dataStart: moovStart + 8, end: moovEnd };
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  for (const trak of mp4Children(out, moov)) {
    if (trak.type !== 'trak') continue;
    const mdia = mp4Children(out, trak).find((b) => b.type === 'mdia');
    if (!mdia) continue;
    const hdlr = mp4Children(out, mdia).find((b) => b.type === 'hdlr');
    if (!hdlr || hdlr.dataStart + 12 > hdlr.end || ascii(out, hdlr.dataStart + 8, 4) !== 'soun') continue;
    const stsd = findBox(out, mdia, 'stsd');
    const stsz = findBox(out, mdia, 'stsz');
    const stco = findBox(out, mdia, 'stco');
    const co64 = findBox(out, mdia, 'co64');
    if (!stsd || !stsz) continue;
    if (stsd.dataStart + 16 > stsd.end || ascii(out, stsd.dataStart + 12, 4) !== 'mp4a') continue;
    const count = u32be(out, stsz.dataStart + 8);
    const fixed = u32be(out, stsz.dataStart + 4);
    const firstSize = fixed || (count > 0 ? u32be(out, stsz.dataStart + 12) : 0);
    let firstOffset = -1;
    if (stco && stco.dataStart + 12 <= stco.end) firstOffset = u32be(out, stco.dataStart + 8);
    else if (co64 && co64.dataStart + 16 <= co64.end) firstOffset = Number(view.getBigUint64(co64.dataStart + 8));
    if (firstSize < 16 || firstOffset < 0 || firstOffset + firstSize > out.length) continue;
    if (out[firstOffset] !== 0xdc || out[firstOffset + 1] !== 0x00) continue;
    const limit = Math.min(firstSize, 64);
    for (const token of ['Lavc', 'Lavf']) {
      for (let i = 2; i + token.length <= limit; i++) {
        let match = true;
        for (let k = 0; k < token.length; k++) {
          if (out[firstOffset + i + k] !== token.charCodeAt(k)) {
            match = false;
            break;
          }
        }
        if (!match) continue;
        let j = i + token.length;
        while (j < firstSize && out[firstOffset + j] >= 0x20 && out[firstOffset + j] <= 0x7e && j - i < 40) j++;
        out.fill(0, firstOffset + i, firstOffset + j);
        return true;
      }
    }
  }
  return false;
}

/**
 * Pós-processa o MP4/MOV remuxado: remove udta/meta/uuid/chpl, ajusta stco/co64
 * e apaga o marcador técnico "Lavc…" do primeiro quadro AAC, quando presente.
 */
export function postProcessMp4(bytes) {
  const top = mp4Boxes(bytes, 0, bytes.length);
  const moov = top.find((b) => b.type === 'moov');
  const oldMdat = top.find((b) => b.type === 'mdat');
  if (!moov || !oldMdat) throw new Error('MP4 inválido.');
  const removed = new Set();
  const newMoov = rewriteMoov(bytes, moov, removed);

  const parts = [];
  let pos = 0;
  let newMdatStart = -1;
  let newMoovStart = -1;
  for (const box of top) {
    if (MP4_DROP_TYPES.has(box.type)) {
      removed.add(dropLabel(box.type, bytes, box));
      continue;
    }
    if (box.type === 'moov') {
      newMoovStart = pos;
      parts.push(newMoov);
      pos += newMoov.length;
    } else {
      if (box.type === 'mdat' && newMdatStart < 0) newMdatStart = pos + box.header;
      parts.push(bytes.subarray(box.start, box.end));
      pos += box.size;
    }
  }
  const out = concat(parts);
  const delta = newMdatStart - oldMdat.dataStart;
  if (newMoovStart >= 0) {
    patchChunkOffsets(out, newMoovStart + 8, newMoovStart + newMoov.length, delta);
    if (zeroAacIdent(out, newMoovStart, newMoovStart + newMoov.length)) removed.add('Marcador técnico do codificador AAC');
  }
  return { bytes: out, changes: [...removed] };
}

/* ================================================================== */
/* EBML (WebM / MKV)                                                   */
/* ================================================================== */

const EBML = {
  Header: 0x1a45dfa3,
  Segment: 0x18538067,
  Info: 0x1549a966,
  Tracks: 0x1654ae6b,
  TrackEntry: 0xae,
  TrackType: 0x83,
  CodecID: 0x86,
  Tags: 0x1254c367,
  Tag: 0x7373,
  SimpleTag: 0x67c8,
  TagName: 0x45a3,
  TagString: 0x4487,
  TagBinary: 0x4485,
  Chapters: 0x1043a770,
  Attachments: 0x1941a469,
  Void: 0xec,
  CRC: 0xbf,
  CRC32: 0x6c,
};

const EBML_INFO_DROP = new Map([
  [0x4d80, 'Aplicativo de mixagem (encoder)'],
  [0x5741, 'Aplicativo de escrita (encoder)'],
  [0x7ba9, 'Título'],
  [0x4461, 'Data de criação'],
  [0x73a4, 'ID do segmento'],
  [0x7384, 'Nome do segmento'],
  [0x3cb923, 'ID do segmento anterior'],
  [0x3c83ab, 'Nome do segmento anterior'],
  [0x3eb923, 'ID do próximo segmento'],
  [0x3e83bb, 'Nome do próximo segmento'],
  [0x6924, 'Tradução de capítulos'],
]);

function readVint(bytes, pos, keepMarker) {
  if (pos >= bytes.length) return null;
  const first = bytes[pos];
  if (first === 0) return null;
  let len = 1;
  let mask = 0x80;
  while (!(first & mask)) {
    len++;
    mask >>= 1;
  }
  if (pos + len > bytes.length) return null;
  let value = keepMarker ? first : first & (mask - 1);
  let unknown = !keepMarker && (first & (mask - 1)) === mask - 1;
  for (let i = 1; i < len; i++) {
    value = value * 256 + bytes[pos + i];
    if (bytes[pos + i] !== 0xff) unknown = false;
  }
  return { len, value, unknown };
}

function encodeVint(value, length) {
  const out = new Uint8Array(length);
  let v = value;
  for (let i = length - 1; i >= 0; i--) {
    out[i] = v & 0xff;
    v = Math.floor(v / 256);
  }
  out[0] |= 0x80 >> (length - 1);
  return out;
}

function readElements(bytes, start, end) {
  const out = [];
  let p = start;
  while (p < end) {
    const id = readVint(bytes, p, true);
    if (!id) break;
    const size = readVint(bytes, p + id.len, false);
    if (!size) break;
    const dataStart = p + id.len + size.len;
    const dataEnd = size.unknown ? end : dataStart + size.value;
    if (dataEnd > end || dataStart > end) break;
    out.push({ id: id.value, start: p, dataStart, dataEnd, end: dataEnd, headerLen: id.len + size.len });
    if (size.unknown) break;
    p = dataEnd;
  }
  return out;
}

function makeVoid(totalLength) {
  if (totalLength < 2) return new Uint8Array(0);
  let k = 1;
  while (k < 8 && totalLength - 1 - k >= Math.pow(2, 7 * k) - 1) k++;
  const payload = totalLength - 1 - k;
  if (payload < 0) return new Uint8Array(0);
  const out = new Uint8Array(totalLength);
  out[0] = EBML.Void;
  out.set(encodeVint(payload, k), 1);
  return out;
}

function ebmlSegment(bytes) {
  const header = readVint(bytes, 0, true);
  if (!header || header.value !== EBML.Header) return null;
  const headerSize = readVint(bytes, header.len, false);
  if (!headerSize) return null;
  let p = header.len + headerSize.len + (headerSize.unknown ? 0 : headerSize.value);
  const segId = readVint(bytes, p, true);
  if (!segId || segId.value !== EBML.Segment) return null;
  const segSize = readVint(bytes, p + segId.len, false);
  if (!segSize) return null;
  const dataStart = p + segId.len + segSize.len;
  const dataEnd = segSize.unknown ? bytes.length : Math.min(bytes.length, dataStart + segSize.value);
  return { start: p, dataStart, dataEnd, end: dataEnd };
}

function rebuildInfo(bytes, info) {
  const children = readElements(bytes, info.dataStart, info.dataEnd);
  const hasCrc = children.length > 0 && children[0].id === EBML.CRC;
  const kept = [];
  const removed = [];
  for (const child of children) {
    if (child.id === EBML.CRC) continue;
    if (EBML_INFO_DROP.has(child.id)) removed.push(child);
    else kept.push(bytes.subarray(child.start, child.end));
  }
  if (!removed.length) return { bytes: bytes.subarray(info.start, info.end), changes: [] };
  const total = info.end - info.start;
  const crcLen = hasCrc ? 6 : 0;
  let keptLen = 0;
  for (const k of kept) keptLen += k.length;
  const padLen = total - info.headerLen - crcLen - keptLen;
  if (padLen < 0) return { bytes: bytes.subarray(info.start, info.end), changes: [] };
  const header = bytes.subarray(info.start, info.dataStart);
  const bodyParts = [];
  if (hasCrc) bodyParts.push(new Uint8Array([EBML.CRC, 0x84, 0, 0, 0, 0]));
  bodyParts.push(...kept);
  if (padLen >= 2) bodyParts.push(makeVoid(padLen));
  else if (padLen === 1) return { bytes: bytes.subarray(info.start, info.end), changes: [] };
  const body = concat(bodyParts);
  if (hasCrc) {
    const crc = crc32(body, 6, body.length);
    body[2] = crc & 0xff;
    body[3] = (crc >>> 8) & 0xff;
    body[4] = (crc >>> 16) & 0xff;
    body[5] = (crc >>> 24) & 0xff;
  }
  return { bytes: concat([header, body]), changes: removed.map((c) => EBML_INFO_DROP.get(c.id)) };
}

const EBML_CLUSTER = 0x1f43b675;
const EBML_TRACK_NUMBER = 0xd7;
const EBML_SIMPLE_BLOCK = 0xa3;
const EBML_BLOCK_GROUP = 0xa0;
const EBML_BLOCK = 0xa1;

/** Lê um inteiro EBML sem sinal (1 a 8 bytes, big-endian). */
function readUint(bytes, start, end) {
  let value = 0;
  for (let i = start; i < end && i < start + 8; i++) value = value * 256 + bytes[i];
  return value;
}

/** Números das faixas de áudio AAC declaradas em Tracks. */
function aacTrackNumbers(bytes, seg) {
  const numbers = new Set();
  const tracks = readElements(bytes, seg.dataStart, seg.dataEnd).find((c) => c.id === EBML.Tracks);
  if (!tracks) return numbers;
  for (const entry of readElements(bytes, tracks.dataStart, tracks.dataEnd)) {
    if (entry.id !== EBML.TrackEntry) continue;
    let number = 0;
    let codec = '';
    for (const c of readElements(bytes, entry.dataStart, entry.dataEnd)) {
      if (c.id === EBML_TRACK_NUMBER) number = readUint(bytes, c.dataStart, c.dataEnd);
      else if (c.id === EBML.CodecID) codec = ascii(bytes, c.dataStart, c.dataEnd - c.dataStart);
    }
    if (number > 0 && codec === 'A_AAC') numbers.add(number);
  }
  return numbers;
}

/**
 * O codificador AAC do FFmpeg grava um bloco de preenchimento com a assinatura
 * "Lavc…" (ou "Lavf…") no primeiro quadro de cada faixa AAC. Zera essa assinatura
 * apenas dentro dos quadros de faixas AAC, sem tocar nos dados de vídeo/áudio.
 */
function scrubAacFiller(out, seg) {
  const aac = aacTrackNumbers(out, seg);
  if (!aac.size) return false;
  let touched = false;
  for (const cluster of readElements(out, seg.dataStart, seg.dataEnd)) {
    if (cluster.id !== EBML_CLUSTER) continue;
    let dirty = false;
    for (const el of readElements(out, cluster.dataStart, cluster.dataEnd)) {
      let block = null;
      if (el.id === EBML_SIMPLE_BLOCK) block = el;
      else if (el.id === EBML_BLOCK_GROUP) {
        block = readElements(out, el.dataStart, el.dataEnd).find((x) => x.id === EBML_BLOCK) || null;
      }
      if (!block) continue;
      const tn = readVint(out, block.dataStart, false);
      if (!tn || !aac.has(tn.value)) continue;
      const frameStart = block.dataStart + tn.len + 3;
      if (frameStart >= block.dataEnd) continue;
      for (let i = frameStart; i + 4 <= block.dataEnd; i++) {
        const b0 = out[i];
        if (b0 !== 0x4c || out[i + 1] !== 0x61 || out[i + 2] !== 0x76) continue;
        const b3 = out[i + 3];
        if (b3 !== 0x63 && b3 !== 0x66) continue;
        // Assinatura "Lavc"/"Lavf" seguida de dígitos/pontos (ex.: "Lavc63.1.102").
        let j = i + 4;
        while (j < block.dataEnd && j - i < 40) {
          const c = out[j];
          if ((c >= 0x30 && c <= 0x39) || c === 0x2e) j++;
          else break;
        }
        if (j === i + 4) continue;
        out.fill(0, i, j);
        dirty = true;
        touched = true;
        i = j - 1;
      }
    }
    if (dirty) recalcCrcAt(out, cluster);
  }
  return touched;
}

/** Recalcula o CRC-32 (little-endian) do elemento master, se ele tiver CRC como primeiro filho. */
function recalcCrcAt(out, parent) {
  const first = readElements(out, parent.dataStart, parent.dataEnd)[0];
  if (!first || first.id !== EBML.CRC || first.dataEnd - first.dataStart !== 4) return;
  const crc = crc32(out, first.end, parent.dataEnd);
  out[first.dataStart] = crc & 0xff;
  out[first.dataStart + 1] = (crc >>> 8) & 0xff;
  out[first.dataStart + 2] = (crc >>> 16) & 0xff;
  out[first.dataStart + 3] = (crc >>> 24) & 0xff;
}

/**
 * Pós-processa WebM/MKV: limpa o elemento Info (encoder, título, datas, IDs),
 * transforma Tags/Capítulos/Anexos em Void e zera a assinatura do codificador AAC
 * nos quadros de áudio, sem mover nenhum byte do restante do arquivo.
 */
export function postProcessEbml(bytes) {
  const seg = ebmlSegment(bytes);
  if (!seg) throw new Error('EBML inválido.');
  const children = readElements(bytes, seg.dataStart, seg.dataEnd);
  const parts = [bytes.subarray(0, seg.dataStart)];
  const changes = new Set();
  for (const child of children) {
    const raw = bytes.subarray(child.start, child.end);
    if (child.id === EBML.Info) {
      const rebuilt = rebuildInfo(bytes, child);
      if (rebuilt.bytes.length !== raw.length) {
        parts.push(raw);
      } else {
        parts.push(rebuilt.bytes);
        rebuilt.changes.forEach((c) => changes.add(c));
      }
    } else if (child.id === EBML.Tags || child.id === EBML.Chapters || child.id === EBML.Attachments) {
      parts.push(makeVoid(raw.length));
      changes.add(child.id === EBML.Tags ? 'Tags (tags por faixa)' : child.id === EBML.Chapters ? 'Capítulos' : 'Anexos');
    } else {
      parts.push(raw);
    }
  }
  parts.push(bytes.subarray(seg.dataEnd));
  const out = concat(parts);
  if (scrubAacFiller(out, seg)) changes.add('Marcador técnico do codificador AAC');
  // Se o Segment tiver um CRC-32 próprio, ele cobre Info/Cluster e precisa ser refeito.
  recalcCrcAt(out, seg);
  return { bytes: out, changes: [...changes] };
}

function inspectEbmlTags(bytes, tags, map) {
  let flagged = false;
  const collect = (node) => {
    const nameEl = node.children.find((c) => c.id === EBML.TagName);
    const strEl = node.children.find((c) => c.id === EBML.TagString);
    const binEl = node.children.find((c) => c.id === EBML.TagBinary);
    const name = nameEl ? decodeUtf8(bytes, nameEl.dataStart, nameEl.dataEnd, 60).replace(/\u0000+$/g, '') : '';
    if (name.toUpperCase() === 'DURATION' && !binEl) return;
    if (!name && !strEl && !binEl) return;
    flagged = true;
    const value = strEl ? previewText(decodeUtf8(bytes, strEl.dataStart, strEl.dataEnd, 120), 40) : binEl ? '(binário)' : '';
    pushMeta(map, 'Tags', name ? `${previewText(name, 24)}${value ? `: ${value}` : ''}` : value);
  };
  for (const tag of readElements(bytes, tags.dataStart, tags.dataEnd)) {
    if (tag.id === EBML.CRC) continue;
    if (tag.id === EBML.Tag) {
      for (const child of readElements(bytes, tag.dataStart, tag.dataEnd)) {
        if (child.id !== EBML.SimpleTag) continue;
        const inner = readElements(bytes, child.dataStart, child.dataEnd);
        collect({ children: inner });
        for (const nested of inner) {
          if (nested.id === EBML.SimpleTag) collect({ children: readElements(bytes, nested.dataStart, nested.dataEnd) });
        }
      }
    }
  }
  if (!flagged) {
    // Tags presentes, mas só com estatísticas DURATION: não é metadado pessoal.
  }
}

/** Analisa metadados de um arquivo WebM/MKV. */
export function analyzeEbml(bytes, format = 'mkv') {
  const seg = ebmlSegment(bytes);
  if (!seg) throw new Error('EBML inválido.');
  const map = new Map();
  const children = readElements(bytes, seg.dataStart, seg.dataEnd);
  for (const child of children) {
    if (child.id === EBML.Info) {
      for (const el of readElements(bytes, child.dataStart, child.dataEnd)) {
        const label = EBML_INFO_DROP.get(el.id);
        if (!label) continue;
        let detail = '';
        if ([0x4d80, 0x5741, 0x7ba9, 0x7384, 0x3c83ab, 0x3e83bb].includes(el.id)) {
          detail = previewText(decodeUtf8(bytes, el.dataStart, el.dataEnd, 80).replace(/\u0000+$/g, ''), 40);
        }
        pushMeta(map, label, detail);
      }
    } else if (child.id === EBML.Tags) {
      inspectEbmlTags(bytes, child, map);
    } else if (child.id === EBML.Chapters) {
      pushMeta(map, 'Capítulos');
    } else if (child.id === EBML.Attachments) {
      pushMeta(map, 'Anexos');
    }
  }
  const metadata = [...map.values()];
  return { format, metadata, clean: metadata.length === 0, codec: ebmlVideoCodec(bytes, seg) };
}

function ebmlVideoCodec(bytes, seg) {
  if (!seg) return 'unknown';
  const children = readElements(bytes, seg.dataStart, seg.dataEnd);
  const tracks = children.find((c) => c.id === EBML.Tracks);
  if (!tracks) return 'unknown';
  for (const entry of readElements(bytes, tracks.dataStart, tracks.dataEnd)) {
    if (entry.id !== EBML.TrackEntry) continue;
    let type = 0;
    let codecId = '';
    for (const c of readElements(bytes, entry.dataStart, entry.dataEnd)) {
      if (c.id === EBML.TrackType) type = bytes[c.dataStart];
      else if (c.id === EBML.CodecID) codecId = ascii(bytes, c.dataStart, c.dataEnd - c.dataStart);
    }
    if (type !== 1) continue;
    if (codecId === 'V_MPEG4/ISO/AVC') return 'h264';
    if (codecId === 'V_MPEGH/ISO/HEVC') return 'hevc';
    if (codecId === 'V_VP9') return 'vp9';
    if (codecId === 'V_VP8') return 'vp8';
    if (codecId === 'V_AV1') return 'av1';
    return 'unknown';
  }
  return 'unknown';
}

/* ================================================================== */
/* Detecção de codec e análise unificada                               */
/* ================================================================== */

export function detectVideoCodec(bytes, format) {
  if (format === 'webm' || format === 'mkv') return ebmlVideoCodec(bytes, ebmlSegment(bytes));
  const top = mp4Boxes(bytes, 0, bytes.length);
  const moov = top.find((b) => b.type === 'moov');
  if (!moov) return 'unknown';
  const stsd = findBox(bytes, moov, 'stsd');
  if (stsd && stsd.dataStart + 16 <= stsd.end) {
    const entry = ascii(bytes, stsd.dataStart + 12, 4);
    const table = { avc1: 'h264', avc3: 'h264', hvc1: 'hevc', hev1: 'hevc', vp09: 'vp9', av01: 'av1', mp4v: 'mpeg4' };
    if (table[entry]) return table[entry];
  }
  return 'unknown';
}

/** Analisa um vídeo (MP4/MOV/M4V/WebM/MKV). */
export function analyzeVideo(bytes, format) {
  if (format === 'webm' || format === 'mkv') return analyzeEbml(bytes, format);
  return analyzeMp4(bytes);
}

/* ================================================================== */
/* Motor local de vídeo (FFmpeg.wasm) — carregado só quando necessário */
/* ================================================================== */

const FFMPEG_BASE = new URL('../vendor/ffmpeg/', import.meta.url);
const MIME_BY_EXT = { mp4: 'video/mp4', m4v: 'video/x-m4v', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska' };
const LABEL_BY_EXT = { mp4: 'MP4', m4v: 'M4V', mov: 'MOV', webm: 'WebM', mkv: 'MKV' };
const OUT_EXT = { mp4: 'mp4', m4v: 'm4v', mov: 'mov', webm: 'webm', mkv: 'mkv' };
// M4V compartilha o contêiner MP4; o temporário do FFmpeg usa sempre o contêiner.
const CONTAINER_EXT = { mp4: 'mp4', m4v: 'mp4', mov: 'mov', webm: 'webm', mkv: 'mkv' };
const INPUT_EXT = { mp4: 'mp4', m4v: 'mp4', mov: 'mov', webm: 'webm', mkv: 'mkv' };

let ffmpegInstance = null;
let ffmpegLoadPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-cupula-ffmpeg]');
    if (existing) {
      if (window.FFmpegWASM) return resolve();
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('script')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.dataset.cupulaFfmpeg = '1';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('script'));
    document.head.appendChild(script);
  });
}

/** Carrega o motor de vídeo (script + wasm ~35 MB) uma única vez. */
export function preloadVideoEngine(onStatus) {
  if (ffmpegInstance && ffmpegInstance.loaded) return Promise.resolve(ffmpegInstance);
  if (!ffmpegLoadPromise) {
    ffmpegLoadPromise = (async () => {
      onStatus?.('Carregando o motor local de vídeo (uma vez por sessão)…');
      await loadScript(new URL('ffmpeg.js', FFMPEG_BASE).href);
      if (!window.FFmpegWASM || !window.FFmpegWASM.FFmpeg) throw new Error('engine');
      const ffmpeg = new window.FFmpegWASM.FFmpeg();
      await ffmpeg.load({
        coreURL: new URL('ffmpeg-core.js', FFMPEG_BASE).href,
        wasmURL: new URL('ffmpeg-core.wasm', FFMPEG_BASE).href,
      });
      ffmpegInstance = ffmpeg;
      return ffmpeg;
    })().catch((err) => {
      ffmpegLoadPromise = null;
      throw err;
    });
  }
  return ffmpegLoadPromise;
}

/**
 * Limpa um vídeo: remux sem recodificação + pós-processamento do contêiner.
 * @param {Uint8Array} bytes
 * @param {string} format mp4 | m4v | mov | webm | mkv
 * @param {{onStatus?: (text: string) => void, onProgress?: (ratio: number) => void}} [hooks]
 */
export async function cleanVideo(bytes, format, hooks = {}) {
  const { onStatus, onProgress } = hooks;
  const inputExt = INPUT_EXT[format] || 'mp4';
  const resultExt = OUT_EXT[format] || 'mp4';
  const outExt = CONTAINER_EXT[format] || 'mp4';
  const ffmpeg = await preloadVideoEngine(onStatus);
  const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
  const inName = `entrada_${stamp}.${inputExt}`;
  const outName = `saida_${stamp}.${outExt}`;
  const codec = detectVideoCodec(bytes, format);
  const notes = [];
  const warnings = [];
  const logs = [];

  const baseArgs = ['-hide_banner', '-loglevel', 'error', '-y', '-i', inName, '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-map_metadata:s', '-1', '-map_chapters', '-1', '-c', 'copy'];
  const tailArgs = ['-fflags', '+bitexact'];
  if (outExt === 'mp4' || outExt === 'mov') tailArgs.push('-movflags', '+faststart');
  else if (outExt === 'webm') tailArgs.push('-f', 'webm');
  else if (outExt === 'mkv') tailArgs.push('-f', 'matroska');
  tailArgs.push(outName);

  let bsf = null;
  if (codec === 'h264') bsf = 'filter_units=remove_types=6';
  else if (codec === 'hevc') bsf = 'filter_units=remove_types=39|40';

  const onLog = (line) => {
    logs.push(String(line));
    if (logs.length > 12) logs.shift();
  };
  const onProg = (event) => {
    const ratio = event && typeof event.progress === 'number' ? event.progress : 0;
    if (Number.isFinite(ratio)) onProgress?.(Math.max(0, Math.min(1, ratio)));
  };

  ffmpeg.on('log', onLog);
  ffmpeg.on('progress', onProg);
  try {
    onStatus?.('Preparando o vídeo na memória…');
    await ffmpeg.writeFile(inName, bytes, { transfer: false });
    onStatus?.('Removendo metadados sem recodificar…');
    let code = await ffmpeg.exec([...baseArgs, ...(bsf ? ['-bsf:v', bsf] : []), ...tailArgs]);
    if (code !== 0 && bsf) {
      // Motor sem o filtro de unidades: tenta de novo sem o filtro de SEI.
      try {
        await ffmpeg.deleteFile(outName);
      } catch {
        /* arquivo pode não existir */
      }
      code = await ffmpeg.exec([...baseArgs, ...tailArgs]);
      if (code === 0) {
        notes.push('O filtro de SEI não está disponível neste motor; o marcador de codificador dentro do fluxo de vídeo pode permanecer.');
      }
    }
    if (code !== 0) {
      if (code === 1 && /not found|Unknown|Invalid|unsupported|Error/i.test(logs.join(' '))) {
        throw new Error('video-unsupported');
      }
      throw new Error('video-failed');
    }
    onStatus?.('Selando o contêiner…');
    const raw = await ffmpeg.readFile(outName);
    const rawBytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
    let result;
    let changes;
    if (outExt === 'mp4' || outExt === 'mov') {
      const pp = postProcessMp4(rawBytes);
      result = pp.bytes;
      changes = pp.changes;
    } else {
      const pp = postProcessEbml(rawBytes);
      result = pp.bytes;
      changes = pp.changes;
    }
    return {
      bytes: result,
      ext: resultExt,
      outputFormat: resultExt,
      mime: MIME_BY_EXT[resultExt] || 'application/octet-stream',
      label: LABEL_BY_EXT[resultExt] || resultExt.toUpperCase(),
      changes,
      notes,
      warnings,
    };
  } finally {
    ffmpeg.off('log', onLog);
    ffmpeg.off('progress', onProg);
    try {
      await ffmpeg.deleteFile(inName);
    } catch {
      /* ignora */
    }
    try {
      await ffmpeg.deleteFile(outName);
    } catch {
      /* ignora */
    }
  }
}
