# Quando algo travar

Resolva na ordem. Explique à pessoa em uma frase o que era.

| Sintoma | Causa mais comum | O que fazer |
|---|---|---|
| "O Zernio não reconheceu a chave" | Chave copiada pela metade ou apagada | Criar outra chave no Zernio (Home > Manage keys > Create key) e colar de novo na tela Conexão |
| "Não achei nenhum Instagram conectado" | Conta não conectada ou é conta pessoal | Mudar para conta profissional no app e conectar em Connections > New Connection > Instagram |
| Comentou e nada aconteceu | Automação desligada, comentário feito antes de ligar, ou teste com a própria conta | Conferir o interruptor, comentar de novo com OUTRO perfil |
| Resposta pública saiu, DM não chegou | Mensagens não liberadas na conexão | Reconectar o Instagram no Zernio aceitando o acesso a mensagens |
| Histórico mostra "esperando o toque" | A pessoa recebeu o convite e não tocou no botão | Normal. Se for a maioria, reescrever o convite e o texto do botão |
| Histórico mostra "pulada" | A pessoa já recebeu antes ou não passou na regra | O motivo aparece embaixo do resultado |
| Duas automações com a mesma palavra | Disputam o mesmo comentário | Desligar uma ou trocar a palavra |
| "pediu um cartão cadastrado" | Passou do limite gratuito do Zernio | Conferir o plano em zernio.com; a pessoa decide se cadastra cartão |
| Painel não abre | Node não instalado ou porta ocupada | `node -v` (precisa 18+); o painel tenta a porta seguinte e mostra o endereço |
| Criar automação devolve erro do Zernio | A API mudou um campo | Ler a mensagem, conferir em docs.zernio.com e ajustar `montarRobo` em `rotas.mjs` |

Limites e preços do Zernio mudam. Antes de afirmar um número, confira em zernio.com.
