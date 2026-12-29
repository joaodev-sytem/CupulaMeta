/*
 * Cúpula Meta — js/sniff.js
 * Reconhecimento de formato pela assinatura real do arquivo (não pelo nome).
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

function ascii(bytes, start, length) {
  let out = '';
  const end = Math.min(bytes.length, start + length);
  for (let i = start; i < end; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

function extensionOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(String(name || ''));
  return m ? m[1].toLowerCase() : '';
}

const IMAGE_MAGIC = [
  { format: 'jpeg', ext: 'jpg', mime: 'image/jpeg', label: 'JPEG', test: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { format: 'png', ext: 'png', mime: 'image/png', label: 'PNG', test: (b) => b.length > 8 && b[0] === 0x89 && ascii(b, 1, 3) === 'PNG' && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a },
  { format: 'gif', ext: 'gif', mime: 'image/gif', label: 'GIF', test: (b) => b.length > 6 && (ascii(b, 0, 6) === 'GIF87a' || ascii(b, 0, 6) === 'GIF89a') },
  { format: 'webp', ext: 'webp', mime: 'image/webp', label: 'WebP', test: (b) => b.length > 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP' },
];

const VIDEO_META = {
  mp4: { format: 'mp4', ext: 'mp4', mime: 'video/mp4', label: 'MP4' },
  m4v: { format: 'm4v', ext: 'm4v', mime: 'video/x-m4v', label: 'M4V' },
  mov: { format: 'mov', ext: 'mov', mime: 'video/quicktime', label: 'MOV' },
  webm: { format: 'webm', ext: 'webm', mime: 'video/webm', label: 'WebM' },
  mkv: { format: 'mkv', ext: 'mkv', mime: 'video/x-matroska', label: 'MKV' },
};

function unsupported(label, reason) {
  return { kind: 'unsupported', label, reason };
}

/**
 * Identifica o arquivo.
 * @param {Uint8Array} bytes
 * @param {string} [name]
 * @returns {{kind:'image'|'video'|'unsupported'|'unknown', format?:string, ext?:string, mime?:string, label?:string, reason?:string}}
 */
export function sniffFile(bytes, name = '') {
  const ext = extensionOf(name);

  for (const item of IMAGE_MAGIC) {
    if (item.test(bytes)) return { kind: 'image', format: item.format, ext: item.ext, mime: item.mime, label: item.label };
  }

  if (bytes.length >= 12 && ascii(bytes, 4, 4) === 'ftyp') {
    const brand = ascii(bytes, 8, 4);
    if (brand === 'avif' || brand === 'avis') return unsupported('AVIF', 'Imagens AVIF ainda não são suportadas nesta versão.');
    if (['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1'].includes(brand)) {
      return unsupported('HEIC/HEIF', 'Imagens HEIC/HEIF ainda não são suportadas nesta versão.');
    }
    if (/^3g/.test(brand)) return unsupported('3GP', 'Vídeos 3GP ainda não são suportados nesta versão.');
    if (brand === 'qt  ') return { kind: 'video', ...VIDEO_META.mov };
    if (brand === 'M4V ' || brand === 'M4VH' || brand === 'M4VP') return { kind: 'video', ...VIDEO_META.m4v };
    if (/^(isom|iso[2-9]|mp4[12]|avc1|dash|msdh|msix|f4v |mmp4|ndsc|ndsh|ndsm|ndsp|ndss|ndxc|ndxh|ndxm|ndxp|ndxs)/.test(brand)) {
      return { kind: 'video', ...VIDEO_META.mp4 };
    }
    return { kind: 'video', ...VIDEO_META.mp4 };
  }

  if (bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    const head = ascii(bytes, 0, Math.min(bytes.length, 96));
    if (head.includes('webm')) return { kind: 'video', ...VIDEO_META.webm };
    return { kind: 'video', ...VIDEO_META.mkv };
  }

  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'AVI ') {
    return unsupported('AVI', 'Vídeos AVI ainda não são suportados nesta versão.');
  }
  if (bytes.length >= 4 && bytes[0] === 0x30 && bytes[1] === 0x26 && bytes[2] === 0xb2 && bytes[3] === 0x75) {
    return unsupported('WMV/ASF', 'Vídeos WMV ainda não são suportados nesta versão.');
  }
  if (bytes.length >= 3 && ascii(bytes, 0, 3) === 'FLV') {
    return unsupported('FLV', 'Vídeos FLV ainda não são suportados nesta versão.');
  }

  const head = ascii(bytes, 0, Math.min(bytes.length, 256)).trimStart().toLowerCase();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) {
    return unsupported('SVG', 'Arquivos SVG são vetoriais e não são suportados nesta versão.');
  }

  const byExt = {
    heic: ['HEIC/HEIF', 'Imagens HEIC/HEIF ainda não são suportadas nesta versão.'],
    heif: ['HEIC/HEIF', 'Imagens HEIC/HEIF ainda não são suportadas nesta versão.'],
    avif: ['AVIF', 'Imagens AVIF ainda não são suportadas nesta versão.'],
    svg: ['SVG', 'Arquivos SVG são vetoriais e não são suportados nesta versão.'],
    tif: ['TIFF', 'Imagens TIFF ainda não são suportadas nesta versão.'],
    tiff: ['TIFF', 'Imagens TIFF ainda não são suportadas nesta versão.'],
    bmp: ['BMP', 'Imagens BMP ainda não são suportadas nesta versão.'],
    '3gp': ['3GP', 'Vídeos 3GP ainda não são suportados nesta versão.'],
    avi: ['AVI', 'Vídeos AVI ainda não são suportados nesta versão.'],
    wmv: ['WMV', 'Vídeos WMV ainda não são suportados nesta versão.'],
    flv: ['FLV', 'Vídeos FLV ainda não são suportados nesta versão.'],
    mpg: ['MPEG', 'Vídeos MPEG ainda não são suportados nesta versão.'],
    mpeg: ['MPEG', 'Vídeos MPEG ainda não são suportados nesta versão.'],
  };
  if (byExt[ext]) return unsupported(byExt[ext][0], byExt[ext][1]);

  return { kind: 'unknown' };
}

export { ascii as asciiBytes };
