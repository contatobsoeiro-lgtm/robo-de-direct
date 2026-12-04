// Painel de leads: servidor local. Atende so o proprio computador (127.0.0.1).
// As automacoes rodam na nuvem do Zernio; este servidor so serve a tela e conversa com a API.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { atender } from './rotas.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const TELA = path.join(AQUI, 'tela');
const DEMO = process.argv.includes('--demo');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const LIMITE_CORPO = 200_000;

function lerCorpo(req) {
  return new Promise((ok, erro) => {
    let tam = 0; const partes = [];
    req.on('data', (p) => { tam += p.length; if (tam > LIMITE_CORPO) { erro(new Error('Pedido grande demais.')); req.destroy(); } else partes.push(p); });
    req.on('end', () => { if (!partes.length) return ok(null); try { ok(JSON.parse(Buffer.concat(partes).toString('utf8'))); } catch { erro(new Error('Não entendi os dados enviados.')); } });
    req.on('error', erro);
  });
}

function responder(res, status, corpo, tipo = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': tipo, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  res.end(typeof corpo === 'string' || Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo));
}

const servidor = http.createServer(async (req, res) => {
  try {
    // so aceita pedidos feitos para o endereco local (protege contra sites que tentam falar com o painel)
    const host = String(req.headers.host || '').replace(/:\d+$/, '');
    if (host !== '127.0.0.1' && host !== 'localhost') return responder(res, 403, { erro: 'Este painel só abre no próprio computador.' });
    const origem = req.headers.origin;
    if (origem && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origem)) return responder(res, 403, { erro: 'Origem não permitida.' });

    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname.startsWith('/api/')) {
      const corpo = ['POST', 'PATCH', 'PUT'].includes(req.method) ? await lerCorpo(req) : null;
      const r = await atender({ metodo: req.method, caminho: url.pathname, busca: url.searchParams, corpo, pasta: AQUI, demo: DEMO });
      return responder(res, r.status, r.json);
    }
    if (req.method !== 'GET') return responder(res, 405, { erro: 'Método não aceito.' });
    let nome = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    // logo fica na pasta do painel (logo.svg ou logo.png); o resto, em tela/
    const base = /^logo\.(svg|png|jpg)$/.test(nome) ? AQUI : TELA;
    const arquivo = path.join(base, nome);
    if (!arquivo.startsWith(base + path.sep)) return responder(res, 404, 'Não achei.', 'text/plain; charset=utf-8');
    const dados = await readFile(arquivo).catch(() => null);
    if (!dados) return responder(res, 404, 'Não achei.', 'text/plain; charset=utf-8');
    responder(res, 200, dados, TIPOS[path.extname(arquivo)] || 'application/octet-stream');
  } catch (e) {
    responder(res, 500, { erro: e.message || 'Algo deu errado no painel.' });
  }
});

function abrir(porta, tentativas = 10) {
  servidor.once('error', (e) => { if (e.code === 'EADDRINUSE' && tentativas > 0) abrir(porta + 1, tentativas - 1); else { console.error('Não consegui abrir o painel:', e.message); process.exit(1); } });
  servidor.listen(porta, '127.0.0.1', () => console.log(`Painel aberto em http://127.0.0.1:${porta}${DEMO ? '  (modo demonstração, com dados de exemplo)' : ''}`));
}
abrir(Number(process.env.PORTA) || 4747);
