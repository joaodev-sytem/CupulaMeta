/*
 * Plenária Meta — js/app.js
 * Interface do estúdio: fila local, opções, processamento sequencial, downloads e modais.
 *
 * © 2026 Plenária Meta · Autoria e titularidade: Dev Vyctor · Todos os direitos reservados.
 * Uso permitido; cópia, plágio e clonagem proibidos sem autorização expressa. Termos válidos pelo simples acesso ou uso (veja LICENSE).
 */

import { sniffFile } from './sniff.js';
import { analyzeImage, cleanImage, IMAGE_LIMIT_BYTES } from './images.js';
import { analyzeVideo, cleanVideo, VIDEO_LIMIT_BYTES } from './video.js';
import { getLang, t, translate, initI18n } from './i18n.js';

/* ------------------------------------------------------------------ */
/* Referências da página                                               */
/* ------------------------------------------------------------------ */

const $ = (id) => document.getElementById(id);

const dropzone = $('dropzone');
const entradaArquivos = $('entradaArquivos');
const fila = $('fila');
const resumoFila = $('resumoFila');
const btnLimparTudo = $('btnLimparTudo');
const btnLimparFila = $('btnLimparFila');
const opcaoOrientacao = $('opcaoOrientacao');
const opcaoNomeCelular = $('opcaoNomeCelular');
const modal = $('modal');
const modalVoltar = $('modalVoltar');
const modalFechar = $('modalFechar');
const modalRolagem = $('modalRolagem');
const modalEtiqueta = $('modalEtiqueta');
const contato = $('contato');
const contatoBotao = $('contatoBotao');
const contatoOpcoes = $('contatoOpcoes');

const CODEC_LABELS = {
  h264: 'H.264',
  hevc: 'HEVC',
  vp9: 'VP9',
  vp8: 'VP8',
  av1: 'AV1',
  mpeg4: 'MPEG-4',
};

const STATE_LABELS = {
  lendo: ['Lendo', 'Reading'],
  fila: ['Na fila', 'Queued'],
  processando: ['Processando', 'Processing'],
  concluido: ['Limpo', 'Cleaned'],
  ignorado: ['Ignorado', 'Ignored'],
  erro: ['Erro', 'Error'],
};

const DOC_LABELS = {
  termos: ['Termos de Uso', 'Terms of Use'],
  privacidade: ['Política de Privacidade', 'Privacy Policy'],
  creditos: ['Créditos e licenças', 'Credits and licenses'],
  ajuda: ['Ajuda e formatos', 'Help and formats'],
};

function stateLabel(state) {
  const pair = STATE_LABELS[state];
  return pair ? t(pair[0], pair[1]) : state;
}

function docLabel(doc) {
  const pair = DOC_LABELS[doc];
  return pair ? t(pair[0], pair[1]) : '';
}

/* ------------------------------------------------------------------ */
/* Estado                                                              */
/* ------------------------------------------------------------------ */

let items = [];
let nextId = 1;
let adding = false;
let processing = false;
let addChain = Promise.resolve();
let outputSeq = 0;
const usedNames = new Set();

let anuncios = null;

function isBusy() {
  return adding || processing;
}

function announce(message) {
  if (!anuncios) return;
  anuncios.textContent = '';
  window.setTimeout(() => {
    anuncios.textContent = message;
  }, 60);
}

/* ------------------------------------------------------------------ */
/* Formatação                                                          */
/* ------------------------------------------------------------------ */

function plural(n, singular, pluralForm) {
  return n === 1 ? singular : pluralForm;
}

function formatBytes(n) {
  const value = Math.max(0, Number(n) || 0);
  if (value < 1024) return `${value} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = value / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  const digits = v >= 100 ? 0 : 1;
  const locale = getLang() === 'en' ? 'en-US' : 'pt-BR';
  const text = v.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${text} ${units[i]}`;
}

function extOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(String(name || ''));
  return m ? m[1].toLowerCase() : '';
}

function pad(n, size = 2) {
  return String(n).padStart(size, '0');
}

/** AAAAMMDD_HHMMSS no fuso local. */
function stamp(date) {
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_` +
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

function shortLabel(label) {
  const first = String(label || '').split('/')[0].trim();
  return (first || '—').toUpperCase().slice(0, 8);
}

/* ------------------------------------------------------------------ */
/* Nomes de saída                                                      */
/* ------------------------------------------------------------------ */

/** Extensões de entrada aceitas para cada formato real de saída. */
const EXT_FAMILY = {
  jpeg: ['jpg', 'jpeg', 'jpe', 'jfif'],
  png: ['png', 'apng'],
  gif: ['gif'],
  webp: ['webp'],
  mp4: ['mp4'],
  m4v: ['m4v'],
  mov: ['mov'],
  webm: ['webm'],
  mkv: ['mkv'],
};

/** Mantém a extensão enviada quando ela pertence à família do formato de saída. */
function outputExt(item, result) {
  const format = result.outputFormat || item.format;
  const family = EXT_FAMILY[format] || [];
  const inputExt = extOf(item.name);
  if (family.includes(inputExt)) return inputExt;
  return result.ext || family[0] || 'bin';
}

/**
 * Nome de saída. Com a opção de celular, usa IMG_/VID_ + data/hora local de
 * conclusão e avança 1 segundo a cada colisão. Sem a opção, usa
 * "Plenária Meta 1.ext", "Plenária Meta 2.ext"… em ordem de processamento.
 */
function makeOutputName(item, ext, phoneStyle) {
  if (phoneStyle) {
    const isVideo = item.kind === 'video';
    let date = new Date();
    for (let tries = 0; tries < 86400; tries++) {
      const candidate = `${isVideo ? 'VID' : 'IMG'}_${stamp(date)}.${ext}`;
      const key = candidate.toLowerCase();
      if (!usedNames.has(key)) {
        usedNames.add(key);
        return candidate;
      }
      date = new Date(date.getTime() + 1000);
    }
  }
  outputSeq += 1;
  return `Plenária Meta ${outputSeq}.${ext}`;
}

/* ------------------------------------------------------------------ */
/* Erros amigáveis (nunca mostrar logs crus do motor)                  */
/* ------------------------------------------------------------------ */

function friendlyError(err, item) {
  const raw = String((err && err.message) || err || '');
  if (/video-unsupported/.test(raw)) {
    return 'Este vídeo não é compatível com o motor local (codec ou estrutura não suportados). Tente convertê-lo para MP4 (H.264/AAC) ou WebM e adicionar de novo.';
  }
  if (/video-failed/.test(raw)) {
    return 'Não foi possível limpar este vídeo. O arquivo pode estar corrompido ou usar um recurso não suportado.';
  }
  if (/memory|allocat|out of bounds|RangeError|Array buffer|OOM/i.test(raw)) {
    return 'Memória insuficiente no navegador para processar este arquivo. Feche outras abas ou tente um arquivo menor.';
  }
  if (/^(engine|script)$/.test(raw) || /Failed to fetch|WebAssembly|wasm|importScripts|worker/i.test(raw)) {
    return 'O motor local de vídeo não pôde ser carregado. Confira se a pasta vendor/ffmpeg está completa e recarregue a página.';
  }
  if (item.kind === 'video') {
    return 'Não foi possível limpar este vídeo. O arquivo pode estar corrompido ou usar um recurso não suportado.';
  }
  return 'Não foi possível limpar esta imagem. O arquivo pode estar corrompido ou usar um recurso não suportado.';
}

/* ------------------------------------------------------------------ */
/* Itens da fila                                                       */
/* ------------------------------------------------------------------ */

function createItem(file) {
  const item = {
    id: nextId++,
    file,
    name: file.name || t('arquivo', 'file'),
    size: Number(file.size) || 0,
    kind: '',
    format: '',
    ext: '',
    mime: '',
    label: '',
    state: 'lendo',
    analysis: null,
    result: null,
    outputName: '',
    reason: '',
    errorMessage: '',
    statusText: '',
    progress: null,
    el: null,
    refs: null,
  };
  createItemElement(item);
  return item;
}

function createItemElement(item) {
  const li = document.createElement('li');
  li.className = 'item item--lendo';
  li.dataset.id = String(item.id);
  // Estrutura estática (sem dados do usuário); todo conteúdo variável entra por textContent.
  li.innerHTML = `
    <div class="item__topo">
      <span class="item__tipo"></span>
      <div class="item__info">
        <p class="item__nome"></p>
        <p class="item__meta"></p>
      </div>
      <span class="item__estado"></span>
      <button type="button" class="item__remover" title="${t('Remover da fila', 'Remove from queue')}">×</button>
    </div>
    <div class="item__corpo">
      <ul class="item__chips"></ul>
      <p class="item__detalhe"></p>
      <p class="item__aviso"></p>
      <p class="item__aviso item__aviso--ok"></p>
      <div class="item__progresso" role="progressbar" aria-label="${t('Progresso do vídeo', 'Video progress')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div>
    </div>
    <div class="item__rodape">
      <p class="item__saida"></p>
      <div class="item__botoes"></div>
    </div>`;
  const q = (sel) => li.querySelector(sel);
  item.el = li;
  item.refs = {
    tipo: q('.item__tipo'),
    nome: q('.item__nome'),
    meta: q('.item__meta'),
    estado: q('.item__estado'),
    remover: q('.item__remover'),
    chips: q('.item__chips'),
    detalhe: q('.item__detalhe'),
    aviso: q('.item__aviso:not(.item__aviso--ok)'),
    nota: q('.item__aviso--ok'),
    progresso: q('.item__progresso'),
    barra: q('.item__progresso span'),
    rodape: q('.item__rodape'),
    saida: q('.item__saida'),
    botoes: q('.item__botoes'),
  };
  item.refs.remover.addEventListener('click', () => removeItem(item));
}

function tipoLabel(item) {
  if (item.state === 'concluido' && item.result) return shortLabel(item.result.label);
  if (item.label) return shortLabel(item.label);
  if (item.state === 'lendo') {
    const ext = extOf(item.name);
    return ext ? ext.toUpperCase().slice(0, 6) : '…';
  }
  const ext = extOf(item.name);
  return ext ? ext.toUpperCase().slice(0, 6) : '—';
}

function metaLine(item) {
  const parts = [];
  if (item.label) parts.push(item.label);
  parts.push(formatBytes(item.size));
  const a = item.analysis;
  if (a && item.kind === 'image') {
    if (a.width && a.height) parts.push(`${a.width} × ${a.height}`);
    if (a.orientation && a.orientation > 1) parts.push(`${t('Orientação EXIF', 'EXIF orientation')} ${a.orientation}`);
    if (a.animated) parts.push(a.frames > 1 ? t(`${a.frames} quadros`, `${a.frames} frames`) : t('Animado', 'Animated'));
  } else if (a && item.kind === 'video') {
    const codec = CODEC_LABELS[a.codec];
    if (codec) parts.push(codec);
  }
  if (item.state === 'lendo') parts.push(t('lendo…', 'reading…'));
  return parts.join(' · ');
}

function metaChipText(meta) {
  let text = translate(meta.label);
  if (meta.detail) text += `: ${translate(meta.detail)}`;
  if (meta.count > 1) text += ` ×${meta.count}`;
  return text;
}

function chipsFor(item) {
  const chips = [];
  const metas = (item.analysis && item.analysis.metadata) || [];
  if (item.state === 'fila' || item.state === 'processando' || item.state === 'erro') {
    for (const meta of metas) chips.push({ cls: 'chip--removido', text: metaChipText(meta) });
    if (item.state === 'fila' && metas.length === 0) {
      chips.push({ cls: 'chip--novo', text: t('Nenhum metadado conhecido', 'No known metadata') });
    }
  } else if (item.state === 'concluido' && item.result) {
    const labels = new Set(metas.map((meta) => meta.label));
    for (const meta of metas) chips.push({ cls: 'chip--removido', text: metaChipText(meta) });
    const seen = new Set();
    for (const label of item.result.changes || []) {
      if (!label || labels.has(label) || seen.has(label)) continue;
      seen.add(label);
      chips.push({ cls: /^(Conversão|Rotação)/i.test(label) ? 'chip--novo' : 'chip--removido', text: translate(label) });
    }
    if (chips.length === 0) {
      chips.push({ cls: 'chip--novo', text: t('Nenhum metadado para remover', 'No metadata to remove') });
    }
  }
  return chips;
}

function detailFor(item) {
  if (item.state === 'lendo') return t('Inspecionando o arquivo…', 'Inspecting file…');
  if (item.state === 'processando') return translate(item.statusText) || t('Processando…', 'Processing…');
  if (item.state === 'ignorado') return translate(item.reason) || t('Arquivo ignorado.', 'File ignored.');
  return '';
}

function renderItem(item) {
  const { el, refs } = item;
  if (!el || !refs) return;
  const state = item.state;
  el.className = `item item--${state}`;
  el.setAttribute('aria-busy', state === 'lendo' || state === 'processando' ? 'true' : 'false');

  refs.tipo.textContent = tipoLabel(item);
  refs.nome.textContent = item.name;
  refs.nome.title = item.name;
  refs.meta.textContent = metaLine(item);
  refs.estado.textContent = stateLabel(state);
  refs.remover.disabled = isBusy() || state === 'processando';
  refs.remover.title = t('Remover da fila', 'Remove from queue');
  refs.remover.setAttribute('aria-label', t('Remover {name} da fila', 'Remove {name} from the queue', { name: item.name }));
  refs.progresso.setAttribute('aria-label', t('Progresso do vídeo', 'Video progress'));

  const chips = chipsFor(item);
  refs.chips.replaceChildren(
    ...chips.map((chip) => {
      const li = document.createElement('li');
      li.className = `chip ${chip.cls}`;
      li.textContent = chip.text;
      return li;
    })
  );
  refs.chips.hidden = chips.length === 0;

  const detail = detailFor(item);
  refs.detalhe.textContent = detail;
  refs.detalhe.hidden = !detail;

  let warning = '';
  if (state === 'erro') warning = translate(item.errorMessage);
  else if (state === 'concluido' && item.result) warning = (item.result.warnings || []).map(translate).join(' ');
  refs.aviso.textContent = warning;
  refs.aviso.hidden = !warning;
  refs.aviso.classList.toggle('item__aviso--erro', state === 'erro');

  const note = state === 'concluido' && item.result ? (item.result.notes || []).map(translate).join(' ') : '';
  refs.nota.textContent = note;
  refs.nota.hidden = !note;

  const showProgress = state === 'processando' && item.kind === 'video';
  refs.progresso.hidden = !showProgress;
  if (showProgress) {
    const pct = item.progress == null ? 0 : Math.round(Math.max(0, Math.min(1, item.progress)) * 100);
    refs.barra.style.width = `${pct}%`;
    refs.progresso.setAttribute('aria-valuenow', String(pct));
  } else {
    refs.barra.style.width = '0%';
    refs.progresso.setAttribute('aria-valuenow', '0');
  }

  const done = state === 'concluido' && item.result;
  refs.rodape.hidden = !done;
  if (done) {
    const outSize = item.result.bytes.length;
    refs.saida.replaceChildren();
    refs.saida.append(t('Saída: ', 'Output: '));
    const strong = document.createElement('strong');
    strong.textContent = item.outputName;
    refs.saida.append(strong);
    let info = ` · ${formatBytes(outSize)}`;
    if (item.size > 0) {
      const pct = Math.round(((outSize - item.size) / item.size) * 100);
      if (pct !== 0) info += ` (${pct > 0 ? '+' : ''}${pct}%)`;
    }
    refs.saida.append(info);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'botao botao--ouro botao--pequeno';
    btn.textContent = 'Download';
    btn.setAttribute('aria-label', `Download ${item.outputName}`);
    btn.addEventListener('click', () => downloadItem(item));
    refs.botoes.replaceChildren(btn);
  } else {
    refs.saida.replaceChildren();
    refs.botoes.replaceChildren();
  }
}

/** Atualiza só o status e a barra durante o processamento (sem tocar no resto). */
function updateProgressUI(item) {
  if (!item.refs || item.state !== 'processando') return;
  if (item.statusText) {
    item.refs.detalhe.textContent = translate(item.statusText);
    item.refs.detalhe.hidden = false;
  }
  if (item.kind === 'video') {
    const pct = item.progress == null ? 0 : Math.round(Math.max(0, Math.min(1, item.progress)) * 100);
    item.refs.progresso.hidden = false;
    item.refs.barra.style.width = `${pct}%`;
    item.refs.progresso.setAttribute('aria-valuenow', String(pct));
  }
}

/* ------------------------------------------------------------------ */
/* Resumo e controles                                                  */
/* ------------------------------------------------------------------ */

function updateSummary() {
  if (!resumoFila) return;
  const total = items.length;
  if (!total) {
    resumoFila.textContent = t('Nenhum arquivo na fila.', 'No files in the queue.');
    return;
  }
  const count = (state) => items.filter((item) => item.state === state).length;
  const lendo = count('lendo');
  const naFila = count('fila');
  const processando = count('processando');
  const prontos = count('concluido');
  const ignorados = count('ignorado');
  const erros = count('erro');
  const en = getLang() === 'en';

  const parts = [en ? `${total} ${plural(total, 'file', 'files')}` : `${total} ${plural(total, 'arquivo', 'arquivos')}`];
  if (lendo) parts.push(t('lendo…', 'reading…'));
  if (processando) parts.push(t('limpeza em andamento', 'cleaning in progress'));
  if (naFila) parts.push(t(`${naFila} na fila`, `${naFila} queued`));
  if (prontos) parts.push(en ? `${prontos} ${plural(prontos, 'ready', 'ready')}` : `${prontos} ${plural(prontos, 'pronto', 'prontos')}`);
  if (erros) parts.push(t(`${erros} com erro`, `${erros} failed`));
  if (ignorados) parts.push(en ? `${ignorados} ${plural(ignorados, 'ignored', 'ignored')}` : `${ignorados} ${plural(ignorados, 'ignorado', 'ignorados')}`);
  resumoFila.textContent = parts.join(' · ');
}

function updateControls() {
  const busy = isBusy();
  const hasQueued = items.some((item) => item.state === 'fila' || item.state === 'erro');
  if (btnLimparTudo) btnLimparTudo.disabled = busy || !hasQueued;
  if (btnLimparFila) btnLimparFila.disabled = busy || items.length === 0;
  if (dropzone) dropzone.setAttribute('aria-disabled', busy ? 'true' : 'false');
  for (const item of items) {
    if (item.refs && item.refs.remover) item.refs.remover.disabled = busy || item.state === 'processando';
  }
}

function refresh() {
  updateSummary();
  updateControls();
}

/* ------------------------------------------------------------------ */
/* Adicionar e inspecionar arquivos                                    */
/* ------------------------------------------------------------------ */

function ignoreItem(item, reason) {
  item.state = 'ignorado';
  item.reason = reason;
  item.analysis = null;
  renderItem(item);
}

async function inspectItem(item) {
  try {
    if (item.size === 0) {
      ignoreItem(item, 'Arquivo vazio.');
      return;
    }
    if (item.size > VIDEO_LIMIT_BYTES) {
      ignoreItem(item, 'Arquivo acima do limite de 500 MB por arquivo.');
      return;
    }
    const bytes = new Uint8Array(await item.file.arrayBuffer());
    const kind = sniffFile(bytes, item.name);
    if (kind.kind === 'unsupported') {
      item.label = kind.label || '';
      ignoreItem(item, kind.reason || 'Formato não suportado nesta versão.');
      return;
    }
    if (kind.kind === 'unknown') {
      ignoreItem(item, 'Formato não reconhecido. Aceitamos JPG, PNG/APNG, WebP, GIF, MP4, M4V, MOV, WebM e MKV.');
      return;
    }
    if (kind.kind === 'image' && item.size > IMAGE_LIMIT_BYTES) {
      item.label = kind.label || '';
      ignoreItem(item, 'Imagem acima do limite de 100 MB por arquivo.');
      return;
    }
    item.kind = kind.kind;
    item.format = kind.format;
    item.ext = kind.ext;
    item.mime = kind.mime;
    item.label = kind.label;
    try {
      item.analysis = kind.kind === 'image' ? analyzeImage(bytes) : analyzeVideo(bytes, kind.format);
    } catch {
      ignoreItem(item, 'Não foi possível ler este arquivo. Ele pode estar corrompido ou incompleto.');
      return;
    }
    item.state = 'fila';
    renderItem(item);
  } catch {
    ignoreItem(item, 'Não foi possível ler o arquivo.');
  }
}

function addFiles(fileList) {
  const files = Array.from(fileList || []).filter((file) => file && typeof file.arrayBuffer === 'function');
  if (!files.length) {
    announce(t('Nenhum arquivo encontrado.', 'No files found.'));
    return;
  }
  if (processing) {
    announce(t('Aguarde a limpeza terminar para adicionar mais arquivos.', 'Wait for cleaning to finish before adding more files.'));
    return;
  }
  addChain = addChain.then(() => addFilesNow(files)).catch(() => {});
  return addChain;
}

async function addFilesNow(files) {
  if (processing) {
    announce(t('Aguarde a limpeza terminar para adicionar mais arquivos.', 'Wait for cleaning to finish before adding more files.'));
    return;
  }
  adding = true;
  refresh();
  try {
    for (const file of files) {
      if (processing) {
        announce(t('Aguarde a limpeza terminar para adicionar mais arquivos.', 'Wait for cleaning to finish before adding more files.'));
        break;
      }
      const item = createItem(file);
      items.push(item);
      fila.appendChild(item.el);
      renderItem(item);
      refresh();
      await inspectItem(item);
      refresh();
    }
  } finally {
    adding = false;
    refresh();
  }
}

function removeItem(item) {
  if (isBusy()) return;
  const idx = items.indexOf(item);
  if (idx < 0) return;
  items.splice(idx, 1);
  item.result = null;
  if (item.el) item.el.remove();
  item.el = null;
  item.refs = null;
  if (items.length === 0) usedNames.clear();
  refresh();
}

function clearQueue() {
  if (isBusy()) return;
  for (const item of items) {
    item.result = null;
    if (item.el) item.el.remove();
    item.el = null;
    item.refs = null;
  }
  items = [];
  usedNames.clear();
  refresh();
}

/* ------------------------------------------------------------------ */
/* Processamento                                                       */
/* ------------------------------------------------------------------ */

async function processItem(item) {
  item.state = 'processando';
  item.progress = item.kind === 'video' ? 0 : null;
  item.statusText = item.kind === 'video' ? 'Preparando o vídeo na memória…' : 'Removendo metadados…';
  item.errorMessage = '';
  item.result = null;
  item.outputName = '';
  renderItem(item);
  refresh();
  try {
    const bytes = new Uint8Array(await item.file.arrayBuffer());
    let result;
    if (item.kind === 'image') {
      result = await cleanImage(bytes, { fixOrientation: opcaoOrientacao ? opcaoOrientacao.checked : true });
    } else {
      result = await cleanVideo(bytes, item.format, {
        onStatus: (text) => {
          if (item.state !== 'processando') return;
          item.statusText = typeof text === 'string' ? text : '';
          if (/Selando/i.test(item.statusText)) item.progress = 1;
          updateProgressUI(item);
        },
        onProgress: (ratio) => {
          if (item.state !== 'processando') return;
          if (typeof ratio === 'number' && Number.isFinite(ratio)) {
            item.progress = Math.max(0, Math.min(1, ratio));
          }
          updateProgressUI(item);
        },
      });
    }
    if (!result || !(result.bytes instanceof Uint8Array)) throw new Error('result');
    item.result = result;
    const phoneStyle = opcaoNomeCelular ? opcaoNomeCelular.checked : false;
    item.outputName = makeOutputName(item, outputExt(item, result), phoneStyle);
    item.state = 'concluido';
    item.statusText = '';
    item.progress = null;
    renderItem(item);
    return true;
  } catch (err) {
    item.state = 'erro';
    item.statusText = '';
    item.progress = null;
    item.errorMessage = friendlyError(err, item);
    renderItem(item);
    return false;
  } finally {
    refresh();
  }
}

async function processQueue() {
  if (isBusy()) return;
  const queue = items.filter((item) => item.state === 'fila' || item.state === 'erro');
  if (!queue.length) return;
  processing = true;
  refresh();
  let ok = 0;
  let fail = 0;
  for (const item of queue) {
    if (!items.includes(item)) continue;
    const success = await processItem(item);
    if (success) ok++;
    else fail++;
  }
  processing = false;
  refresh();

  if (ok && fail) {
    announce(
      getLang() === 'en'
        ? `Cleaning finished: ${ok} ready and ${fail} failed.`
        : `Limpeza concluída: ${ok} ${plural(ok, 'pronto', 'prontos')} e ${fail} com erro.`
    );
  } else if (ok) {
    announce(
      getLang() === 'en'
        ? `Cleaning finished: ${ok} ${plural(ok, 'file ready', 'files ready')}.`
        : `Limpeza concluída: ${ok} ${plural(ok, 'arquivo pronto', 'arquivos prontos')}.`
    );
  } else {
    announce(
      getLang() === 'en'
        ? `Cleaning finished with an error in ${fail} ${plural(fail, 'file', 'files')}.`
        : `Limpeza concluída com erro em ${fail} ${plural(fail, 'arquivo', 'arquivos')}.`
    );
  }
}

/* ------------------------------------------------------------------ */
/* Downloads                                                           */
/* ------------------------------------------------------------------ */

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function downloadItem(item) {
  if (!item || item.state !== 'concluido' || !item.result) return;
  const blob = new Blob([item.result.bytes], { type: item.result.mime || 'application/octet-stream' });
  saveBlob(blob, item.outputName);
}

/* ------------------------------------------------------------------ */
/* Modal de documentos (pilha: Voltar e X sobem um nível)              */
/* ------------------------------------------------------------------ */

let modalStack = [];
let modalTrigger = null;

function renderModal() {
  const current = modalStack[modalStack.length - 1];
  if (!current) return;
  for (const article of modal.querySelectorAll('.documento')) {
    article.hidden = article.dataset.documento !== current;
  }
  const title = document.getElementById(`doc-${current}-titulo`);
  if (title) modal.setAttribute('aria-labelledby', title.id);
  if (modalEtiqueta) modalEtiqueta.textContent = `Plenária Meta · ${docLabel(current)}`;
  const multi = modalStack.length > 1;
  const label = multi ? t('Voltar um nível', 'Go back one level') : t('Fechar documento', 'Close document');
  if (modalVoltar) modalVoltar.setAttribute('aria-label', label);
  if (modalFechar) modalFechar.setAttribute('aria-label', label);
  if (modalRolagem) modalRolagem.scrollTop = 0;
}

function openModal(name) {
  if (!modal || !DOC_LABELS[name] || typeof modal.showModal !== 'function') return;
  const isOpen = modal.open;
  const current = modalStack[modalStack.length - 1];
  if (isOpen && current === name) return;
  if (!isOpen) {
    modalTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalStack = [name];
    modal.showModal();
  } else {
    modalStack.push(name);
  }
  renderModal();
  if (modalVoltar) modalVoltar.focus({ preventScroll: true });
}

function closeModal() {
  modalStack = [];
  if (modal && modal.open) {
    if (typeof modal.close === 'function') modal.close();
    else modal.removeAttribute('open');
  }
  const target = modalTrigger;
  modalTrigger = null;
  if (target && document.contains(target) && typeof target.focus === 'function') {
    target.focus({ preventScroll: true });
  }
}

function modalBack() {
  if (!modalStack.length) return;
  if (modalStack.length > 1) {
    modalStack.pop();
    renderModal();
    if (modalVoltar) modalVoltar.focus({ preventScroll: true });
  } else {
    closeModal();
  }
}

/* ------------------------------------------------------------------ */
/* Contato flutuante (WhatsApp, e-mail e YouTube)                      */
/* ------------------------------------------------------------------ */

function setContato(open) {
  if (!contato || !contatoBotao) return;
  contato.classList.toggle('contato--aberto', open);
  contatoBotao.setAttribute('aria-expanded', open ? 'true' : 'false');
  contatoBotao.setAttribute(
    'aria-label',
    open
      ? t('Fechar opções de contato', 'Close contact options')
      : t('Abrir opções de contato', 'Open contact options')
  );
  if (contatoOpcoes) contatoOpcoes.setAttribute('aria-hidden', open ? 'false' : 'true');
}

/** Re-renderiza textos dinâmicos ao trocar o idioma (sem recarregar a página). */
function handleLanguageChange() {
  for (const item of items) {
    if (item.el && item.refs) renderItem(item);
  }
  updateSummary();
  if (modalStack.length) renderModal();
  if (contato && contatoBotao) {
    setContato(contatoBotao.getAttribute('aria-expanded') === 'true');
  }
}

/* ------------------------------------------------------------------ */
/* Eventos                                                             */
/* ------------------------------------------------------------------ */

function openPicker() {
  if (processing) {
    announce(t('Aguarde a limpeza terminar para adicionar mais arquivos.', 'Wait for cleaning to finish before adding more files.'));
    return;
  }
  if (entradaArquivos) entradaArquivos.click();
}

function bindEvents() {
  // Entrada por botão/teclado na área de soltar.
  dropzone.addEventListener('click', (e) => {
    if (e.target === entradaArquivos) return;
    openPicker();
  });
  dropzone.addEventListener('keydown', (e) => {
    if (e.target !== dropzone) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openPicker();
    }
  });
  entradaArquivos.addEventListener('change', () => {
    const files = entradaArquivos.files ? Array.from(entradaArquivos.files) : [];
    entradaArquivos.value = '';
    if (files.length) addFiles(files);
  });

  // Arrastar e soltar.
  let dragDepth = 0;
  const setDragActive = (on) => dropzone.classList.toggle('dropzone--ativo', on);
  dropzone.addEventListener('dragenter', (e) => {
    if (processing) return;
    e.preventDefault();
    dragDepth++;
    setDragActive(true);
  });
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = processing ? 'none' : 'copy';
  });
  dropzone.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) setDragActive(false);
  });
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    setDragActive(false);
    if (processing) {
      announce(t('Aguarde a limpeza terminar para adicionar mais arquivos.', 'Wait for cleaning to finish before adding more files.'));
      return;
    }
    const files = e.dataTransfer ? e.dataTransfer.files : null;
    if (files && files.length) addFiles(files);
  });
  // Impede que um arquivo solto fora do cofre faça o navegador sair da página.
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (e.dataTransfer && !dropzone.contains(e.target)) e.dataTransfer.dropEffect = 'none';
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    setDragActive(false);
    if (processing || dropzone.contains(e.target)) return;
    const files = e.dataTransfer ? e.dataTransfer.files : null;
    if (files && files.length) {
      announce(t('Solte os arquivos dentro do cofre para adicionar à fila.', 'Drop the files inside the vault to add them to the queue.'));
    }
  });

  // Colar com Ctrl+V.
  document.addEventListener('paste', (e) => {
    const cd = e.clipboardData;
    if (!cd) return;
    const files = [];
    if (cd.items && cd.items.length) {
      for (const entry of cd.items) {
        if (entry.kind === 'file') {
          const file = entry.getAsFile();
          if (file) files.push(file);
        }
      }
    } else if (cd.files && cd.files.length) {
      files.push(...Array.from(cd.files));
    }
    if (!files.length) return;
    e.preventDefault();
    addFiles(files);
  });

  // Ações da fila.
  btnLimparTudo.addEventListener('click', () => {
    processQueue();
  });
  btnLimparFila.addEventListener('click', () => {
    clearQueue();
  });

  // Modais: qualquer elemento com data-modal-abrir abre o documento na pilha.
  document.addEventListener('click', (e) => {
    const trigger = e.target instanceof Element ? e.target.closest('[data-modal-abrir]') : null;
    if (!trigger) return;
    e.preventDefault();
    openModal(trigger.getAttribute('data-modal-abrir'));
  });
  modalVoltar.addEventListener('click', modalBack);
  modalFechar.addEventListener('click', modalBack);
  modal.addEventListener('cancel', (e) => {
    e.preventDefault();
    modalBack();
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modalBack();
  });
  modal.addEventListener('close', () => {
    modalStack = [];
  });

  // Contato flutuante: abre/fecha as opções de WhatsApp, e-mail e YouTube.
  if (contato && contatoBotao) {
    contatoBotao.addEventListener('click', () => {
      setContato(contatoBotao.getAttribute('aria-expanded') !== 'true');
    });
    if (contatoOpcoes) {
      for (const link of contatoOpcoes.querySelectorAll('a')) {
        link.addEventListener('click', () => setContato(false));
      }
    }
    document.addEventListener('click', (e) => {
      if (contatoBotao.getAttribute('aria-expanded') !== 'true') return;
      if (e.target instanceof Node && contato.contains(e.target)) return;
      setContato(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || contatoBotao.getAttribute('aria-expanded') !== 'true') return;
      if (modal && modal.open) return;
      setContato(false);
      contatoBotao.focus({ preventScroll: true });
    });
  }
}

/* ------------------------------------------------------------------ */
/* Inicialização                                                       */
/* ------------------------------------------------------------------ */

function init() {
  if (location.protocol === 'file:') return; // O aviso de file:// já é exibido pelo HTML.

  initI18n({ onChange: handleLanguageChange });

  anuncios = document.createElement('p');
  anuncios.className = 'visualmente-oculto';
  anuncios.setAttribute('aria-live', 'polite');
  anuncios.setAttribute('aria-atomic', 'true');
  document.body.appendChild(anuncios);

  bindEvents();
  refresh();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
