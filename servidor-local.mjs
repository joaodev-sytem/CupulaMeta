#!/usr/bin/env node
/*
 * Cúpula Meta — servidor local (Node.js 18+), sem dependências.
 *
 * Sobe um servidor HTTP apenas em 127.0.0.1 (a partir da porta 4273, pulando para a
 * próxima livre se estiver ocupada) servindo a pasta do projeto e abre o navegador.
 * Nada é enviado para a internet.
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
 *
 * Uso:
 *   node servidor-local.mjs              # sobe o servidor e abre o navegador
 *   node servidor-local.mjs --no-browser # sobe o servidor sem abrir o navegador
 */

import http from 'node:http';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const HOST = '127.0.0.1';
const BASE_PORT = 4273;
const PORT_TRIES = 20;
// Arquivos sem extensão que são texto puro (ex.: LICENSE).
const PLAIN_NAMES = new Set(['license', 'licence', 'readme', 'notice', 'copying']);

const MIME = {
  '': 'application/octet-stream',
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function sendText(res, status, text, extra = {}) {
  const body = Buffer.from(text, 'utf8');
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extra,
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendText(res, 405, 'Método não permitido.', { Allow: 'GET, HEAD' });
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost/').pathname);
  } catch {
    sendText(res, 400, 'Endereço inválido.');
    return;
  }
  if (pathname.includes('\0')) {
    sendText(res, 400, 'Endereço inválido.');
    return;
  }
  if (pathname.endsWith('/')) pathname += 'index.html';

  const filePath = path.resolve(ROOT, `.${pathname}`);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    sendText(res, 403, 'Acesso negado.');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      sendText(res, 404, 'Arquivo não encontrado.');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const type = ext === '' && PLAIN_NAMES.has(path.basename(filePath).toLowerCase())
      ? 'text/plain; charset=utf-8'
      : MIME[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stat.size,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      res.destroy();
    });
    stream.pipe(res);
  });
});

/** True se algo já aceita conexões em 127.0.0.1:port ou [::1]:port. */
function portaOcupada(port) {
  const hosts = ['127.0.0.1', '::1'];
  return Promise.all(
    hosts.map(
      (host) =>
        new Promise((resolve) => {
          let done = false;
          const finish = (busy) => {
            if (done) return;
            done = true;
            sock.destroy();
            resolve(busy);
          };
          const sock = net.connect({ host, port });
          sock.setTimeout(250);
          sock.once('connect', () => finish(true));
          sock.once('timeout', () => finish(false));
          sock.once('error', () => finish(false));
        })
    )
  ).then((results) => results.some(Boolean));
}

function tentarOuvir(port) {
  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.off('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, HOST);
  });
}

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore', detached: true, windowsHide: true }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { stdio: 'ignore', detached: true }).unref();
    } else {
      spawn('xdg-open', [url], { stdio: 'ignore', detached: true }).unref();
    }
  } catch {
    /* se não der para abrir o navegador, o usuário abre manualmente */
  }
}

async function main() {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
    console.error('Não encontrei o index.html ao lado deste servidor.');
    console.error(`Coloque servidor-local.mjs na mesma pasta do Cúpula Meta (${ROOT}).`);
    process.exit(1);
  }

  for (let port = BASE_PORT; port < BASE_PORT + PORT_TRIES; port++) {
    if (await portaOcupada(port)) continue;
    try {
      await tentarOuvir(port);
    } catch (err) {
      if (err && (err.code === 'EADDRINUSE' || err.code === 'EACCES')) continue;
      console.error('Não foi possível iniciar o servidor local.');
      process.exit(2);
    }

    const url = `http://localhost:${port}/`;
    console.log('');
    console.log('  Cúpula Meta · servidor local');
    console.log('  ' + '-'.repeat(40));
    console.log(`  Site:   ${url}`);
    console.log(`  Pasta:  ${ROOT}`);
    console.log(`  Motor:  Node.js ${process.version}`);
    console.log('  Encerre com Ctrl+C ou feche esta janela.');
    console.log('');
    if (!process.argv.includes('--no-browser')) setTimeout(() => openBrowser(url), 600);
    return;
  }

  console.error(`Não encontrei porta livre entre ${BASE_PORT} e ${BASE_PORT + PORT_TRIES - 1}.`);
  console.error('Feche outros servidores locais e tente de novo.');
  process.exit(2);
}

server.on('error', (err) => {
  console.error('Erro no servidor local:', err && err.code ? err.code : err);
});

function shutdown() {
  console.log('\nServidor encerrado.');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 300).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main();
