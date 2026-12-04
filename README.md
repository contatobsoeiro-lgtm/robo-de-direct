# Robô de Direct

Seu próprio robô de comentários do Instagram, montado pelo Claude, com a sua marca.

Quem comenta a palavra-chave no seu post recebe uma resposta pública no comentário e um convite no direct com um botão. Tocou no botão, recebe o seu link. Tudo pela API oficial da Meta, por meio do Zernio, rodando 24 horas por dia, mesmo com o computador desligado.

## O que você precisa

- Claude com acesso ao modo que roda coisas no seu computador (Claude Code ou o app de desktop)
- Instagram em conta profissional (Comercial ou Criador de conteúdo)
- Conta no [Zernio](https://zernio.com) com o Instagram conectado

Confira os limites e preços atuais do Zernio no site deles antes de começar.

## Como instalar

Cole este pedido no Claude:

```
Instala a skill que está em github.com/contatobsoeiro-lgtm/robo-de-direct, na pasta skills/maquina-de-leads, e depois roda ela comigo.
```

O Claude baixa a skill, instala e começa a conversar com você: primeiro sobre o que você vai entregar no direct, depois sobre a cara do painel, e só então sobre a parte técnica, que ele faz sozinho.

## O que vem na pasta

- `skills/maquina-de-leads/SKILL.md`: o roteiro que o Claude segue com você
- `skills/maquina-de-leads/painel/`: o painel que fica no seu computador
- `skills/maquina-de-leads/referencias/`: modelos de texto por tipo de negócio e o que fazer quando algo trava

## Segurança

- O painel só abre no seu computador (`127.0.0.1`). Ninguém de fora acessa.
- A chave do Zernio fica num arquivo `.env` na pasta do painel, só no seu computador. Ela nunca vai para o GitHub.
- O robô só manda mensagem para quem comentou primeiro. Não use para disparo em massa.

Passo a passo completo, com imagens: no material do ClubIA.
