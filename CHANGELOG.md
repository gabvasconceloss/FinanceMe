# Changelog

## 1.3.1 — 2026-12-19

### Saldo previsto do mês
- Agora é **falta receber − falta pagar** e muda conforme você marca os itens.
  Exemplo: a receber R$ 100 + R$ 200 e a pagar R$ 200 dá R$ 100; marcando que recebeu os R$ 100
  (sem marcar o pagamento), fica R$ 0.
- O **Resumo** anual continua com receitas − despesas, igual à planilha.

### Correções
- O campo de valor aceita **R$ 0,00**: antes, digitar 0 deixava o campo vazio.
- Itens já pagos ou recebidos têm a opção **Corrigir valor pago/recebido**. Com R$ 0,00, o item volta para pendente.
- Lançamentos podem ter valor R$ 0,00.

## 1.3.0 — 2026-12-19

### Vencimentos
- Cartão e empréstimo agora exigem **dia de vencimento**, tanto na tela da conta quanto no lançamento rápido.
  Contas antigas sem dia mostram um aviso para definir.
- A tela **Mês** mostra os vencimentos logo abaixo do resumo: contas atrasadas (até 60 dias) e as que vencem
  nos próximos 5 dias, com botão **Paguei**.
- Na lista de "A pagar", os grupos com conta atrasada ou vencendo sobem para o topo e ficam destacados.
- Número de contas vencendo no menu **Mês** e no ícone do app instalado.

### Cobrança com Pix
- Nova seção **Ajustes → Cobrança por Pix**: chave (CPF, CNPJ, e-mail, celular ou aleatória) e nome do titular.
- A chave vai sozinha numa linha da mensagem do WhatsApp, fácil de copiar. Dá para desligar em cada cobrança.

### Navegação
- Botão **‹ Voltar** visível nas telas internas (Usuários, Importar e a página de cada pessoa).
- Pessoas e contas saíram de Ajustes: ficam só em **Pessoas** e **Faturas**, que agora também mostram as arquivadas.
- O e-mail saiu do rodapé da barra lateral.

### Segurança
- Regra nova para as preferências (chave Pix). **Publique o `firestore.rules` novo no console do Firebase.**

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
