// Painel de leads: tudo que a tela pede passa por aqui.
// So existem as rotas abaixo. Nao ha repasse aberto para a API do Zernio.
//
//   GET    /api/situacao               marca, conta ligada, modo demonstracao
//   POST   /api/conexao/testar         { chave }  confere a chave e lista os Instagrams
//   POST   /api/conexao/salvar         { chave, accountId, profileId, username }  grava no .env
//   GET    /api/robos                  automacoes comentou > direct, com numeros
//   POST   /api/robos                  cria uma automacao (com botao de aceite, so seguidores ou direto)
//   PATCH  /api/robos/:id              { ativo } liga ou desliga
//   DELETE /api/robos/:id              apaga
//   GET    /api/robos/:id/historico    quem comentou e o que aconteceu
//   GET    /api/funis                  funis da conta, com numeros
//   POST   /api/funis                  cria um funil de captura (comentou > pede o WhatsApp)
//   GET    /api/funis/:id              o funil com as etapas
//   PATCH  /api/funis/:id              { name, nodes }  salva textos
//   DELETE /api/funis/:id              apaga
//   POST   /api/funis/:id/ligar        { ativo }
//   GET    /api/funis/:id/pessoas      quem passou pelo funil e onde parou
//   GET    /api/leads                  quem deixou o WhatsApp

import { readFile, writeFile, chmod } from 'node:fs/promises';
import path from 'node:path';

const API = 'https://zernio.com/api/v1';
export const ETIQUETA_LEAD = 'lead-whatsapp';
export const ETIQUETA_DIRECT = 'quer-direct';
const NUMERO = '(\\d[\\s().+-]*){10,13}';
const PARECE_NUMERO = new RegExp(NUMERO);
const arrobas = new Map(); // conversa -> @, guardado enquanto o painel esta aberto

// ---------- .env ----------
async function lerEnv(pasta) {
  const txt = await readFile(path.join(pasta, '.env'), 'utf8').catch(() => '');
  const env = {};
  for (const linha of txt.split(/\r?\n/)) { const m = linha.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m) env[m[1]] = m[2].replace(/^"(.*)"$/, '$1'); }
  return env;
}
async function gravarEnv(pasta, env) {
  const arq = path.join(pasta, '.env');
  await writeFile(arq, Object.entries(env).map(([k, v]) => `${k}=${v}`).join('\n') + '\n', { mode: 0o600 });
  await chmod(arq, 0o600).catch(() => {});
}

// ---------- Zernio ----------
function cliente(chave) {
  return async (metodo, caminho, corpo) => {
    let r;
    try {
      r = await fetch(API + caminho, { method: metodo, headers: { Authorization: 'Bearer ' + chave, ...(corpo ? { 'Content-Type': 'application/json' } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined, signal: AbortSignal.timeout(20000) });
    } catch (e) { return { status: 502, json: { erro: 'Não consegui falar com o Zernio. Confira a internet e tente de novo.' } }; }
    const json = await r.json().catch(() => ({}));
    if (r.status >= 400) json.erro = traduzir(r.status, json);
    return { status: r.status, json };
  };
}
function traduzir(status, j) {
  const original = j?.error?.message || j?.error || j?.message || '';
  if (status === 401) return 'O Zernio não reconheceu a chave. Crie uma nova em Home > Manage keys > Create key e conecte de novo.';
  if (status === 402) return 'O Zernio pediu um cartão cadastrado para continuar (passou do limite grátis).';
  if (status === 429) return 'Muitos pedidos seguidos. Espere um minuto e tente de novo.';
  if (status >= 500) return 'O Zernio está fora do ar no momento. Tente de novo em alguns minutos.';
  return typeof original === 'string' && original ? original : 'O Zernio recusou o pedido.';
}
const idDe = (x) => (x && typeof x === 'object' ? x._id || x.id : x) || null;
async function emLotes(itens, fn, n = 6) {
  const saida = new Array(itens.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, itens.length) }, async () => { while (i < itens.length) { const k = i++; saida[k] = await fn(itens[k]); } }));
  return saida;
}

// ---------- receita do funil de captura ----------
export function montarFunil(f) {
  const texto = (t) => ({ messageType: 'text', text: t });
  const temNumero = (variavel) => ({ rules: [{ id: 'tem_numero', variable: variavel, operator: 'matches', value: NUMERO }] });
  const final = texto(f.agradecimento);
  if (f.linkBotao) final.buttons = [{ type: 'url', title: f.textoBotao || 'Abrir', url: f.linkBotao }];
  const nodes = [
    { id: 'inicio', type: 'trigger', config: { triggerType: 'comment', comment: { keywords: f.palavras, matchType: 'contains' }, cooldownHours: 24 } },
    { id: 'publica', type: 'reply_to_comment', config: { text: f.respostasPublicas[0], variations: f.respostasPublicas.slice(1, 6) } },
    { id: 'pede', type: 'send_message', config: texto(f.pergunta) },
    { id: 'espera1', type: 'wait_for_reply', config: { saveAs: 'whats1', timeoutMinutes: f.horas * 60 } },
    { id: 'confere1', type: 'condition', config: temNumero('whats1') },
    { id: 'guarda1', type: 'set_field', config: { fields: { whatsapp: '{{whats1}}' } } },
    { id: 'pede2', type: 'send_message', config: texto(f.repergunta) },
    { id: 'espera2', type: 'wait_for_reply', config: { saveAs: 'whats2', timeoutMinutes: f.horas * 60 } },
    { id: 'confere2', type: 'condition', config: temNumero('whats2') },
    { id: 'guarda2', type: 'set_field', config: { fields: { whatsapp: '{{whats2}}' } } },
    { id: 'etiqueta', type: 'add_tag', config: { tag: ETIQUETA_LEAD } },
    { id: 'entrega', type: 'send_message', config: final },
    { id: 'prefere_direct', type: 'add_tag', config: { tag: ETIQUETA_DIRECT } },
    { id: 'fim', type: 'end' },
  ];
  const liga = (source, target, sourceHandle) => ({ id: `${source}>${target}`, source, target, ...(sourceHandle ? { sourceHandle } : {}) });
  const edges = [
    liga('inicio', 'publica'), liga('publica', 'pede'), liga('pede', 'espera1'),
    liga('espera1', 'confere1', 'reply'), liga('espera1', 'fim', 'timeout'),
    liga('confere1', 'guarda1', 'tem_numero'), liga('confere1', 'pede2', 'default'),
    liga('guarda1', 'etiqueta'),
    liga('pede2', 'espera2'), liga('espera2', 'confere2', 'reply'), liga('espera2', 'fim', 'timeout'),
    liga('confere2', 'guarda2', 'tem_numero'), liga('confere2', 'prefere_direct', 'default'),
    liga('guarda2', 'etiqueta'), liga('etiqueta', 'entrega'), liga('entrega', 'fim'), liga('prefere_direct', 'fim'),
  ];
  return { name: f.nome, description: 'Funil de captura: comentou, deixa o WhatsApp no direct.', nodes, edges };
}

// ---------- receita da automacao comentou > direct ----------
export function montarRobo(c) {
  const erros = [], limpo = (s) => String(s ?? '').trim();
  const lista = (v, sep) => (Array.isArray(v) ? v : String(v || '').split(sep)).map(limpo).filter(Boolean);
  const r = { nome: limpo(c?.nome), palavras: lista(c?.palavras, ',').slice(0, 10), publicas: lista(c?.respostasPublicas, '\n').slice(0, 6),
    entrega: ['toque', 'seguidores', 'direto'].includes(c?.entrega) ? c.entrega : 'toque', convite: limpo(c?.convite), rotuloAceite: limpo(c?.rotuloAceite),
    bloqueadas: lista(c?.bloqueadas, ',').slice(0, 20), digitaErrado: c?.digitaErrado !== false, naoSegue: limpo(c?.naoSegue), mensagem: limpo(c?.mensagem), link: limpo(c?.linkBotao), textoBotao: limpo(c?.textoBotao) };
  if (!r.nome) erros.push('Dê um nome à automação.');
  if (!r.palavras.length) erros.push('Coloque pelo menos uma palavra-chave.');
  if (r.publicas.length < 3) erros.push('Escreva pelo menos 3 respostas públicas diferentes (uma por linha).');
  if (!r.mensagem) erros.push('Escreva a mensagem que entrega o link.');
  else if (r.mensagem.length > (r.link ? 640 : 1000)) erros.push('A mensagem de entrega está longa demais.');
  if (r.link && !/^https:\/\/\S+$/.test(r.link)) erros.push('O link precisa começar com https://');
  if (r.link && (!r.textoBotao || r.textoBotao.length > 20)) erros.push('O texto do botão do link é obrigatório e tem até 20 caracteres.');
  if (r.entrega !== 'direto') {
    if (!r.convite) erros.push('Escreva a primeira mensagem, a que vai com o botão de aceite.');
    else if (r.convite.length > 640) erros.push('A primeira mensagem tem até 640 caracteres.');
    if (!r.rotuloAceite || r.rotuloAceite.length > 20) erros.push('O botão de aceite é obrigatório e tem até 20 caracteres.');
  }
  if (r.entrega === 'seguidores' && !r.naoSegue) erros.push('Escreva o que dizer para quem ainda não segue.');
  const corpo = { name: r.nome, trigger: 'comment', keywords: r.palavras, matchMode: r.digitaErrado ? 'word' : 'contains', typoTolerance: r.digitaErrado, excludeKeywords: r.bloqueadas, dmMessage: r.mensagem,
    commentReply: r.publicas[0], commentReplyVariations: r.publicas.slice(1), isActive: Boolean(c?.ligar) };
  if (r.link) corpo.buttons = [{ type: 'url', title: r.textoBotao, url: r.link }];
  if (r.entrega === 'toque') { corpo.audience = { tapToUnlock: true }; corpo.followGate = { message: r.convite, buttonLabel: r.rotuloAceite }; }
  if (r.entrega === 'seguidores') { corpo.audience = { followerStatus: 'follower', whenUnknown: 'verify' }; corpo.followGate = { message: r.convite, buttonLabel: r.rotuloAceite, notFollowingMessage: r.naoSegue }; }
  return { corpo, erros };
}
const entregaDe = (a) => (a.audience?.tapToUnlock ? 'toque' : a.audience?.followerStatus === 'follower' ? 'seguidores' : 'direto');

function validarFunil(c) {
  const erros = [];
  const limpo = (s) => String(s ?? '').trim();
  const f = {
    nome: limpo(c?.nome),
    palavras: (Array.isArray(c?.palavras) ? c.palavras : String(c?.palavras || '').split(',')).map(limpo).filter(Boolean).slice(0, 10),
    respostasPublicas: (Array.isArray(c?.respostasPublicas) ? c.respostasPublicas : String(c?.respostasPublicas || '').split('\n')).map(limpo).filter(Boolean).slice(0, 6),
    pergunta: limpo(c?.pergunta), repergunta: limpo(c?.repergunta), agradecimento: limpo(c?.agradecimento),
    linkBotao: limpo(c?.linkBotao), textoBotao: limpo(c?.textoBotao), horas: Number(c?.horas) || 24,
  };
  if (!f.nome) erros.push('Dê um nome ao funil.');
  if (!f.palavras.length) erros.push('Coloque pelo menos uma palavra-chave.');
  if (f.respostasPublicas.length < 3) erros.push('Escreva pelo menos 3 respostas públicas diferentes (uma por linha). Resposta igual pra todo mundo parece spam.');
  for (const [campo, nome] of [['pergunta', 'A mensagem que pede o WhatsApp'], ['repergunta', 'A segunda tentativa'], ['agradecimento', 'A mensagem final']]) {
    if (!f[campo]) erros.push(`${nome} não pode ficar vazia.`);
    else if (f[campo].length > (campo === 'agradecimento' && f.linkBotao ? 640 : 1000)) erros.push(`${nome} está longa demais.`);
  }
  if (f.linkBotao && !/^https:\/\/\S+$/.test(f.linkBotao)) erros.push('O link do botão precisa começar com https://');
  if (f.linkBotao && (!f.textoBotao || f.textoBotao.length > 20)) erros.push('O texto do botão é obrigatório e tem até 20 caracteres.');
  if (!(f.horas >= 1 && f.horas <= 24)) erros.push('O tempo de espera vai de 1 a 24 horas.');
  return { f, erros };
}

// ---------- dados de exemplo (modo demonstracao) ----------
const agora = () => new Date().toISOString();
const DEMO = {
  robos: [
    { id: 'robo-1', name: 'GUIA | checklist de marmitas', trigger: 'comment', keywords: ['guia'], isActive: true, entrega: 'toque', stats: { triggered: 312, followGateSent: 301, followGatePassed: 248, dmsSent: 248, dmsFailed: 3, linkClicks: 191 } },
    { id: 'robo-2', name: 'AULA | link da aula gratuita', trigger: 'comment', keywords: ['aula', 'quero'], isActive: true, entrega: 'seguidores', stats: { triggered: 128, followGateSent: 120, followGatePassed: 84, dmsSent: 84, dmsFailed: 0, linkClicks: 59 } },
    { id: 'robo-3', name: 'PLANILHA | antiga', trigger: 'comment', keywords: ['planilha'], isActive: false, entrega: 'direto', stats: { triggered: 46, followGateSent: 0, followGatePassed: 0, dmsSent: 44, dmsFailed: 2, linkClicks: 21 } },
  ],
  funis: [
    { id: 'demo-1', name: 'Funil GUIA | pede o WhatsApp', description: 'Comentou GUIA: deixa o WhatsApp e recebe o guia.', status: 'active', totalStarted: 142, totalCompleted: 118, totalExited: 6, esperando: 9, gatilho: { tipo: 'comment', palavras: ['guia'], modo: 'contains', post: null, cooldown: 24 }, etiquetas: [ETIQUETA_LEAD, ETIQUETA_DIRECT], contagemEtiquetas: { [ETIQUETA_LEAD]: 87, [ETIQUETA_DIRECT]: 11 } },
    { id: 'demo-2', name: 'Funil AGENDA | consulta', description: 'Comentou AGENDA: deixa o WhatsApp para a secretária chamar.', status: 'paused', totalStarted: 31, totalCompleted: 27, totalExited: 1, esperando: 0, gatilho: { tipo: 'comment', palavras: ['agenda', 'consulta'], modo: 'contains', post: null, cooldown: 24 }, etiquetas: [ETIQUETA_LEAD], contagemEtiquetas: { [ETIQUETA_LEAD]: 87 } },
  ],
  leads: [
    { nome: 'Maria Clara', arroba: 'maria.cria', whatsapp: '27 99999-0000', desde: agora() },
    { nome: 'Ana Paula', arroba: 'ana.social', whatsapp: '(11) 98888-1111', desde: agora() },
    { nome: 'Juliana', arroba: 'ju.nutri', whatsapp: '21977772222', desde: agora() },
  ],
};

// ---------- porta de entrada ----------
export async function atender({ metodo, caminho, corpo, pasta, demo }) {
  const env = demo ? {} : await lerEnv(pasta);
  const conectado = demo || Boolean(env.ZERNIO_CHAVE && env.ZERNIO_CONTA && env.ZERNIO_PERFIL);
  let m;

  if (caminho === '/api/situacao' && metodo === 'GET') {
    const marca = JSON.parse(await readFile(path.join(pasta, 'marca.json'), 'utf8').catch(() => '{}'));
    return { status: 200, json: { demo, conectado, usuario: demo ? 'sua.marca' : env.ZERNIO_USUARIO || null, marca } };
  }

  if (caminho === '/api/conexao/testar' && metodo === 'POST') {
    if (demo) return { status: 200, json: { contas: [{ accountId: 'demo', profileId: 'demo', username: 'sua.marca' }] } };
    const chave = String(corpo?.chave || '').trim() || env.ZERNIO_CHAVE;
    if (!chave) return { status: 400, json: { erro: 'Cole a chave do Zernio.' } };
    const r = await cliente(chave)('GET', '/accounts');
    if (r.status !== 200) return r;
    const contas = (r.json.accounts || r.json.data || []).filter((a) => a.platform === 'instagram' && a.isActive !== false)
      .map((a) => ({ accountId: idDe(a), profileId: idDe(a.profileId) || idDe(a.profile), username: a.username || a.displayName || 'instagram' }));
    if (!contas.length) return { status: 400, json: { erro: 'A chave funciona, mas não achei nenhum Instagram conectado. No Zernio: Connections > New Connection > Instagram.' } };
    return { status: 200, json: { contas } };
  }

  if (caminho === '/api/conexao/salvar' && metodo === 'POST') {
    if (demo) return { status: 200, json: { ok: true } };
    const chave = String(corpo?.chave || '').trim() || env.ZERNIO_CHAVE;
    const ok = (s) => typeof s === 'string' && /^[\w.-]{1,80}$/.test(s);
    if (!chave || /\s/.test(chave) || !ok(corpo?.accountId) || !ok(corpo?.profileId)) return { status: 400, json: { erro: 'Faltou a chave ou a conta.' } };
    await gravarEnv(pasta, { ZERNIO_CHAVE: chave, ZERNIO_CONTA: corpo.accountId, ZERNIO_PERFIL: corpo.profileId, ZERNIO_USUARIO: ok(corpo.username) ? corpo.username : '' });
    return { status: 200, json: { ok: true } };
  }

  if (!conectado) return { status: 409, json: { erro: 'O painel ainda não está conectado ao Zernio.', precisaConectar: true } };
  const z = demo ? null : cliente(env.ZERNIO_CHAVE);
  const conta = env.ZERNIO_CONTA, perfil = env.ZERNIO_PERFIL;

  async function arrobaDaConversa(id) {
    if (!id) return null;
    if (arrobas.has(id)) return arrobas.get(id);
    const c = await z('GET', `/inbox/conversations/${id}?accountId=${conta}`);
    const u = c.json?.data?.participantUsername || null;
    if (c.status === 200) arrobas.set(id, u);
    return u;
  }

  // ----- automacoes comentou > direct -----
  if (caminho === '/api/robos' && metodo === 'GET') {
    if (demo) return { status: 200, json: { robos: DEMO.robos } };
    const l = await z('GET', `/comment-automations?profileId=${perfil}`);
    if (l.status !== 200) return l;
    const robos = (l.json.automations || []).filter((a) => !a.accountId || idDe(a.accountId) === conta)
      .map((a) => ({ id: idDe(a), name: a.name, trigger: a.trigger, keywords: a.keywords || [], isActive: a.isActive !== false, entrega: entregaDe(a), post: a.platformPostId || null, stats: a.stats || {} }));
    return { status: 200, json: { robos } };
  }
  if (caminho === '/api/robos' && metodo === 'POST') {
    const { corpo: novo, erros } = montarRobo(corpo);
    if (erros.length) return { status: 400, json: { erro: erros.join('\n') } };
    if (demo) { DEMO.robos.unshift({ id: 'robo-' + Date.now(), name: novo.name, trigger: 'comment', keywords: novo.keywords, isActive: novo.isActive, entrega: entregaDe(novo), stats: {} }); return { status: 200, json: { ok: true, ligado: novo.isActive } }; }
    const r = await z('POST', '/comment-automations', { profileId: perfil, accountId: conta, ...novo });
    if (r.status >= 300) return r;
    return { status: 200, json: { ok: true, ligado: novo.isActive, aviso: (r.json.warnings || []).join(' ') || undefined } };
  }
  if ((m = caminho.match(/^\/api\/robos\/([\w-]+)\/historico$/)) && metodo === 'GET') {
    if (demo) return { status: 200, json: { total: 4, foraDaPalavra: 2, registros: [
      { arroba: 'maria.cria', nome: 'Maria Clara', texto: 'guia', quando: agora(), status: 'sent', cliques: 1 },
      { arroba: 'ana.social', nome: 'Ana Paula', texto: 'quero o guia!', quando: agora(), status: 'gated', cliques: 0 },
      { arroba: 'ju.nutri', nome: 'Juliana', texto: 'GUIA', quando: agora(), status: 'skipped', motivo: 'já recebeu antes', cliques: 0 },
      { arroba: 'carol.fit', nome: 'Carol', texto: 'guia', quando: agora(), status: 'failed', motivo: 'a pessoa não aceita mensagens', cliques: 0 },
    ] } };
    const l = await z('GET', `/comment-automations/${m[1]}/logs?limit=100`);
    if (l.status !== 200) return l;
    const registros = (l.json.logs || []).map((g) => ({ arroba: g.commenterUsername || null, nome: g.commenterName || null, texto: g.commentText || '', quando: g.createdAt, status: g.status, motivo: g.error || null, cliques: g.clickCount || 0 }));
    return { status: 200, json: { registros, total: l.json.pagination?.total ?? registros.length, foraDaPalavra: l.json.misses?.total ?? 0 } };
  }
  if ((m = caminho.match(/^\/api\/robos\/([\w-]+)$/))) {
    if (demo) { const i = DEMO.robos.findIndex((x) => x.id === m[1]); if (i >= 0) { if (metodo === 'DELETE') DEMO.robos.splice(i, 1); else DEMO.robos[i].isActive = Boolean(corpo?.ativo); } return { status: 200, json: { ok: true } }; }
    if (metodo === 'DELETE') return z('DELETE', `/comment-automations/${m[1]}`);
    if (metodo === 'PATCH') return z('PATCH', `/comment-automations/${m[1]}`, { isActive: Boolean(corpo?.ativo) });
  }

  // ----- lista de funis -----
  if (caminho === '/api/funis' && metodo === 'GET') {
    if (demo) return { status: 200, json: { funis: DEMO.funis, leads: 87 } };
    const lista = await z('GET', `/workflows?profileId=${perfil}&limit=100`);
    if (lista.status !== 200) return lista;
    const daConta = (lista.json.workflows || []).filter((w) => !w.accountId || idDe(w.accountId) === conta);
    const funis = await emLotes(daConta, async (w) => {
      const id = idDe(w);
      const [d, esp] = await Promise.all([z('GET', `/workflows/${id}`), z('GET', `/workflows/${id}/executions?status=waiting&limit=1`)]);
      const wf = d.json?.workflow || {};
      const t = (wf.nodes || []).find((n) => n.type === 'trigger')?.config || {};
      const tipo = t.triggerType || 'inbound_message';
      const cfg = tipo === 'comment' ? t.comment || {} : t;
      const etiquetas = [...new Set((wf.nodes || []).filter((n) => n.type === 'add_tag').map((n) => n.config?.tag || n.config?.tagName).filter(Boolean))];
      return { ...w, id, esperando: esp.json?.pagination?.total ?? 0, etiquetas, gatilho: { tipo, palavras: cfg.keywords || [], modo: cfg.matchType || 'any', post: cfg.platformPostId || null, cooldown: t.cooldownHours || null } };
    });
    const todas = [...new Set([ETIQUETA_LEAD, ...funis.flatMap((f) => f.etiquetas)])];
    const totais = {};
    await emLotes(todas, async (tag) => { const c = await z('GET', `/contacts?accountId=${conta}&tag=${encodeURIComponent(tag)}&limit=1`); totais[tag] = c.json?.pagination?.total ?? null; });
    for (const f of funis) f.contagemEtiquetas = Object.fromEntries(f.etiquetas.map((t) => [t, totais[t]]));
    return { status: 200, json: { funis, leads: totais[ETIQUETA_LEAD] } };
  }

  // ----- criar funil de captura -----
  if (caminho === '/api/funis' && metodo === 'POST') {
    const { f, erros } = validarFunil(corpo);
    if (erros.length) return { status: 400, json: { erro: erros.join('\n') } };
    const receita = montarFunil(f);
    if (demo) { DEMO.funis.unshift({ id: 'demo-' + Date.now(), name: f.nome, description: receita.description, status: corpo?.ligar ? 'active' : 'draft', totalStarted: 0, totalCompleted: 0, totalExited: 0, esperando: 0, gatilho: { tipo: 'comment', palavras: f.palavras, modo: 'contains', post: null, cooldown: 24 }, etiquetas: [ETIQUETA_LEAD, ETIQUETA_DIRECT], contagemEtiquetas: {} }); return { status: 200, json: { ok: true, ligado: Boolean(corpo?.ligar) } }; }
    const criado = await z('POST', '/workflows', { profileId: perfil, accountId: conta, platform: 'instagram', ...receita });
    if (criado.status >= 300) return criado;
    const id = idDe(criado.json.workflow) || idDe(criado.json);
    if (!corpo?.ligar || !id) return { status: 200, json: { ok: true, id, ligado: false } };
    const liga = await z('POST', `/workflows/${id}/activate`);
    if (liga.status >= 300) return { status: 200, json: { ok: true, id, ligado: false, aviso: 'O funil foi criado, mas não consegui ligar: ' + liga.json.erro } };
    return { status: 200, json: { ok: true, id, ligado: true } };
  }

  // ----- pessoas que passaram pelo funil -----
  if ((m = caminho.match(/^\/api\/funis\/([\w-]+)\/pessoas$/)) && metodo === 'GET') {
    if (demo) return { status: 200, json: { total: 3, pessoas: [
      { arroba: 'maria.cria', nome: 'Maria Clara', quando: agora(), situacao: 'coletado', whatsapp: '27 99999-0000', texto: 'guia', origem: 'comentário', respostas: ['27 99999-0000'] },
      { arroba: 'ana.social', nome: 'Ana Paula', quando: agora(), situacao: 'esperando', whatsapp: null, texto: 'quero o guia', origem: 'comentário', respostas: [] },
      { arroba: 'carol.fit', nome: 'Carol', quando: agora(), situacao: 'direct', whatsapp: null, texto: 'guia', origem: 'comentário', respostas: ['prefiro por aqui', 'pode ser no direct?'] },
    ] } };
    const [ex, wf] = await Promise.all([z('GET', `/workflows/${m[1]}/executions?limit=100`), z('GET', `/workflows/${m[1]}`)]);
    if (ex.status !== 200) return ex;
    const nos = Object.fromEntries((wf.json?.workflow?.nodes || []).map((n) => [n.id, n]));
    const pessoas = await emLotes(ex.json.executions || [], async (e) => {
      const v = e.variables || {};
      const respostas = Object.entries(v).filter(([k, x]) => typeof x === 'string' && /^whats/.test(k)).map(([, x]) => x);
      const numero = respostas.find((x) => PARECE_NUMERO.test(x)) || null;
      const situacao = e.status === 'failed' ? 'falhou' : e.status === 'waiting' || e.status === 'running' ? 'esperando' : numero ? 'coletado'
        : e.status === 'exited' ? 'saiu' : respostas.length >= 2 ? 'direct' : respostas.length === 0 ? 'nao_respondeu' : 'terminou';
      return { arroba: await arrobaDaConversa(e.conversationId), nome: v.contact?.name || null, quando: e.createdAt, situacao, whatsapp: numero, respostas,
        texto: v.comment?.text || v.triggerText || '', origem: v.comment?.id ? 'comentário' : 'direct', etapa: nos[e.currentNodeId]?.type || null,
        erro: e.lastError?.message || (typeof e.lastError === 'string' ? e.lastError : null) };
    });
    return { status: 200, json: { pessoas, total: ex.json.pagination?.total ?? pessoas.length } };
  }

  // ----- ligar / desligar -----
  if ((m = caminho.match(/^\/api\/funis\/([\w-]+)\/ligar$/)) && metodo === 'POST') {
    if (demo) { const f = DEMO.funis.find((x) => x.id === m[1]); if (f) f.status = corpo?.ativo ? 'active' : 'paused'; return { status: 200, json: { ok: true } }; }
    return z('POST', `/workflows/${m[1]}/${corpo?.ativo ? 'activate' : 'pause'}`);
  }

  // ----- ver, salvar, apagar -----
  if ((m = caminho.match(/^\/api\/funis\/([\w-]+)$/))) {
    const id = m[1];
    if (demo) {
      if (metodo === 'GET') { const r = montarFunil({ nome: 'Funil GUIA', palavras: ['guia'], respostasPublicas: ['Te chamei no direct 💜', 'Acabei de te mandar mensagem!', 'Olha o direct 👀'], pergunta: 'Oi! Me passa seu WhatsApp com DDD que eu te mando o guia por lá?', repergunta: 'Não achei um número aí. Manda só os números, com DDD?', agradecimento: 'Anotado! Aqui está o seu guia.', linkBotao: 'https://exemplo.com/guia', textoBotao: 'Abrir o guia', horas: 24 }); return { status: 200, json: { workflow: { ...DEMO.funis.find((x) => x.id === id), ...r, entryNodeId: 'inicio' } } }; }
      if (metodo === 'DELETE') { const i = DEMO.funis.findIndex((x) => x.id === id); if (i >= 0) DEMO.funis.splice(i, 1); }
      return { status: 200, json: { ok: true } };
    }
    if (metodo === 'GET') return z('GET', `/workflows/${id}`);
    if (metodo === 'DELETE') return z('DELETE', `/workflows/${id}`);
    if (metodo === 'PATCH') {
      // o Zernio so aceita mexer nas etapas com o funil desligado: desliga, salva e religa
      const atual = await z('GET', `/workflows/${id}`);
      if (atual.status !== 200) return atual;
      const wf = atual.json.workflow;
      const estavaLigado = wf.status === 'active';
      if (estavaLigado) { const p = await z('POST', `/workflows/${id}/pause`); if (p.status >= 300) return p; }
      const salvo = await z('PATCH', `/workflows/${id}`, { name: String(corpo?.name || wf.name).slice(0, 120), nodes: Array.isArray(corpo?.nodes) ? corpo.nodes : wf.nodes, edges: wf.edges });
      const volta = estavaLigado ? await z('POST', `/workflows/${id}/activate`) : null;
      if (salvo.status >= 300) return { status: salvo.status, json: { erro: 'Não salvei: ' + salvo.json.erro + (estavaLigado ? (volta?.status < 300 ? ' (o funil continua ligado, como antes)' : ' ATENÇÃO: o funil ficou DESLIGADO. Ligue de novo.') : '') } };
      if (volta && volta.status >= 300) return { status: volta.status, json: { erro: 'Salvei, mas não consegui religar o funil. Ligue de novo no painel.' } };
      return { status: 200, json: { ok: true, religado: estavaLigado } };
    }
  }

  // ----- leads -----
  if (caminho === '/api/leads' && metodo === 'GET') {
    if (demo) return { status: 200, json: { leads: DEMO.leads } };
    const todos = [];
    for (let skip = 0; skip < 2000; skip += 100) {
      const c = await z('GET', `/contacts?accountId=${conta}&tag=${ETIQUETA_LEAD}&limit=100&skip=${skip}`);
      if (c.status !== 200) return c;
      todos.push(...(c.json.contacts || []));
      if (!c.json.pagination?.hasMore) break;
    }
    const leads = await emLotes(todos, async (k) => {
      const ch = await z('GET', `/contacts/${idDe(k)}/channels`);
      const conversa = (ch.json?.channels || []).find((x) => idDe(x.accountId) === conta)?.conversationId;
      return { nome: k.name, arroba: await arrobaDaConversa(conversa), whatsapp: k.customFields?.whatsapp || null, desde: k.createdAt };
    });
    return { status: 200, json: { leads } };
  }

  return { status: 404, json: { erro: 'Não conheço esse pedido.' } };
}
