/*
 * Cúpula Meta — js/crc32.js
 * Cálculo de CRC-32 próprio (usado no pós-processamento de WebM/MKV).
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
