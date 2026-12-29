/*
 * Plenária Meta — js/crc32.js
 * Cálculo de CRC-32 próprio (usado no pós-processamento de WebM/MKV).
 *
 * © 2026 Plenária Meta · Autoria e titularidade: Dev Vyctor · Todos os direitos reservados.
 * Uso permitido; cópia, plágio e clonagem proibidos sem autorização expressa. Termos válidos pelo simples acesso ou uso (veja LICENSE).
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/** CRC-32 (IEEE 802.3), o mesmo usado por ZIP, PNG e Matroska. */
export function crc32(bytes, start = 0, end = bytes.length) {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
