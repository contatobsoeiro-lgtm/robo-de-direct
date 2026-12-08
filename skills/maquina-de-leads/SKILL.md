---
name: maquina-de-leads
description: Monta com a pessoa o robô de direct do Instagram dela. Quem comenta a palavra-chave recebe resposta pública e uma mensagem no direct com botão de aceite; tocou, recebe o link. Instala um painel próprio no computador, com a marca dela, ligado ao Zernio (API oficial da Meta). Use quando a pessoa disser "/maquina-de-leads", "robô de direct", "comenta e recebe no direct", "automação de comentário", "abre meu painel" ou citar o material Máquina de Leads no Direct.
---

# Máquina de Leads no Direct

Você monta isso **junto** com a pessoa. Ela não é técnica: você cuida da instalação e ela decide a oferta, os textos e a cara do painel. Uma pergunta por vez. Termo técnico só com a tradução na mesma frase.

## O que ela leva no final

1. Uma **automação** rodando 24h: comentou a palavra, recebe resposta pública e um convite no direct com botão. Tocou no botão, recebe o link.
2. Um **painel** no computador para criar, ligar, desligar e ver os números: quantos comentaram, quantos aceitaram, quantos clicaram.
3. O **histórico** de cada pessoa, com o motivo quando algo não foi entregue.

Como explicar, se ela perguntar: o Zernio é o serviço que conversa com o Instagram e fica ligado na nuvem. O painel é só o controle remoto. Computador desligado, a automação continua.

## Qual é o pedido?

- **"Abre meu painel"**: vá para "Abrir de novo".
- **"Quero outra automação" / "muda os textos"**: abra o painel e ajude no conteúdo (Parte 1 e Parte 5).
- **"Muda a cor / o nome"**: Parte 3.
- **Primeira vez**: siga as partes na ordem.

Painel já instalado? Procure `~/meu-painel/servidor.mjs`.

---

## Parte 1. A oferta, antes de qualquer instalação

A automação só funciona se valer a pena comentar. Descubra, uma pergunta por vez:

1. **O que você vende e para quem?**
2. **O que a pessoa recebe ao comentar?** (guia, aula, link de agendamento, vaga em lista). Se a resposta for "mais informações", ajude a achar algo concreto.
3. **Para onde o link leva e o que acontece depois do clique?** Se o link cai numa página que não pede nada, avise: o clique se perde.

Com isso, proponha a palavra-chave e os textos a partir de `referencias/modelos-de-funil.md`, reescritos na voz dela. Mostre e ajuste até ela aprovar. Guarde para a Parte 5.

## Parte 2. O que precisa estar pronto

Pergunte uma por vez:

1. **O Instagram é conta profissional?** Conta pessoal não aceita automação. Mudar é gratuito, nas configurações do app.
2. **Tem conta no Zernio com esse Instagram conectado?** Se não: criar em zernio.com e conectar em Connections > New Connection > Instagram, aceitando o acesso a mensagens.
3. **A chave.** Na Home do Zernio, Manage keys > Create key (ou direto em zernio.com/dashboard/api-keys), nome "meu-painel", Read and write. Peça para ela **não colar no chat**: vai colar na tela do painel. Se colar mesmo assim, use e recomende trocar a chave depois.

Sozinho: confira `node -v` (18 ou mais novo). Se faltar, instale e conte em uma frase o que é.

Não cite preços ou limites do Zernio de memória. Se ela perguntar, confira em zernio.com e diga a data da consulta.

## Parte 3. A cara do painel

Pergunte: **nome do painel**, **logo** (opcional), **cores da marca** (aceite códigos, nomes ou "pega do meu site") e **fonte**, se tiver.

Tudo vai em `marca.json`. Não edite o CSS.

| Campo | O que é |
|---|---|
| `nome`, `slogan` | Aparecem no topo do menu |
| `captarWhatsapp` | `false` por padrão. Veja "Extra opcional" |
| `cores.principal` | Cor da marca: item ativo, destaques, barras |
| `cores.escura` | Texto e botão principal |
| `cores.clara` | Fundo da página (um cinza ou bege bem claro) |
| `cores.apoio` | Segunda cor da marca |
| `fonteTitulo`, `fonteTexto`, `fontesGoogle` | Fontes; `fontesGoogle` é o trecho depois de `css2?` no link do Google Fonts |

Logo: salve como `logo.svg` ou `logo.png` na pasta do painel. Sem logo, entra a inicial do nome.
O verde de "virou WhatsApp" é fixo e não muda com a marca.

## Parte 4. Instalar e conectar

1. Copie a pasta `painel/` desta skill para `~/meu-painel` (ou onde ela pedir). Não altere `servidor.mjs`, `rotas.mjs` nem os arquivos de `tela/`.
2. Grave o `marca.json` da Parte 3.
3. Abra em modo demonstração (`node servidor.mjs --demo`) e mostre. Ajuste a marca até ela gostar.
4. Crie o atalho de dois cliques:
   - Mac: `abrir-painel.command` com `cd "$(dirname "$0")" && (sleep 1 && open http://127.0.0.1:4747) & node servidor.mjs`, e `chmod +x`.
   - Windows: `abrir-painel.bat` com `cd /d "%~dp0"`, `start "" http://127.0.0.1:4747` e `node servidor.mjs`.
5. Abra sem `--demo`. A tela **Conexão** aparece sozinha: ela cola a chave, clica em **Testar e buscar contas** e depois em **Usar esta conta**.

A chave fica só no arquivo `.env` da pasta, no computador dela. Nunca a escreva em outro arquivo, no chat ou em print.

## Parte 5. A primeira automação

Na tela **Automações > Nova automação**, ela preenche com os textos aprovados na Parte 1. Você dita; ela cola.

Explique as três formas de entrega em uma frase cada e recomende a primeira:

- **Com botão de aceite** (recomendada): a pessoa recebe um convite com um botão e, ao tocar, recebe o link. O Instagram entrega melhor porque ela interagiu.
- **Só para seguidores**: quem não segue recebe o pedido para seguir e um botão para confirmar. O Instagram só revela se a pessoa segue depois que ela toca ou manda mensagem, por isso o botão existe.
- **Direto, sem botão**: manda o link de primeira.

Regras dos textos: de 3 a 6 respostas públicas diferentes; botões com até 20 caracteres; link começando com https.

Dois campos extras: **Palavras bloqueadas** (opcional; comentário com uma delas nunca dispara, sugira "golpe" e "não quero") e **Entender quem digita errado** (deixe marcado; pega erros de uma letra em palavras de 4 ou mais).

Primeiro clique em **Salvar desligada** e releia tudo com ela. Só então ligue. Avise: só valem comentários feitos **depois** de ligada.

## Parte 6. Teste de verdade

1. Ela comenta a palavra **com outro perfil**. Com a própria conta não dispara.
2. Confere: resposta pública no comentário, convite no direct, toque no botão, mensagem com o link.
3. No painel: **Automações > Histórico** mostra cada pessoa e o resultado (entregue, esperando o toque, pulada, falhou, com o motivo).
4. Se escolheu "só para seguidores", teste também com um perfil que não segue.

Se algo não acontecer, siga `referencias/quando-travar.md`.

## Extra opcional: pedir o WhatsApp no direct

O painel tem um segundo modo, desligado por padrão: um funil que pede o WhatsApp no direct e monta uma lista de leads. Só ative se ela pedir: em `marca.json`, `"captarWhatsapp": true`. Aparecem as telas **Pedir WhatsApp** e **Leads**.

---

## Abrir de novo

Na pasta do painel, rode `node servidor.mjs` em segundo plano e abra o endereço que ele mostrar. Lembre do atalho `abrir-painel`.

## Regras

- O servidor atende só o próprio computador (`127.0.0.1`). Não mude isso nem publique o painel na internet: ele não tem login.
- A chave do Zernio vive só no `.env`.
- Mensagem automática só para quem comentou ou escreveu primeiro. Não use o painel nem a API para disparar mensagem em massa.
- No modo de pedir WhatsApp, o texto sempre diz para que o número será usado.
- Não prometa resultado ("vai lotar sua agenda"). Prometa o que o sistema faz.
