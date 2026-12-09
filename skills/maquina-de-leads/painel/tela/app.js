// Painel de leads: a tela. Fala só com o servidor local (/api/...). A chave do Zernio nunca chega aqui.
'use strict';

const el = (s, raiz = document) => raiz.querySelector(s);
const limpa = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const estado = { sit: null, funis: null, robos: null, leadsTotal: null, aba: 'resumo' };
const TAG_LEAD = 'lead-whatsapp', TAG_DIRECT = 'quer-direct';

async function pedir(metodo, caminho, corpo) {
  const r = await fetch('/api' + caminho, { method: metodo, headers: corpo ? { 'Content-Type': 'application/json' } : {}, body: corpo ? JSON.stringify(corpo) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.erro || 'Algo deu errado.'); e.precisaConectar = j.precisaConectar; throw e; }
  return j;
}
let relogio;
function recado(texto, ruim) {
  const r = el('#recado'); r.textContent = texto; r.className = 'vis' + (ruim ? ' ruim' : '');
  clearTimeout(relogio); relogio = setTimeout(() => (r.className = ''), ruim ? 6000 : 3500);
}
const dataCurta = (s) => { if (!s) return ''; const d = new Date(s); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const noAr = (f) => f.status === 'active';
const erroHtml = (e) => `<div class="nota ruim">${limpa(e.message)}</div>`;

// ---------- marca ----------
function claroOuEscuro(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#fff';
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? '#1d1b22' : '#fff';
}
function aplicarMarca(m = {}) {
  const raiz = document.documentElement.style, c = m.cores || {};
  for (const [nome, v] of [['--escura', c.escura], ['--principal', c.principal], ['--apoio', c.apoio], ['--clara', c.clara], ['--f-titulo', m.fonteTitulo], ['--f-texto', m.fonteTexto]]) if (v) raiz.setProperty(nome, v);
  if (c.principal) raiz.setProperty('--sobre-principal', claroOuEscuro(c.principal));
  if (m.fontesGoogle) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?' + m.fontesGoogle; document.head.append(l); }
  const nome = m.nome || 'Painel de leads';
  el('#nomeMarca').textContent = nome; el('#slogan').textContent = m.slogan || ''; document.title = nome;
  const selo = el('#selo'); selo.textContent = nome.trim()[0]?.toUpperCase() || 'P';
  for (const arq of ['logo.svg', 'logo.png', 'logo.jpg']) { const img = new Image(); img.onload = () => { if (!selo.classList.contains('com-logo')) { selo.style.backgroundImage = `url(${arq})`; selo.classList.add('com-logo'); } }; img.src = arq; }
}

// ---------- navegacao ----------
const TELAS = { resumo: telaResumo, robos: telaRobos, 'novo-robo': telaNovoRobo, funis: telaFunis, leads: telaLeads, conexao: telaConexao, novo: telaNovoFunil };
const PAI = { novo: 'funis', 'novo-robo': 'robos' };
const comWhats = () => Boolean(estado.sit?.marca?.captarWhatsapp);
function ir(aba) {
  if (!estado.sit.conectado && aba !== 'conexao') aba = 'conexao';
  estado.aba = aba;
  document.querySelectorAll('#abas button').forEach((b) => b.classList.toggle('aqui', b.dataset.aba === (PAI[aba] || aba)));
  window.scrollTo(0, 0);
  TELAS[aba]().catch((e) => { if (e.precisaConectar) { estado.sit.conectado = false; ir('conexao'); } else el('#palco').innerHTML = erroHtml(e); });
  el('#palco').focus({ preventScroll: true });
}
document.addEventListener('click', (e) => { const vai = e.target.closest('[data-ir]'); if (vai) { e.preventDefault(); ir(vai.dataset.ir); } });
el('#abas').addEventListener('click', (e) => { const b = e.target.closest('button[data-aba]'); if (b) ir(b.dataset.aba); });

async function buscarFunis(forcar) {
  if (estado.funis && !forcar) return;
  const j = await pedir('GET', '/funis'); estado.funis = j.funis || []; estado.leadsTotal = j.leads ?? null;
}

// ---------- RESUMO ----------
function numeros() {
  const fs = estado.funis || [], soma = (c) => fs.reduce((s, f) => s + (Number(f[c]) || 0), 0);
  const entraram = soma('totalStarted'), leads = Math.min(estado.leadsTotal ?? 0, entraram), esperando = soma('esperando');
  const direct = fs.map((f) => f.contagemEtiquetas?.[TAG_DIRECT]).find((x) => x != null) ?? 0;
  return { fs, entraram, leads, esperando, direct, sumiram: Math.max(0, entraram - leads - direct - esperando) };
}
function avisoLateral() {
  const a = el('#avisoLateral'); if (!estado.funis) { a.hidden = true; return; }
  const { fs, direct, esperando } = numeros();
  const [titulo, texto, rotulo, destino] = !fs.length ? ['Comece por aqui', 'Crie um funil e escolha a palavra que as pessoas vão comentar.', 'Criar funil', 'novo']
    : direct ? ['Responda à mão', `${direct} ${direct === 1 ? 'pessoa preferiu' : 'pessoas preferiram'} conversar no direct e ${direct === 1 ? 'espera' : 'esperam'} uma resposta sua.`, 'Ver quem são', 'funis']
    : ['Tudo rodando', `${esperando} ${esperando === 1 ? 'pessoa ainda vai' : 'pessoas ainda vão'} responder. O painel cuida disso sozinho.`, 'Ver leads', 'leads'];
  a.innerHTML = `<strong>${titulo}</strong><p>${texto}</p><button class="bt mini" data-ir="${destino}">${rotulo}</button>`; a.hidden = false;
}
async function telaResumo() {
  if (!comWhats()) return resumoRobos();
  const p = el('#palco');
  p.innerHTML = `<div class="cabeca"><div><h1>Resumo</h1><p>Todos os funis somados, do comentário ao WhatsApp.</p></div><div class="lado"><button class="bt" id="recarregar">Atualizar</button><button class="bt forte" data-ir="novo">Novo funil</button></div></div><div class="caixa vazio">Carregando os números...</div>`;
  el('#recarregar').onclick = () => { estado.funis = null; ir('resumo'); };
  await buscarFunis(); avisoLateral();
  const { fs, entraram, leads, esperando, direct, sumiram } = numeros();
  if (!fs.length) { p.lastElementChild.outerHTML = `<div class="caixa vazio"><p>Você ainda não tem nenhum funil.</p><button class="bt forte" data-ir="novo">Criar o primeiro funil</button></div>`; return; }
  const pct = (n) => (entraram ? Math.round((n / entraram) * 100) : 0);
  const cartao = (tom, rotulo, valor, extra) => `<div class="cartao ${tom}"><span>${rotulo}</span><b>${valor}</b>${extra ? `<small>${extra}</small>` : ''}</div>`;
  const coluna = (tom, n, rotulo) => `<li><div class="haste"><em>${pct(n)}%</em><i class="${tom}" style="height:${Math.max(6, Math.round(pct(n) * 1.9))}px"></i></div><span>${rotulo}</span><small>${n} ${n === 1 ? 'pessoa' : 'pessoas'}</small></li>`;
  p.lastElementChild.outerHTML = `<div class="cartoes">
      ${cartao('', 'Comentaram a palavra', entraram)}
      ${cartao('tom-zap', 'WhatsApps coletados', leads, '<a href="#" data-ir="leads">Ver a lista</a>')}
      ${cartao('tom-marca', 'Deixaram o número', pct(leads) + '%', 'de quem comentou')}
      ${cartao('', 'Ainda vão responder', esperando)}
      ${cartao('', 'Funis no ar', `${fs.filter(noAr).length}<u> de ${fs.length}</u>`)}
    </div>
    <div class="dupla">
      <section class="caixa"><h2>Para onde foi cada pessoa</h2><p class="dica">De cada 100 que comentaram, quantas pararam em cada lugar.</p>
        <ul class="colunas">${coluna('c-todos', entraram, 'Comentaram')}${coluna('c-zap', leads, 'Deixaram o WhatsApp')}${coluna('c-direct', direct, 'Preferiram o direct')}${coluna('c-meio', esperando, 'Vão responder')}${coluna('c-fora', sumiram, 'Não responderam')}</ul></section>
      <section class="caixa"><h2>Funis</h2><p class="dica">Quantos foram até o fim da conversa.</p>
        <ul class="mini-funis">${fs.map((f) => { const t = f.totalStarted ? Math.round(((f.totalCompleted || 0) / f.totalStarted) * 100) : 0; return `<li><span class="luz ${noAr(f) ? 'acesa' : ''}" title="${noAr(f) ? 'no ar' : 'desligado'}"></span><div><b>${limpa(f.name)}</b><small>${f.totalStarted ?? 0} entraram</small></div><i><i style="width:${t}%"></i></i><em>${t}%</em></li>`; }).join('')}</ul>
        <a href="#" data-ir="funis" class="rodape-caixa">Abrir os funis</a></section>
    </div>`;
}

// ---------- AUTOMACOES: comentou > direct ----------
const ENTREGA = { toque: 'com botão de aceite', seguidores: 'só para seguidores', direto: 'direto, sem botão' };
const st = (a, c) => Number(a.stats?.[c]) || 0;
async function buscarRobos(forcar) { if (estado.robos && !forcar) return; estado.robos = (await pedir('GET', '/robos')).robos || []; }
function avisoRobos() {
  const a = el('#avisoLateral'), rs = estado.robos || [], falhas = rs.reduce((s, r) => s + st(r, 'dmsFailed'), 0), esperando = rs.reduce((s, r) => s + Math.max(0, st(r, 'followGateSent') - st(r, 'followGatePassed')), 0);
  const [t, x, rot, dest] = !rs.length ? ['Comece por aqui', 'Crie uma automação e escolha a palavra que as pessoas vão comentar.', 'Criar automação', 'novo-robo']
    : falhas ? ['Vale conferir', `${falhas} ${falhas === 1 ? 'mensagem não foi entregue' : 'mensagens não foram entregues'}. O histórico mostra o motivo de cada uma.`, 'Abrir automações', 'robos']
    : ['Tudo rodando', `${esperando} ${esperando === 1 ? 'pessoa recebeu' : 'pessoas receberam'} o convite e ainda não ${esperando === 1 ? 'tocou' : 'tocaram'} no botão.`, 'Abrir automações', 'robos'];
  a.innerHTML = `<strong>${t}</strong><p>${x}</p><button class="bt mini" data-ir="${dest}">${rot}</button>`; a.hidden = false;
}
async function resumoRobos() {
  const p = el('#palco');
  p.innerHTML = `<div class="cabeca"><div><h1>Resumo</h1><p>Todas as automações somadas, do comentário ao clique no link.</p></div><div class="lado"><button class="bt" id="recarregar">Atualizar</button><button class="bt forte" data-ir="novo-robo">Nova automação</button></div></div><div class="caixa vazio">Carregando os números...</div>`;
  el('#recarregar').onclick = () => { estado.robos = null; ir('resumo'); };
  await buscarRobos(); avisoRobos();
  const rs = estado.robos, soma = (c) => rs.reduce((s, r) => s + st(r, c), 0);
  if (!rs.length) { p.lastElementChild.outerHTML = `<div class="caixa vazio"><p>Você ainda não tem nenhuma automação.</p><button class="bt forte" data-ir="novo-robo">Criar a primeira</button></div>`; return; }
  const comentaram = soma('triggered'), convites = soma('followGateSent'), aceitaram = soma('followGatePassed'), entregues = soma('dmsSent'), cliques = soma('linkClicks');
  const pct = (n, base = comentaram) => (base ? Math.round((n / base) * 100) : 0);
  const cartao = (tom, rotulo, valor, extra) => `<div class="cartao ${tom}"><span>${rotulo}</span><b>${valor}</b>${extra ? `<small>${extra}</small>` : ''}</div>`;
  const coluna = (tom, n, rotulo) => `<li><div class="haste"><em>${pct(n)}%</em><i class="${tom}" style="height:${Math.max(6, Math.round(Math.min(100, pct(n)) * 1.9))}px"></i></div><span>${rotulo}</span><small>${n} ${n === 1 ? 'pessoa' : 'pessoas'}</small></li>`;
  p.lastElementChild.outerHTML = `<div class="cartoes">
      ${cartao('', 'Comentaram a palavra', comentaram)}
      ${cartao('tom-marca', 'Aceitaram no botão', convites ? pct(aceitaram, convites) + '%' : '–', convites ? `${aceitaram} de ${convites} convites` : 'nenhuma automação com botão')}
      ${cartao('tom-zap', 'Mensagens entregues', entregues)}
      ${cartao('', 'Cliques no link', cliques, entregues ? pct(cliques, entregues) + '% de quem recebeu' : '')}
      ${cartao('', 'No ar', `${rs.filter((r) => r.isActive).length}<u> de ${rs.length}</u>`)}
    </div>
    <div class="dupla">
      <section class="caixa"><h2>Do comentário ao clique</h2><p class="dica">De cada 100 pessoas que comentaram, quantas chegaram em cada etapa.</p>
        <ul class="colunas tres">${coluna('c-todos', comentaram, 'Comentaram')}${coluna('c-zap', entregues, 'Receberam a mensagem')}${coluna('c-direct', cliques, 'Clicaram no link')}</ul></section>
      <section class="caixa"><h2>Automações</h2><p class="dica">De quem recebeu a mensagem, quantos clicaram.</p>
        <ul class="mini-funis">${rs.map((r) => { const t = pct(st(r, 'linkClicks'), st(r, 'dmsSent')); return `<li><span class="luz ${r.isActive ? 'acesa' : ''}" title="${r.isActive ? 'no ar' : 'desligada'}"></span><div><b>${limpa(r.name)}</b><small>${st(r, 'triggered')} comentaram</small></div><i><i style="width:${Math.min(100, t)}%"></i></i><em>${t}%</em></li>`; }).join('')}</ul>
        <a href="#" data-ir="robos" class="rodape-caixa">Abrir as automações</a></section>
    </div>`;
}
async function telaRobos() {
  el('#palco').innerHTML = `<div class="cabeca"><div><h1>Automações</h1><p>Comentou a palavra, recebe a resposta pública e a mensagem no direct.</p></div><button class="bt forte" data-ir="novo-robo">Nova automação</button></div><div id="listaRobos" class="pilha"><div class="caixa vazio">Carregando...</div></div>`;
  await buscarRobos(); avisoRobos(); desenharRobos();
}
function desenharRobos() {
  const lista = el('#listaRobos'); if (!lista) return; const rs = estado.robos || [];
  if (!rs.length) { lista.innerHTML = '<div class="caixa vazio">Nenhuma automação ainda. Crie a primeira no botão acima.</div>'; return; }
  lista.innerHTML = rs.map((r) => `<article class="funil ${r.isActive ? 'ligado' : ''}" data-robo="${limpa(r.id)}">
      <label class="interruptor" title="Ligar ou desligar"><input type="checkbox" data-robo-ligar ${r.isActive ? 'checked' : ''} aria-label="Ligar ${limpa(r.name)}"><i></i></label>
      <div class="corpo-funil"><h3>${limpa(r.name)}</h3>
        <p>${r.isActive ? 'No ar' : 'Desligada'}, ${ENTREGA[r.entrega] || ''} ${r.keywords.map((k) => `<span class="tag">${limpa(k)}</span>`).join(' ') || '<span class="tag cinza">qualquer comentário</span>'}</p>
        <div class="lado acoes"><button class="link" data-robo-acao="historico">Histórico</button><button class="link risco" data-robo-acao="apagar">Apagar</button></div></div>
      <dl class="placar"><div><dt>comentaram</dt><dd>${st(r, 'triggered')}</dd></div><div><dt>entregues</dt><dd>${st(r, 'dmsSent')}</dd></div><div><dt>cliques</dt><dd>${st(r, 'linkClicks')}</dd></div></dl></article>`).join('');
}
el('#palco').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-robo-acao]'); if (!b) return;
  const r = estado.robos?.find((x) => x.id === b.closest('[data-robo]').dataset.robo); if (!r) return;
  if (b.dataset.roboAcao === 'historico') return janelaHistorico(r);
  if (!confirm(`Apagar "${r.name}"?\n\nNão dá para desfazer. Se a ideia é só pausar, use o botão de desligar.`)) return;
  try { await pedir('DELETE', '/robos/' + r.id); estado.robos = estado.robos.filter((x) => x.id !== r.id); recado('Automação apagada.'); desenharRobos(); } catch (err) { recado(err.message, true); }
});
el('#palco').addEventListener('change', async (e) => {
  const c = e.target.closest('input[data-robo-ligar]'); if (!c) return;
  const r = estado.robos.find((x) => x.id === c.closest('[data-robo]').dataset.robo); c.disabled = true;
  try { await pedir('PATCH', '/robos/' + r.id, { ativo: c.checked }); r.isActive = c.checked; recado(c.checked ? 'Automação no ar. Vale para os comentários feitos a partir de agora.' : 'Automação desligada.'); desenharRobos(); }
  catch (err) { c.checked = !c.checked; c.disabled = false; recado(err.message, true); }
});
const RESULTADO = { sent: ['entregue', 'bom'], gated: ['esperando o toque no botão', 'meio'], pending: ['na fila', 'meio'], skipped: ['pulada', 'neutro'], failed: ['falhou', 'ruim'] };
async function janelaHistorico(r) {
  const { miolo } = janela('Histórico: ' + r.name, true);
  try {
    const { registros, total, foraDaPalavra } = await pedir('GET', `/robos/${r.id}/historico`);
    if (!registros.length) { miolo.innerHTML = '<p class="vazio">Ninguém comentou a palavra ainda.</p>'; return; }
    miolo.innerHTML = `<div class="rolagem"><table><thead><tr><th>Quem</th><th>Quando</th><th>Comentou</th><th>Resultado</th><th>Cliques</th></tr></thead><tbody>${registros.map((x) => `<tr>
      <td>${x.arroba ? `<a href="https://instagram.com/${encodeURIComponent(x.arroba)}" target="_blank" rel="noopener">@${limpa(x.arroba)}</a>` : ''}<small>${limpa(x.nome || '')}</small></td>
      <td>${limpa(dataCurta(x.quando))}</td><td>${limpa(x.texto)}</td>
      <td><span class="sit ${RESULTADO[x.status]?.[1] || 'neutro'}">${limpa(RESULTADO[x.status]?.[0] || x.status)}</span>${x.motivo ? `<small>${limpa(x.motivo)}</small>` : ''}</td><td>${x.cliques || ''}</td></tr>`).join('')}</tbody></table></div>
      <p class="dica">${total > registros.length ? `Mostrando os ${registros.length} mais recentes de ${total}. ` : ''}${foraDaPalavra ? `${foraDaPalavra} ${foraDaPalavra === 1 ? 'comentário não tinha' : 'comentários não tinham'} a palavra-chave.` : ''}</p>`;
  } catch (e) { miolo.innerHTML = erroHtml(e); }
}
async function telaNovoRobo() {
  el('#palco').innerHTML = `<div class="cabeca"><div><h1>Nova automação</h1><p>A pessoa comenta a palavra, você responde em público e ela recebe a mensagem no direct.</p></div><button class="bt" data-ir="robos">Voltar</button></div>
  <form class="caixa" id="formRobo" novalidate>
    <div class="duas"><div><label class="rotulo" for="rNome" style="margin-top:0">Nome da automação</label><input type="text" id="rNome" placeholder="GUIA | checklist"><p class="dica">Só você vê.</p></div>
    <div><label class="rotulo" for="rPalavras" style="margin-top:0">Palavra-chave</label><input type="text" id="rPalavras" placeholder="guia"><p class="dica">Curta e difícil de escrever sem querer. Mais de uma? Separe por vírgula.</p></div></div>
    <label class="rotulo" for="rPublicas">Respostas públicas no comentário</label><textarea id="rPublicas" rows="4">Te chamei no direct 💜
Acabei de te mandar mensagem!
Corre no direct que já te respondi</textarea><p class="dica">Uma por linha, de 3 a 6, todas diferentes.</p>
    <div class="duas"><div><label class="rotulo" for="rBloqueadas">Palavras bloqueadas</label><input type="text" id="rBloqueadas" placeholder="golpe, não quero, quanto custa"><p class="dica">Opcional. Comentário com uma delas nunca recebe a mensagem, mesmo tendo a palavra-chave. Separe por vírgula.</p></div>
    <div><label class="rotulo" style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="rErros" checked style="width:auto"> Entender quem digita errado</label><p class="dica">Com isso, "qeuro" e "giua" também contam. Vale para palavras de 4 letras ou mais.</p></div></div>
    <fieldset class="escolha"><legend class="rotulo">Como a mensagem chega</legend>
      <label><input type="radio" name="rEntrega" value="toque" checked><span><b>Com botão de aceite</b>A pessoa recebe um convite com um botão. Tocou, recebe o link. É o caminho mais seguro para a mensagem chegar.</span></label>
      <label><input type="radio" name="rEntrega" value="seguidores"><span><b>Só para seguidores</b>Quem não segue recebe o pedido para seguir e um botão para confirmar. Bom para crescer.</span></label>
      <label><input type="radio" name="rEntrega" value="direto"><span><b>Direto, sem botão</b>Manda o link de primeira. Mais simples, mas o Instagram entrega menos.</span></label></fieldset>
    <div id="blocoAceite"><div class="duas"><div><label class="rotulo" for="rConvite">Primeira mensagem, a do convite</label><textarea id="rConvite" rows="3">Oi! Vi seu comentário 💜
Posso te mandar o material por aqui?</textarea></div>
      <div><label class="rotulo" for="rAceite">Texto do botão de aceite</label><input type="text" id="rAceite" maxlength="20" value="Quero receber"><p class="dica">Até 20 caracteres.</p></div></div>
      <div id="blocoNaoSegue" hidden><label class="rotulo" for="rNaoSegue">Para quem ainda não segue</label><textarea id="rNaoSegue" rows="2">Esse material é para quem me acompanha 💜 Me segue e toca no botão de novo que eu libero.</textarea></div></div>
    <label class="rotulo" for="rMensagem">Mensagem que entrega</label><textarea id="rMensagem" rows="3">Aqui está! Qualquer dúvida, é só responder esta mensagem.</textarea>
    <div class="duas"><div><label class="rotulo" for="rLink">Link</label><input type="url" id="rLink" placeholder="https://"></div>
    <div><label class="rotulo" for="rBotao">Texto do botão do link</label><input type="text" id="rBotao" maxlength="20" placeholder="Abrir o guia"></div></div>
    <div id="rErro"></div>
    <div class="rodape-form"><button class="bt" type="submit" data-ligar="0">Salvar desligada</button><button class="bt forte" type="submit" data-ligar="1">Criar e ligar</button></div>
  </form>`;
  const f = el('#formRobo'), ajusta = () => { const v = f.rEntrega.value; el('#blocoAceite').hidden = v === 'direto'; el('#blocoNaoSegue').hidden = v !== 'seguidores'; };
  f.addEventListener('change', ajusta); ajusta();
  f.onsubmit = async (e) => {
    e.preventDefault(); const v = (id) => el(id).value, botoes = f.querySelectorAll('button[type=submit]'); botoes.forEach((b) => (b.disabled = true));
    try {
      const r = await pedir('POST', '/robos', { nome: v('#rNome'), palavras: v('#rPalavras'), respostasPublicas: v('#rPublicas'), bloqueadas: v('#rBloqueadas'), digitaErrado: el('#rErros').checked, entrega: f.rEntrega.value, convite: v('#rConvite'), rotuloAceite: v('#rAceite'), naoSegue: v('#rNaoSegue'), mensagem: v('#rMensagem'), linkBotao: v('#rLink'), textoBotao: v('#rBotao'), ligar: e.submitter?.dataset.ligar === '1' });
      estado.robos = null; ir('robos'); recado(r.aviso || (r.ligado ? 'Automação no ar. Vale para os comentários feitos a partir de agora.' : 'Automação salva, desligada.'));
    } catch (err) { el('#rErro').innerHTML = erroHtml(err); botoes.forEach((b) => (b.disabled = false)); }
  };
}

// ---------- FUNIS ----------
const ondeComeca = (g) => (g.tipo === 'comment' ? (g.post ? 'comentário em um post' : 'comentário em qualquer post') : g.tipo === 'inbound_message' ? 'mensagem no direct' : { referral: 'link do direct', story_mention: 'menção no story', reaction: 'reação' }[g.tipo] || g.tipo);
async function telaFunis() {
  const p = el('#palco');
  p.innerHTML = `<div class="cabeca"><div><h1>Funis</h1><p>Cada funil é uma conversa automática que termina com o WhatsApp da pessoa.</p></div><button class="bt forte" data-ir="novo">Novo funil</button></div><div id="listaFunis" class="pilha"><div class="caixa vazio">Carregando...</div></div>`;
  await buscarFunis(); avisoLateral();
  desenharFunis();
}
function desenharFunis() {
  const lista = el('#listaFunis'); if (!lista) return;
  const fs = estado.funis || [];
  if (!fs.length) { lista.innerHTML = '<div class="caixa vazio">Nenhum funil ainda. Crie o primeiro no botão acima.</div>'; return; }
    // dois funis ligados com a mesma palavra disputam o mesmo comentario
  const ligados = fs.filter(noAr), brigas = [];
  ligados.forEach((a, i) => ligados.slice(i + 1).forEach((b) => {
    if (a.gatilho.tipo !== b.gatilho.tipo) return;
    const pa = a.gatilho.palavras.map((x) => x.toLowerCase()), pb = b.gatilho.palavras.map((x) => x.toLowerCase());
    if (!pa.length || !pb.length || pa.some((x) => pb.some((y) => x.includes(y) || y.includes(x)))) brigas.push([a, b]);
  }));
  lista.innerHTML = brigas.map(([a, b]) => `<div class="nota"><b>Atenção:</b> "${limpa(a.name)}" e "${limpa(b.name)}" estão ligados com palavras parecidas. Só um deles vai responder cada comentário. Desligue um ou troque a palavra.</div>`).join('') +
    fs.map((f) => { const g = f.gatilho || { palavras: [] }; return `<article class="funil ${noAr(f) ? 'ligado' : ''}" data-funil="${limpa(f.id)}">
      <label class="interruptor" title="Ligar ou desligar"><input type="checkbox" data-acao="ligar" ${noAr(f) ? 'checked' : ''} aria-label="Ligar ${limpa(f.name)}"><i></i></label>
      <div class="corpo-funil"><h3>${limpa(f.name)}</h3>
        <p>${noAr(f) ? 'No ar' : f.status === 'draft' ? 'Rascunho' : 'Desligado'}, começa com ${limpa(ondeComeca(g))} ${g.palavras.map((k) => `<span class="tag">${limpa(k)}</span>`).join(' ') || 'com qualquer texto'}</p>
        <div class="lado acoes"><button class="link" data-acao="pessoas">Quem passou</button><button class="link" data-acao="passos">Ver etapas</button><button class="link" data-acao="editar">Editar textos</button><button class="link risco" data-acao="apagar">Apagar</button></div></div>
      <dl class="placar"><div><dt>entraram</dt><dd>${f.totalStarted ?? 0}</dd></div><div><dt>até o fim</dt><dd>${f.totalCompleted ?? 0}</dd></div><div><dt>esperando</dt><dd>${f.esperando ?? 0}</dd></div></dl></article>`; }).join('');
}
el('#palco').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-acao]'); if (!b) return;
  const f = estado.funis?.find((x) => x.id === b.closest('[data-funil]')?.dataset.funil); if (!f) return;
  ({ pessoas: janelaPessoas, passos: janelaPassos, editar: janelaEditar, apagar: apagarFunil })[b.dataset.acao]?.(f);
});
el('#palco').addEventListener('change', async (e) => {
  const c = e.target.closest('input[data-acao="ligar"]'); if (!c) return;
  const f = estado.funis.find((x) => x.id === c.closest('[data-funil]').dataset.funil);
  if (!c.checked && !confirm(`Desligar "${f.name}"?\n\nQuem já está no meio da conversa termina normalmente. Ninguém novo entra.`)) { c.checked = true; return; }
  c.disabled = true;
  try { await pedir('POST', `/funis/${f.id}/ligar`, { ativo: c.checked }); f.status = c.checked ? 'active' : 'paused'; recado(c.checked ? 'Funil no ar. Vale para os comentários feitos a partir de agora.' : 'Funil desligado.'); desenharFunis(); }
  catch (err) { c.checked = !c.checked; c.disabled = false; recado(err.message, true); }
});
async function apagarFunil(f) {
  if (!confirm(`Apagar "${f.name}"?\n\nNão dá para desfazer. Os WhatsApps já coletados continuam salvos.\nSe a ideia é só pausar, use o botão de desligar.`)) return;
  try { await pedir('DELETE', '/funis/' + f.id); estado.funis = estado.funis.filter((x) => x.id !== f.id); recado('Funil apagado.'); desenharFunis(); } catch (err) { recado(err.message, true); }
}

// ---------- janela ----------
function janela(titulo, larga) {
  el('#janela').innerHTML = `<div class="veu"><section class="janela ${larga ? 'larga' : ''}" role="dialog" aria-modal="true" aria-label="${limpa(titulo)}"><header><h2>${limpa(titulo)}</h2><button class="bt mini" id="fechaJanela">Fechar</button></header><div id="miolo">Carregando...</div></section></div>`;
  const fechar = () => { el('#janela').innerHTML = ''; document.removeEventListener('keydown', esc); };
  const esc = (e) => { if (e.key === 'Escape') fechar(); };
  document.addEventListener('keydown', esc);
  el('#fechaJanela').onclick = fechar; el('#fechaJanela').focus();
  el('.veu').onclick = (e) => { if (e.target.classList.contains('veu')) fechar(); };
  return { miolo: el('#miolo'), fechar };
}

const SITUACOES = { coletado: ['WhatsApp coletado', 'bom'], esperando: ['esperando resposta', 'meio'], nao_respondeu: ['não respondeu a tempo', 'neutro'], direct: ['preferiu o direct', 'neutro'], saiu: ['saiu do funil', 'neutro'], terminou: ['terminou', 'neutro'], falhou: ['falhou', 'ruim'] };
async function janelaPessoas(f) {
  const { miolo } = janela('Quem passou: ' + f.name, true);
  try {
    const { pessoas, total } = await pedir('GET', `/funis/${f.id}/pessoas`);
    if (!pessoas.length) { miolo.innerHTML = '<p class="vazio">Ninguém passou por este funil ainda.</p>'; return; }
    const cont = {}; pessoas.forEach((x) => (cont[x.situacao] = (cont[x.situacao] || 0) + 1));
    miolo.innerHTML = `<div class="tags">${Object.entries(cont).map(([s, q]) => `<span class="tag cinza">${limpa(SITUACOES[s]?.[0] || s)}: <b>${q}</b></span>`).join('')}</div>
      <div class="rolagem"><table><thead><tr><th>Quem</th><th>Quando</th><th>Comentou</th><th>Situação</th><th>WhatsApp</th></tr></thead><tbody>${pessoas.map((x) => `<tr>
        <td>${x.arroba ? `<a href="https://instagram.com/${encodeURIComponent(x.arroba)}" target="_blank" rel="noopener">@${limpa(x.arroba)}</a>` : ''}<small>${limpa(x.nome || '')}</small></td>
        <td>${limpa(dataCurta(x.quando))}</td><td>${limpa(x.texto)}<small>${limpa(x.origem || '')}</small></td>
        <td><span class="sit ${SITUACOES[x.situacao]?.[1] || 'neutro'}">${limpa(SITUACOES[x.situacao]?.[0] || x.situacao)}</span>${x.situacao !== 'coletado' && x.respostas?.length ? `<small>respondeu: ${x.respostas.map((r) => '"' + limpa(r) + '"').join(', ')}</small>` : ''}${x.erro ? `<small>${limpa(x.erro)}</small>` : ''}</td>
        <td>${limpa(x.whatsapp || '')}</td></tr>`).join('')}</tbody></table></div>
      ${total > pessoas.length ? `<p class="dica">Mostrando as ${pessoas.length} mais recentes de ${total}.</p>` : ''}`;
  } catch (e) { miolo.innerHTML = erroHtml(e); }
}

// ordem em que a pessoa passa pelas etapas
function emOrdem(wf) {
  const nos = Object.fromEntries((wf.nodes || []).map((n) => [n.id, n])), saidas = {};
  for (const e of wf.edges || []) (saidas[e.source] ||= []).push(e);
  const ordem = [], num = {};
  const anda = (id) => { if (!id || num[id] || !nos[id]) return; num[id] = ordem.push(id); (saidas[id] || []).forEach((e) => anda(e.target)); };
  anda(wf.entryNodeId || (wf.nodes || []).find((n) => n.type === 'trigger')?.id);
  (wf.nodes || []).forEach((n) => anda(n.id));
  return { nos, saidas, ordem, num };
}
const ROTULO_SAIDA = { reply: 'se responder', timeout: 'se não responder', success: 'se der certo', error: 'se der erro', default: 'se não tiver' };
function explica(n) {
  const c = n.config || {}, balao = (t) => `<div class="balao">${limpa(t).replace(/\n/g, '<br>')}</div>`;
  if (n.type === 'trigger') { const t = c.triggerType || 'inbound_message', k = (t === 'comment' ? c.comment?.keywords : c.keywords) || []; const pal = k.length ? k.map((x) => `<b>"${limpa(x)}"</b>`).join(', ') : 'qualquer coisa'; return t === 'comment' ? `Começa quando alguém <b>comenta</b> ${pal}.` : t === 'inbound_message' ? `Começa quando alguém <b>manda no direct</b> ${pal}.` : `Começa por: ${limpa(t)}.`; }
  if (n.type === 'send_message') return 'Manda no direct:' + balao(c.text || '(mensagem com botões)') + (c.buttons?.length ? `<p class="dica">Botão: ${c.buttons.map((b) => limpa(b.title)).join(', ')}</p>` : '');
  if (n.type === 'reply_to_comment') return 'Responde em público, no comentário:' + balao(c.text || '') + (c.variations?.length ? `<p class="dica">e mais ${c.variations.length} variações, sorteadas</p>` : '');
  if (n.type === 'wait_for_reply') { const min = Number(c.timeoutMinutes) || 0; return `Espera a resposta por até <b>${min >= 60 ? Math.round(min / 60) + 'h' : min + ' min'}</b>.`; }
  if (n.type === 'condition') return 'Confere se a resposta tem um <b>número de WhatsApp</b> (com DDD).';
  if (n.type === 'set_field') return `Guarda no contato: <b>${Object.keys(c.fields || {}).map(limpa).join(', ') || 'campo'}</b>.`;
  if (n.type === 'add_tag') return `Põe a etiqueta <span class="tag cinza">${limpa(c.tag || c.tagName || '')}</span>.`;
  if (n.type === 'end') return '<b>Fim.</b>';
  return limpa(n.type);
}
async function janelaPassos(f) {
  const { miolo } = janela(f.name);
  try {
    const wf = (await pedir('GET', '/funis/' + f.id)).workflow || {};
    const { nos, saidas, ordem, num } = emOrdem(wf);
    miolo.innerHTML = `<ol class="passos">${ordem.map((id) => {
      const n = nos[id], ss = saidas[id] || [];
      const rot = (e) => (n.type === 'condition' && e.sourceHandle !== 'default' ? 'se tiver' : ROTULO_SAIDA[e.sourceHandle] || 'depois');
      const mostra = ss.length > 1 || ss[0]?.sourceHandle || (ss[0] && num[ss[0].target] !== num[id] + 1);
      return `<li><span class="bola">${num[id]}</span><div>${explica(n)}${mostra ? `<ul class="desvios">${ss.map((e) => `<li>${rot(e)} → etapa <b>${num[e.target] || '?'}</b></li>`).join('')}</ul>` : ''}</div></li>`;
    }).join('')}</ol>`;
  } catch (e) { miolo.innerHTML = erroHtml(e); }
}

async function janelaEditar(f) {
  const { miolo, fechar } = janela('Editar textos: ' + f.name, true);
  let wf; try { wf = (await pedir('GET', '/funis/' + f.id)).workflow || {}; } catch (e) { miolo.innerHTML = erroHtml(e); return; }
  const { nos, ordem, num } = emOrdem(wf), blocos = [];
  for (const id of ordem) {
    const n = nos[id], c = n.config || {}, topo = `<div class="topo"><span class="bola">${num[id]}</span>`;
    if (n.type === 'trigger' && ['comment', 'inbound_message'].includes(c.triggerType || 'inbound_message')) blocos.push(`${topo}<b>Palavras que fazem começar</b></div><input type="text" data-no="${limpa(id)}" data-campo="palavras" value="${limpa(((c.triggerType === 'comment' ? c.comment?.keywords : c.keywords) || []).join(', '))}"><p class="dica">Separe por vírgula. Vale se o comentário contém a palavra ("quero" pega "eu quero").</p>`);
    else if (n.type === 'send_message' && typeof c.text === 'string') blocos.push(`${topo}<b>Mensagem no direct</b></div><textarea rows="4" data-no="${limpa(id)}" data-campo="texto">${limpa(c.text)}</textarea>`);
    else if (n.type === 'reply_to_comment') blocos.push(`${topo}<b>Respostas públicas no comentário</b></div><textarea rows="5" data-no="${limpa(id)}" data-campo="publicas">${limpa([c.text, ...(c.variations || [])].filter(Boolean).join('\n'))}</textarea><p class="dica">Uma por linha, de 3 a 6. O painel sorteia para não parecer spam.</p>`);
    else if (n.type === 'wait_for_reply') blocos.push(`${topo}<b>Prazo para a pessoa responder (horas)</b></div><input type="number" min="1" max="24" data-no="${limpa(id)}" data-campo="horas" value="${Math.min(24, Math.max(1, Math.round((Number(c.timeoutMinutes) || 1440) / 60)))}"><p class="dica">De 1 a 24h. O Instagram só deixa mandar mensagem até 24h depois da última mensagem da pessoa.</p>`);
  }
  miolo.innerHTML = `<label class="rotulo" for="edNome">Nome do funil</label><input type="text" id="edNome" value="${limpa(wf.name || '')}">${blocos.map((b) => `<div class="bloco-ed">${b}</div>`).join('')}<div id="edErro"></div>
    <p class="dica">${noAr(f) ? 'Ao salvar, o funil desliga por alguns segundos e volta sozinho.' : 'O funil está desligado: salvar não liga.'} A ordem das etapas não muda por aqui.</p>
    <div class="rodape-form"><button class="bt" id="edCancela">Cancelar</button><button class="bt forte" id="edSalva">Salvar</button></div>`;
  el('#edCancela').onclick = fechar;
  el('#edSalva').onclick = async () => {
    const novos = structuredClone(wf.nodes || []), porId = Object.fromEntries(novos.map((n) => [n.id, n])), erros = [];
    miolo.querySelectorAll('[data-no]').forEach((campo) => {
      const n = porId[campo.dataset.no], c = (n.config ||= {}), v = campo.value, etapa = num[n.id];
      if (campo.dataset.campo === 'palavras') { const k = v.split(',').map((s) => s.trim()).filter(Boolean); if (!k.length) erros.push(`Etapa ${etapa}: coloque pelo menos uma palavra.`); if (c.triggerType === 'comment') (c.comment ||= {}).keywords = k; else c.keywords = k; }
      else if (campo.dataset.campo === 'texto') { if (!v.trim()) erros.push(`Etapa ${etapa}: a mensagem não pode ficar vazia.`); if (v.length > (c.buttons?.length ? 640 : 1000)) erros.push(`Etapa ${etapa}: a mensagem está longa demais.`); c.text = v; }
      else if (campo.dataset.campo === 'publicas') { const l = v.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 6); if (l.length < 3) erros.push(`Etapa ${etapa}: escreva pelo menos 3 respostas públicas.`); c.text = l[0] || ''; c.variations = l.slice(1); }
      else if (campo.dataset.campo === 'horas') { const h = Number(v); if (!(h >= 1 && h <= 24)) erros.push(`Etapa ${etapa}: o prazo vai de 1 a 24 horas.`); c.timeoutMinutes = Math.round(h * 60); }
    });
    const nome = el('#edNome').value.trim(); if (!nome) erros.push('Dê um nome ao funil.');
    if (erros.length) { el('#edErro').innerHTML = `<div class="nota ruim">${erros.map(limpa).join('\n')}</div>`; return; }
    const b = el('#edSalva'); b.disabled = true; b.textContent = 'Salvando...';
    try { const r = await pedir('PATCH', '/funis/' + f.id, { name: nome, nodes: novos }); fechar(); recado(r.religado ? 'Salvo. O funil já voltou ao ar.' : 'Salvo.'); await buscarFunis(true); desenharFunis(); }
    catch (e) { el('#edErro').innerHTML = erroHtml(e); b.disabled = false; b.textContent = 'Salvar'; }
  };
}

// ---------- NOVO FUNIL ----------
async function telaNovoFunil() {
  el('#palco').innerHTML = `<div class="cabeca"><div><h1>Novo funil de captura</h1><p>Alguém comenta a palavra, você responde em público e pede o WhatsApp no direct.</p></div><button class="bt" data-ir="funis">Voltar</button></div>
  <form class="caixa" id="formFunil" novalidate>
    <div class="duas"><div><label class="rotulo" for="fNome">Nome do funil</label><input type="text" id="fNome" placeholder="Funil GUIA" required><p class="dica">Só você vê.</p></div>
    <div><label class="rotulo" for="fPalavras">Palavra-chave</label><input type="text" id="fPalavras" placeholder="guia" required><p class="dica">Curta e difícil de escrever sem querer. Mais de uma? Separe por vírgula.</p></div></div>
    <label class="rotulo" for="fPublicas">Respostas públicas no comentário</label><textarea id="fPublicas" rows="4" required>Te chamei no direct 💜
Acabei de te mandar mensagem!
Corre no direct que já te respondi</textarea><p class="dica">Uma por linha, de 3 a 6, todas diferentes.</p>
    <label class="rotulo" for="fPergunta">Mensagem no direct que pede o WhatsApp</label><textarea id="fPergunta" rows="3" required>Oi! Que bom que você pediu 💜
Me passa seu WhatsApp com DDD que eu te envio por lá?</textarea>
    <label class="rotulo" for="fRepergunta">Se a resposta não tiver um número</label><textarea id="fRepergunta" rows="2" required>Não achei um número aí. Manda só os números, com DDD?</textarea><p class="dica">Vai uma vez só. Se de novo não vier número, a pessoa ganha a etiqueta "quer-direct" para você responder à mão.</p>
    <label class="rotulo" for="fFinal">Mensagem final, depois de receber o número</label><textarea id="fFinal" rows="2" required>Anotado! Já já eu te chamo por lá.</textarea>
    <div class="duas"><div><label class="rotulo" for="fLink">Link do material (opcional)</label><input type="url" id="fLink" placeholder="https://"><p class="dica">Se preencher, a mensagem final vai com um botão.</p></div>
    <div><label class="rotulo" for="fBotao">Texto do botão</label><input type="text" id="fBotao" maxlength="20" placeholder="Abrir o guia"></div></div>
    <label class="rotulo" for="fHoras">Prazo para a pessoa responder (horas)</label><input type="number" id="fHoras" min="1" max="24" value="24" style="max-width:120px">
    <div id="fErro"></div>
    <div class="rodape-form"><button class="bt" type="submit" data-ligar="0">Salvar desligado</button><button class="bt forte" type="submit" data-ligar="1">Criar e ligar</button></div>
  </form>`;
  el('#formFunil').onsubmit = async (e) => {
    e.preventDefault();
    const ligar = e.submitter?.dataset.ligar === '1', v = (id) => el(id).value;
    const botoes = e.target.querySelectorAll('button[type=submit]'); botoes.forEach((b) => (b.disabled = true));
    try {
      const r = await pedir('POST', '/funis', { nome: v('#fNome'), palavras: v('#fPalavras'), respostasPublicas: v('#fPublicas'), pergunta: v('#fPergunta'), repergunta: v('#fRepergunta'), agradecimento: v('#fFinal'), linkBotao: v('#fLink'), textoBotao: v('#fBotao'), horas: v('#fHoras'), ligar });
      estado.funis = null; ir('funis'); recado(r.aviso || (r.ligado ? 'Funil no ar. Vale para os comentários feitos a partir de agora.' : 'Funil salvo, desligado.'), Boolean(r.aviso));
    } catch (err) { el('#fErro').innerHTML = erroHtml(err); botoes.forEach((b) => (b.disabled = false)); }
  };
}

// ---------- LEADS ----------
const linkZap = (s) => { let d = String(s || '').replace(/\D/g, ''); if (d.length < 10) return null; if (d.length <= 11) d = '55' + d; return 'https://wa.me/' + d; };
async function telaLeads() {
  const p = el('#palco');
  p.innerHTML = `<div class="cabeca"><div><h1>Leads</h1><p>Quem deixou o WhatsApp pelos funis.</p></div><div class="lado"><button class="bt" id="copiaLeads" disabled>Copiar lista</button><button class="bt forte" id="baixaLeads" disabled>Baixar planilha</button></div></div><div class="caixa" id="caixaLeads"><p class="vazio">Carregando...</p></div>`;
  const { leads } = await pedir('GET', '/leads');
  leads.sort((a, b) => String(b.desde).localeCompare(String(a.desde)));
  if (!leads.length) { el('#caixaLeads').innerHTML = '<p class="vazio">Ninguém deixou o WhatsApp ainda.</p>'; return; }
  el('#caixaLeads').innerHTML = `<p style="margin-top:0"><b>${leads.length}</b> ${leads.length === 1 ? 'pessoa deixou' : 'pessoas deixaram'} o WhatsApp.</p><div class="rolagem"><table><thead><tr><th>Nome</th><th>Instagram</th><th>WhatsApp</th><th>Desde</th></tr></thead><tbody>${leads.map((l) => { const z = linkZap(l.whatsapp); return `<tr><td>${limpa(l.nome || '')}</td>
    <td>${l.arroba ? `<a href="https://instagram.com/${encodeURIComponent(l.arroba)}" target="_blank" rel="noopener">@${limpa(l.arroba)}</a>` : ''}</td>
    <td>${l.whatsapp ? (z ? `<a href="${z}" target="_blank" rel="noopener">${limpa(l.whatsapp)}</a>` : limpa(l.whatsapp)) : '<small>sem número salvo</small>'}</td><td>${limpa(dataCurta(l.desde))}</td></tr>`; }).join('')}</tbody></table></div><p class="dica">Clicar no número abre a conversa no WhatsApp.</p>`;
  const linhas = leads.map((l) => [l.nome || '', l.arroba ? '@' + l.arroba : '', l.whatsapp || '', dataCurta(l.desde)]);
  const copia = el('#copiaLeads'), baixa = el('#baixaLeads'); copia.disabled = baixa.disabled = false;
  copia.onclick = async () => { try { await navigator.clipboard.writeText(linhas.map((x) => x.slice(0, 3).filter(Boolean).join(' · ')).join('\n')); recado('Lista copiada.'); } catch { recado('Não consegui copiar. Use "Baixar planilha".', true); } };
  baixa.onclick = () => {
    // aspas em tudo e apostrofo na frente de = + - @ para a planilha nao tratar como formula
    const cel = (s) => { s = String(s); if (/^[=+\-@\t\r]/.test(s) && !/^@[\w.]+$/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const csv = '﻿' + [['Nome', 'Instagram', 'WhatsApp', 'Desde'], ...linhas].map((x) => x.map(cel).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `leads-${estado.sit.usuario || 'instagram'}-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
}

// ---------- CONEXAO ----------
async function telaConexao() {
  const s = estado.sit;
  el('#palco').innerHTML = `<div class="cabeca"><div><h1>Conexão</h1><p>${s.conectado ? `Ligado ao Instagram <b>@${limpa(s.usuario || '')}</b>.` : 'Falta ligar o painel à sua conta do Zernio.'}</p></div></div>
  <div class="caixa"><label class="rotulo" for="chave" style="margin-top:0">Chave do Zernio</label><input type="password" id="chave" autocomplete="off" placeholder="${s.conectado ? 'Já tem uma chave salva. Cole outra só se quiser trocar.' : 'Cole a chave aqui'}">
    <p class="dica">No Zernio: Home > Manage keys > Create key. A chave fica guardada só neste computador, no arquivo .env da pasta do painel.</p>
    <div class="rodape-form" style="justify-content:flex-start"><button class="bt forte" id="testa">Testar e buscar contas</button></div><div id="contas"></div></div>`;
  el('#testa').onclick = async () => {
    const chave = el('#chave').value.trim(), alvo = el('#contas'); alvo.innerHTML = '<p class="dica">Conferindo...</p>';
    try {
      const { contas } = await pedir('POST', '/conexao/testar', { chave });
      alvo.innerHTML = '<label class="rotulo">Qual Instagram este painel vai cuidar?</label>' + contas.map((c, i) => `<div class="lado" style="margin-top:8px"><span>@${limpa(c.username)}</span><button class="bt mini" data-conta="${i}">Usar esta conta</button></div>`).join('');
      alvo.querySelectorAll('[data-conta]').forEach((b) => (b.onclick = async () => {
        try { await pedir('POST', '/conexao/salvar', { chave, ...contas[b.dataset.conta] }); estado.sit = await pedir('GET', '/situacao'); estado.funis = null; cabecalho(); recado('Pronto! Painel conectado.'); ir('resumo'); } catch (e) { recado(e.message, true); }
      }));
    } catch (e) { alvo.innerHTML = erroHtml(e); }
  };
}

function cabecalho() { document.querySelectorAll('#abas [data-extra]').forEach((b) => (b.hidden = !comWhats())); const u = estado.sit.usuario; el('#conta').innerHTML = u ? `<span>${limpa(u[0].toUpperCase())}</span><div><b>@${limpa(u)}</b><small>Instagram ligado</small></div>` : ''; el('#faixaDemo').hidden = !estado.sit.demo; }
(async () => {
  try { estado.sit = await pedir('GET', '/situacao'); aplicarMarca(estado.sit.marca); cabecalho(); const pedida = location.hash.slice(1); ir(Object.hasOwn(TELAS, pedida) ? pedida : 'resumo'); }
  catch (e) { el('#palco').innerHTML = erroHtml(e); }
})();
