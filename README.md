# FinanceMe

**No ar:** https://financeme-sage.vercel.app

App de controle financeiro pessoal que substitui a planilha `Controle_Financeiro_Gabriel.xlsx`.
Funciona no navegador e pode ser **instalado no celular como um app** (PWA), inclusive sem internet.

Ele responde, logo na primeira tela:

- **Quanto eu tenho em mãos agora** (o que já recebi menos o que já paguei)
- **Quanto ainda falta receber** e de quem
- **Se o que eu já recebi cobre as faturas** que faltam pagar

---

## Sumário

1. [Como usar no dia a dia](#1-como-usar-no-dia-a-dia)
2. [Rodar no seu computador](#2-rodar-no-seu-computador)
3. [Firebase (o banco de dados)](#3-firebase-o-banco-de-dados)
4. [Publicar na internet (Vercel)](#4-publicar-na-internet-vercel)
5. [Instalar no celular](#5-instalar-no-celular)
6. [Importar a planilha antiga](#6-importar-a-planilha-antiga)
7. [Backup e restauração](#7-backup-e-restauração)
8. [Perguntas comuns](#8-perguntas-comuns)
9. [Para quem for mexer no código](#9-para-quem-for-mexer-no-código)

---

## 1. Como usar no dia a dia

| Tela | Para quê |
|---|---|
| **Mês** | O mês atual: em mãos, falta receber, falta pagar, saldo previsto (falta receber − falta pagar) e a barra "dá para pagar as faturas?". Logo abaixo, os **vencimentos**: contas atrasadas ou vencendo nos próximos 5 dias, com botão **Paguei**. Use as setas (ou arraste para o lado) para ver outros meses. |
| **Pessoas** | Quem te deve e quanto. Crie, edite ou arquive pessoas aqui. Toque numa pessoa para ver tudo dela e **cobrar pelo WhatsApp** (com a sua chave Pix na mensagem). |
| **Faturas** | Cada cartão/empréstimo com a fatura do mês, o histórico e os vencimentos. Crie, edite ou arquive contas aqui. |
| **Resumo** | O ano inteiro: gráfico, meses no vermelho, média por mês e a tabela igual ao "Resumo Anual" da planilha. |
| **Ajustes** | Backup, exportar para Excel, importar, **chave Pix** para as cobranças, tema claro/escuro, instalar o app, sair. Para o administrador, também **Usuários** (liberar contas novas). |

**Vencimentos:** cartão e empréstimo precisam de um **dia de vencimento** (obrigatório ao criar a conta).
Contas atrasadas ou vencendo aparecem em destaque no Mês e em Faturas, e o número delas aparece no
menu **Mês** e no ícone do app instalado.

**Atalhos nos lançamentos:**

- **Tocar no círculo** marca como recebido/pago. Aparece "Desfazer" por 5 segundos.
- **Arrastar para a direita** também marca. **Arrastar para a esquerda** ou **segurar o dedo** abre o menu:
  *Recebi parte*, *Mover para o próximo mês*, *Duplicar*, *Editar*, *Excluir*.
- O botão **+** (canto de baixo) cria um lançamento. Lá dá para **parcelar** (ex.: R$ 600 em 3x) ou **repetir todo mês**.

---

## 2. Rodar no seu computador

Precisa ter o [Node.js](https://nodejs.org) (versão 20 ou mais nova) instalado.

1. Abra um terminal na pasta do projeto.
2. Na primeira vez, instale as dependências:
   ```bash
   npm install
   ```
3. Confira se existe o arquivo **`.env`** na pasta (ele não vai para o GitHub, de propósito).
   Se não existir, copie o `.env.example` para `.env` e preencha com os dados do Firebase (seção 3).
4. Rode:
   ```bash
   npm run dev
   ```
5. Abra o endereço que aparecer (normalmente http://localhost:5173) e entre com seu e-mail e senha.

---

## 3. Firebase (o banco de dados)

O projeto no Firebase se chama **FinanceMe** (ID `financeme-7105b`). Os dados ficam no **Firestore**
e o login é feito pelo **Firebase Authentication** (e-mail e senha).

### 3.1 Contas e liberação de acesso

Qualquer pessoa pode **criar conta** na tela de entrada (aba **Criar conta**), mas a conta nasce
**aguardando liberação** e não acessa nada até o administrador liberar.

- **Administrador:** a conta `gabrivasc2411@gmail.com`. O e-mail está escrito em `firestore.rules`
  (função `isAdmin`) e, como hash SHA-256, em `src/domain/access.ts`. Para trocar, mude os dois.
- **Liberar alguém:** **Ajustes → Usuários**. Pedidos novos aparecem primeiro, com **Liberar acesso** ou
  **Recusar**. Quem já tem acesso pode perder com **Tirar acesso**. Quando há pedidos esperando, aparece
  um número no menu **Ajustes**.
- Cada conta liberada usa o app com os **próprios** dados. O administrador libera o acesso, mas **não**
  vê as finanças de ninguém.
- A trava está nas regras do Firestore, não só na tela: sem liberação, o banco recusa qualquer leitura
  ou gravação.

Para o cadastro funcionar, a criação de contas precisa estar ligada no Firebase:
**Authentication → Configurações → Ações do usuário → "Ativar criação (inscrição)"**.

Esqueceu a senha? Na tela de login do app, toque em **Esqueci minha senha**. O link chega por e-mail.

### 3.2 Regras de segurança

As regras estão no arquivo [`firestore.rules`](firestore.rules): cada usuário só lê e grava os
**próprios** dados, só depois de liberado, e qualquer acesso sem login é negado.
**Sempre que esse arquivo mudar, publique de novo:**

1. No console, vá em **Firestore Database → Regras**.
2. Apague o que estiver lá, cole o conteúdo de `firestore.rules` e clique em **Publicar**.

### 3.3 Sobre as chaves no `.env`

As variáveis `VITE_FIREBASE_*` **não são segredo**: todo app web do Firebase precisa delas no navegador.
Quem protege os dados são as regras do item 3.2 e o login. **Nunca** coloque no projeto uma
"service account" ou chave privada do Firebase Admin.

---

## 4. Publicar na internet (Vercel)

A Vercel hospeda o app de graça e atualiza sozinha toda vez que o código muda no GitHub.

1. Crie uma conta em https://vercel.com usando **"Continue with GitHub"**.
2. Clique em **Add New… → Project**, encontre o repositório **FinanceMe** e clique em **Import**.
3. Antes de clicar em Deploy, abra **Environment Variables** e adicione as 4 variáveis,
   com os mesmos valores do seu `.env`:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
4. Clique em **Deploy** e espere cerca de 1 minuto. A Vercel mostra o endereço do app
   (hoje: **https://financeme-sage.vercel.app**).
5. **Libere esse endereço no Firebase**, senão o login não funciona:
   console do Firebase → **Authentication → Settings → Domínios autorizados → Adicionar domínio**
   → cole o endereço **sem** `https://` (ex.: `financeme-xxxx.vercel.app`).

As configurações de rotas e de cache já estão no [`vercel.json`](vercel.json): não precisa mexer em nada.

**Publicar uma versão nova pelo terminal** (é assim que o app está publicado hoje):

```bash
npx vercel deploy --prod
```

O `.vercelignore` garante que a planilha, o seed e o `.env` nunca são enviados para a Vercel.

**Atualizações:** quando o código muda no GitHub, a Vercel publica a versão nova. Quem estiver com o
app aberto vê o aviso **"Nova versão disponível — Atualizar"**. Nada recarrega sozinho no meio do uso.

---

## 5. Instalar no celular

**Android (Chrome):** abra o endereço do app, vá em **Ajustes → Instalar app**
(ou menu **⋮ → Instalar app**). O ícone "FinanceMe" aparece na tela inicial.

**iPhone (Safari):**

1. Abra o endereço do app **no Safari** (em outros navegadores não funciona).
2. Toque em **Compartilhar** (o quadrado com a seta para cima).
3. Escolha **Adicionar à Tela de Início** e depois **Adicionar**.

Instalado, o app abre em tela cheia e **funciona sem internet**: mostra os últimos dados e guarda o
que você mudar, enviando quando a conexão voltar.

---

## 6. Importar a planilha antiga

1. No app, vá em **Ajustes → Importar ou restaurar**.
2. Escolha a planilha (`.xlsx`, uma aba por mês) **ou** o `seed_dados.json`.
3. Confira a **prévia**: meses, totais de cada mês, pessoas e contas novas e avisos.
4. Se algum mês já existir no app, você escolhe se **substitui** ou **pula**. Importar duas vezes
   não duplica nada.
5. Toque em **Importar**.

Regras da importação:

- A **pessoa** vem do começo da descrição: `"Ryan - Uber"` vira a pessoa *Ryan*.
- **Parcelas** são reconhecidas pelo "N/M" na descrição: `"Empréstimo 2/3"`.
- Cartões e empréstimos viram **contas** (Cartão 1, Cartão 2, Empréstimo…).
- Valor vazio vira "a definir" (ex.: a fatura que ainda não chegou).

> **Atenção, Janeiro/2027 na planilha:** duas linhas "Ryan - Empréstimo dia 15/12" (R$ 265 e R$ 154)
> estão marcadas com ✅ em vez de ✔, e por isso a planilha não as somava. O app importa as duas
> como **recebidas** e mostra um aviso na prévia. Confira se é isso mesmo.

---

## 7. Backup e restauração

Em **Ajustes → Backup e exportação**:

- **Baixar backup (.json):** cópia completa de tudo. Guarde no Google Drive, no e-mail etc.
  O app mostra a data do último backup e **avisa quando passar de 30 dias**.
- **Baixar planilha (.xlsx):** a planilha no **mesmo formato da original** (Resumo Anual + uma aba
  por mês, com as fórmulas). Serve para abrir no Excel. Também pode ser importada de volta.

**Para restaurar:** **Ajustes → Importar ou restaurar** e escolha o arquivo `.json` do backup.
Você escolhe entre:

- **somar** ao que já existe (itens iguais são atualizados, nada é duplicado); ou
- **deixar o app igual ao backup** (apaga o que não estiver no arquivo).

---

## 8. Perguntas comuns

**Preciso reativar o banco de vez em quando, como no Supabase?**
Não. O Firestore não "dorme" por falta de uso no plano gratuito (Spark), então não há nada para reativar.

**Vai custar alguma coisa?**
Para uso pessoal, não. O plano gratuito permite 50 mil leituras e 20 mil gravações por dia, e o app
usa uma fração disso: ele guarda os dados no aparelho e só baixa o que mudou.

**Abri o app sem internet e mexi em coisas. Perdi?**
Não. As mudanças ficam guardadas no aparelho e são enviadas sozinhas quando a internet voltar.
Enquanto isso, aparece o aviso "Sem internet" no topo.

**Troquei de celular.**
Instale o app no aparelho novo e entre com o mesmo e-mail e senha: os dados estão na nuvem.

**Saí da conta. O que acontece com os dados no aparelho?**
Ao tocar em **Sair**, o app apaga a cópia local daquele aparelho. Os dados continuam na nuvem.

---

## 9. Para quem for mexer no código

**Tecnologias:** Vite + React 19 + TypeScript, Tailwind CSS v4, componentes shadcn/ui, TanStack Query
(com cache persistido no IndexedDB), Firebase (Firestore com cache offline + Auth), Recharts,
motion, SheetJS (xlsx), vite-plugin-pwa e Vitest.

```bash
npm run dev      # servidor de desenvolvimento
npm run build    # checa os tipos e gera a versão de produção em dist/
npm run preview  # serve o dist/ localmente
npm run lint     # ESLint
npm test         # testes (Vitest)
```

**Testes:** `src/domain/domain.test.ts` cobre dinheiro, meses, parcelas, nomes, somatórios e WhatsApp.
`src/import/acceptance.test.ts` é o **teste de aceite**: importa o seed e a planilha e confere os
totais mês a mês contra a tabela abaixo. Ele é pulado se os arquivos com dados pessoais não estiverem
na pasta, porque eles ficam fora do git.

| Mês | Receita total | Já recebido | Despesas | Saldo |
|---|---:|---:|---:|---:|
| Nov/25 | 1.767,00 | 1.767,00 | 1.767,00 | 0,00 |
| Jul/26 | 3.776,48 | 3.776,48 | 3.717,00 | 59,48 |
| Ago/26 | 3.417,95 | 0,00 | 3.818,00 | −400,05 |
| Set/26 | 6.973,50 | 0,00 | 6.430,44 | 543,06 |
| Out/26 | 5.830,00 | 0,00 | 5.824,25 | 5,75 |
| Nov/26 | 4.327,00 | 0,00 | 4.158,88 | 168,12 |
| Dez/26 | 4.350,00 | 4.350,00 | 4.485,50 | −135,50 |
| Jan/27 | 4.050,00 | 0,00 | 3.395,00 | 655,00 |

`src/export/export.test.ts` confere que exportar para `.xlsx` e importar de volta dá os mesmos totais.

**Organização:**

```
src/
  domain/      regras puras (dinheiro, meses, parcelas, totais, vencimentos, WhatsApp)
  import/      leitura do seed JSON e da planilha .xlsx + gravação
  export/      backup JSON e planilha .xlsx
  data/        acesso ao Firestore (api.ts) e hooks do React Query (hooks.ts)
  app/         provedores: tema, login, cache, estado da interface
  components/  telas e peças de interface
  pages/       uma página por rota
firestore.rules  regras de segurança do banco
vercel.json      rotas e cache da hospedagem
```

**Regras importantes:**

- Totais **nunca** são gravados no banco: são sempre calculados (`src/domain/summary.ts`).
- Valores em reais são somados em centavos para não acumular erro de arredondamento.
- Marcar como concluído grava `settled_amount = amount`. Desmarcar zera.
