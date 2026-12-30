/*
 * Plenária Meta — js/i18n.js
 * Seletor de idioma e tradução em tempo de execução (PT-BR padrão, EN-USA).
 *
 * © 2026 Plenária Meta · Autoria e titularidade: Dev Vyctor · Todos os direitos reservados.
 * Uso permitido; cópia, plágio e clonagem proibidos sem autorização expressa. Termos válidos pelo simples acesso ou uso (veja LICENSE).
 */

import {
  TEXTS_EN,
  ATTRS_EN,
  META_EN,
  NATAL_HEADS_EN,
  DYN_EN,
  RULES_EN,
} from './i18n-data.js';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'svg', 'CODE', 'KBD', 'TEMPLATE']);
const SKIP_IDS = new Set(['heroTitulo', 'seletorIdioma']);
const ATTR_NAMES = ['aria-label', 'title', 'placeholder', 'alt'];

let lang = 'pt';
let initialized = false;
let changeHandler = null;

const textEntries = [];
const attrEntries = [];
const atomicEntries = [];
let metaState = null;
let selectorEls = null;
let selectorBound = false;

export function getLang() {
  return lang;
}

export function t(pt, en, vars) {
  let out = lang === 'en' ? en : pt;
  if (vars && out) {
    out = out.replace(/\{(\w+)\}/g, (match, key) => {
      const value = vars[key];
      return value === undefined || value === null ? match : String(value);
    });
  }
  return out;
}

export function translate(text) {
  if (lang !== 'en' || typeof text !== 'string' || !text) return text;
  if (Object.prototype.hasOwnProperty.call(DYN_EN, text)) return DYN_EN[text];
  for (const [re, to] of RULES_EN) {
    if (re.test(text)) return text.replace(re, to);
  }
  return text;
}

function normalize(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

/* ------------------------------------------------------------------ */
/* Captura do DOM original (PT)                                        */
/* ------------------------------------------------------------------ */

function isSkippedElement(el) {
  if (!el || el.nodeType !== 1) return false;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.id && SKIP_IDS.has(el.id)) return true;
  return false;
}

function captureAtomic() {
  const seen = new Set();
  const add = (el) => {
    if (!el || seen.has(el) || el.id === 'heroTitulo') return;
    seen.add(el);
    atomicEntries.push({
      el,
      original: el.innerHTML,
      key: normalize(el.textContent),
      natal: !!el.querySelector('.natal-letra-final'),
    });
  };
  const duvidas = document.getElementById('duvidasTitulo');
  if (duvidas) add(duvidas);
  for (const letra of document.querySelectorAll('.natal-letra-final')) {
    const heading = letra.closest('h2, h3, h4');
    if (heading) add(heading);
  }
}

function captureTextAndAttrs(rootEl, atomicSet) {
  const walk = (el) => {
    if (isSkippedElement(el) || atomicSet.has(el)) return;
    for (const attr of ATTR_NAMES) {
      if (!el.hasAttribute(attr)) continue;
      const original = el.getAttribute(attr);
      const key = normalize(original);
      if (Object.prototype.hasOwnProperty.call(ATTRS_EN, key)) {
        attrEntries.push({ el, attr, original, key });
      }
    }
    for (const node of el.childNodes) {
      if (node.nodeType === 3) {
        const raw = node.nodeValue;
        if (!raw || !raw.trim()) continue;
        const key = normalize(raw);
        if (!key || !Object.prototype.hasOwnProperty.call(TEXTS_EN, key)) continue;
        const trimmed = raw.trim();
        const start = raw.indexOf(trimmed);
        textEntries.push({
          node,
          original: raw,
          key,
          lead: raw.slice(0, start),
          trail: raw.slice(start + trimmed.length),
        });
      } else if (node.nodeType === 1) {
        walk(node);
      }
    }
  };
  walk(rootEl);
}

function detectPage() {
  if (document.body && document.body.classList.contains('natal')) return 'natal';
  if (document.querySelector('link[rel="stylesheet"][href*="natal.css"]')) return 'natal';
  return 'root';
}

function captureMeta() {
  const meta = (sel) => document.querySelector(sel);
  const state = {
    page: detectPage(),
    lang: document.documentElement.getAttribute('lang') || 'pt-BR',
    title: document.title,
    desc: meta('meta[name="description"]'),
    ogTitle: meta('meta[property="og:title"]'),
    ogDesc: meta('meta[property="og:description"]'),
    ogLocale: meta('meta[property="og:locale"]'),
    twTitle: meta('meta[name="twitter:title"]'),
    twDesc: meta('meta[name="twitter:description"]'),
  };
  for (const key of ['desc', 'ogTitle', 'ogDesc', 'ogLocale', 'twTitle', 'twDesc']) {
    if (state[key]) state[key + 'Orig'] = state[key].getAttribute('content');
  }
  metaState = state;
}

/* ------------------------------------------------------------------ */
/* Aplicação e restauração                                             */
/* ------------------------------------------------------------------ */

function setMetaContent(el, value) {
  if (el && value !== undefined && value !== null) el.setAttribute('content', value);
}

function applyMetaEnglish() {
  if (!metaState) return;
  const m = META_EN[metaState.page] || META_EN.root;
  document.documentElement.setAttribute('lang', 'en-US');
  document.title = m.title;
  setMetaContent(metaState.desc, m.description);
  setMetaContent(metaState.ogTitle, m.ogTitle);
  setMetaContent(metaState.ogDesc, m.ogDescription);
  setMetaContent(metaState.ogLocale, META_EN.ogLocale);
  setMetaContent(metaState.twTitle, m.twitterTitle);
  setMetaContent(metaState.twDesc, m.twitterDescription);
}

function restoreMetaPortuguese() {
  if (!metaState) return;
  document.documentElement.setAttribute('lang', metaState.lang);
  document.title = metaState.title;
  setMetaContent(metaState.desc, metaState.descOrig);
  setMetaContent(metaState.ogTitle, metaState.ogTitleOrig);
  setMetaContent(metaState.ogDesc, metaState.ogDescOrig);
  setMetaContent(metaState.ogLocale, metaState.ogLocaleOrig);
  setMetaContent(metaState.twTitle, metaState.twTitleOrig);
  setMetaContent(metaState.twDesc, metaState.twDescOrig);
}

function applyStaticEnglish() {
  for (const entry of atomicEntries) {
    let html = null;
    if (entry.natal) html = NATAL_HEADS_EN[entry.key] || null;
    else if (entry.key === 'Dúvidas frequentes') html = 'Frequently asked <em>questions</em>';
    if (html) entry.el.innerHTML = html;
  }
  for (const entry of textEntries) {
    entry.node.nodeValue = entry.lead + TEXTS_EN[entry.key] + entry.trail;
  }
  for (const entry of attrEntries) {
    entry.el.setAttribute(entry.attr, ATTRS_EN[entry.key]);
  }
}

function restoreStaticPortuguese() {
  for (const entry of atomicEntries) {
    entry.el.innerHTML = entry.original;
  }
  for (const entry of textEntries) {
    entry.node.nodeValue = entry.original;
  }
  for (const entry of attrEntries) {
    entry.el.setAttribute(entry.attr, entry.original);
  }
}

/* ------------------------------------------------------------------ */
/* Seletor de idioma                                                   */
/* ------------------------------------------------------------------ */

function menuOpen() {
  return !!(selectorEls && !selectorEls.menu.hidden);
}

function updateSelector() {
  if (!selectorEls) return;
  const en = lang === 'en';
  selectorEls.atual.textContent = en ? 'EN-USA' : 'PT-BR';
  selectorEls.botao.setAttribute('aria-label', en ? 'Language: English (USA)' : 'Idioma: Português do Brasil');
  selectorEls.menu.setAttribute('aria-label', en ? 'Language' : 'Idioma');
  for (const opcao of selectorEls.opcoes) {
    const selected = opcao.getAttribute('data-idioma') === lang;
    opcao.setAttribute('aria-checked', selected ? 'true' : 'false');
  }
}

function openMenu() {
  if (!selectorEls) return;
  selectorEls.menu.hidden = false;
  selectorEls.botao.setAttribute('aria-expanded', 'true');
  const opcoes = selectorEls.opcoes;
  if (!opcoes.length) return;
  const selected = opcoes.find((o) => o.getAttribute('data-idioma') === lang) || opcoes[0];
  selected.focus({ preventScroll: true });
}

function closeMenu(returnFocus) {
  if (!selectorEls) return;
  selectorEls.menu.hidden = true;
  selectorEls.botao.setAttribute('aria-expanded', 'false');
  if (returnFocus) selectorEls.botao.focus({ preventScroll: true });
}

function bindSelector() {
  if (!selectorEls || selectorBound) return;
  selectorBound = true;
  const { seletor, botao, menu, opcoes } = selectorEls;

  botao.addEventListener('click', (e) => {
    e.stopPropagation();
    if (menuOpen()) closeMenu(false);
    else openMenu();
  });

  botao.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      openMenu();
    }
  });

  for (const opcao of opcoes) {
    opcao.addEventListener('click', () => {
      const next = opcao.getAttribute('data-idioma') === 'en' ? 'en' : 'pt';
      closeMenu(false);
      setLang(next);
      if (selectorEls) selectorEls.botao.focus({ preventScroll: true });
    });
  }

  menu.addEventListener('keydown', (e) => {
    const idx = opcoes.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      opcoes[(idx + 1 + opcoes.length) % opcoes.length].focus({ preventScroll: true });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      opcoes[(idx - 1 + opcoes.length) % opcoes.length].focus({ preventScroll: true });
    } else if (e.key === 'Home') {
      e.preventDefault();
      opcoes[0].focus({ preventScroll: true });
    } else if (e.key === 'End') {
      e.preventDefault();
      opcoes[opcoes.length - 1].focus({ preventScroll: true });
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeMenu(true);
    } else if (e.key === 'Tab') {
      closeMenu(false);
    }
  });

  document.addEventListener('click', (e) => {
    if (!menuOpen()) return;
    if (e.target instanceof Node && seletor.contains(e.target)) return;
    closeMenu(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !menuOpen()) return;
    closeMenu(true);
  });
}

function initSelector() {
  const seletor = document.getElementById('seletorIdioma');
  const botao = document.getElementById('btnIdioma');
  const atual = document.getElementById('idiomaAtual');
  const menu = document.getElementById('idiomaOpcoes');
  if (!seletor || !botao || !atual || !menu) return;
  selectorEls = {
    seletor,
    botao,
    atual,
    menu,
    opcoes: [...menu.querySelectorAll('[data-idioma]')],
  };
  bindSelector();
}

/* ------------------------------------------------------------------ */
/* Troca de idioma                                                     */
/* ------------------------------------------------------------------ */

function setLang(newLang) {
  const next = newLang === 'en' ? 'en' : 'pt';
  if (next === lang) {
    updateSelector();
    return;
  }
  lang = next;
  if (lang === 'en') {
    applyStaticEnglish();
    applyMetaEnglish();
  } else {
    restoreStaticPortuguese();
    restoreMetaPortuguese();
  }
  updateSelector();
  if (typeof changeHandler === 'function') changeHandler(lang);
  document.dispatchEvent(new CustomEvent('pm:languagechange', { detail: { lang } }));
}

export function initI18n(options = {}) {
  if (initialized) return;
  initialized = true;
  changeHandler = typeof options.onChange === 'function' ? options.onChange : null;
  lang = 'pt';

  captureAtomic();
  const atomicSet = new Set(atomicEntries.map((entry) => entry.el));
  if (document.body) captureTextAndAttrs(document.body, atomicSet);
  captureMeta();
  initSelector();
  updateSelector();
  document.documentElement.setAttribute('lang', metaState && metaState.lang ? metaState.lang : 'pt-BR');

  window.PlenariaI18n = { getLang, t, translate };
}
