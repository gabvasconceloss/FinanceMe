# Changelog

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
