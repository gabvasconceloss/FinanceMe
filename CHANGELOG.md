# Changelog

## 1.2.0 — 2026-12-18

### Contas novas
- A tela de entrada ganhou a aba **Criar conta** (nome, e-mail e senha).
- Toda conta nova nasce **aguardando liberação** e mostra essa tela até ser liberada. O app abre
  sozinho quando o acesso é liberado.
- Cada conta usa o FinanceMe com os próprios dados.

### Administração
- Nova tela **Ajustes → Usuários** (só para o administrador): liberar, recusar ou tirar o acesso.
- Número de pedidos esperando no menu **Ajustes**.
- O administrador não vê as finanças de ninguém, só os pedidos de acesso.

### Segurança
- As regras do Firestore passaram a exigir conta liberada para ler ou gravar qualquer dado.
  **Publique o `firestore.rules` novo no console do Firebase.**

## 1.1.0 — 2026-12-18

### Nome e marca
- O app agora se chama **FinanceMe** em todo lugar: ícone, tela inicial do celular, título, login e arquivos exportados.
- Logo novo: um "F" sobre índigo, com o traço do meio em verde-esmeralda.
- Ícones do app gerados de novo (Android, iPhone e navegador).

### Visual
- Cor da marca índigo, separada das cores de dinheiro (esmeralda = receber, terracota = pagar, âmbar = pendente).
- Fundo neutro e cartões brancos; no escuro, grafite azulado.
- Números grandes na fonte normal, com algarismos alinhados, no lugar da fonte de "máquina de escrever".
- Tela **Mês** mais enxuta:
  - a cobertura das faturas fica dentro do cartão principal;
  - "A receber", "A pagar" e "Saldo previsto" ficam numa linha compacta;
  - cabeçalho com as setas de mês agrupadas.
- No computador, a tela **Mês** usa duas colunas: o resumo fica fixo à esquerda e os lançamentos à direita.
- O **Resumo** usa a largura toda no computador.
- Itens concluídos aparecem esmaecidos, não mais riscados.

### Compatibilidade
- Backups feitos na versão anterior (`caixa-backup-*.json`) continuam podendo ser restaurados.
- O tema e a data do último backup salvos na versão anterior são mantidos.

### Código
- Tipos de conta centralizados em `ACCOUNT_KIND_LABEL`.
- Fonte Geist Mono removida (não é mais usada).

## 1.0.0 — 2026-12-17
- Primeira versão: Mês, Pessoas, Faturas, Resumo, Ajustes, importação da planilha, backup e PWA instalável.
