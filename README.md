# Gestão de Visitas a Clientes

Aplicação web **PWA** para a gestão de visitas a clientes, partilhada por um máximo de **três utilizadores autorizados**, com **cifragem ponta-a-ponta (E2EE)**, **sincronização em tempo real** e **alojamento gratuito**.

> Os dados das visitas são cifrados **no dispositivo** antes de serem enviados para o servidor. Nem o administrador da infraestrutura do Supabase consegue ler o conteúdo dos registos.

---

## Estado atual da configuração

O **backend Supabase está criado, configurado e testado** (projeto `gestao-visitas`, ref. `eoubpagksgakeobfgxpl`, região West EU — Paris, plano Free) e a **aplicação está publicada no GitHub Pages** em <https://chambelze-star.github.io/gest-o-de-visitas/> (repositório público `chambelze-star/gest-o-de-visitas`, workflow GitHub Actions `Deploy to GitHub Pages`):

| Item | Estado |
| --- | --- |
| Esquema, RLS e Realtime (`0001`–`0003`) | ✅ Aplicados; 6 tabelas com RLS, 22 políticas, `visits` na publicação `supabase_realtime` |
| Privilégios mínimos | ✅ `anon` sem privilégios em tabelas; `authenticated` só `SELECT/INSERT/UPDATE/DELETE`; `TRUNCATE/REFERENCES/TRIGGER` revogados |
| Edge Functions (`admin-invite`, `admin-revoke`, `admin-list-users`) | ✅ Publicadas com `--no-verify-jwt` e autenticação própria por utilizador + perfil admin |
| Edge Function `send-visits-email` (enviar grelha por email) | ⏳ Código pronto em `supabase/functions/send-visits-email/`; **falta publicar a função** e configurar um fornecedor de email (`BREVO_API_KEY` ou `RESEND_API_KEY` + `EMAIL_FROM`) — ver secções 6 e 10 |
| Autenticação | ✅ Email/palavra-passe; **registo público desativado**, confirmação de email ligada, linking manual e sign-ins anónimos desligados |
| Administrador inicial | ✅ Conta criada e confirmada (email em `.secrets/supabase-project.txt`; a palavra-passe não é escrita na documentação) |
| Cifragem inicializada | ✅ Versão de chave 1; código de recuperação guardado em `.secrets/recovery-code.txt` (não versionado) |
| URL Configuration do Auth | ✅ Site URL `https://chambelze-star.github.io/gest-o-de-visitas/`; Redirect URLs: `https://chambelze-star.github.io/gest-o-de-visitas/**`, `http://localhost:5173/**`, `http://127.0.0.1:5173/**` |
| Edge Function secret `SITE_URL` | ✅ `https://chambelze-star.github.io/gest-o-de-visitas/` (usado no `redirectTo` dos convites) |
| GitHub Pages | ✅ **Publicado** em <https://chambelze-star.github.io/gest-o-de-visitas/> — workflow `Deploy to GitHub Pages` concluído com sucesso (build + deploy); repo tornado público (GitHub Pages no plano Free exige repositório público) |
| Testes E2E contra produção (GitHub Pages) | ✅ **10/10** (5 testes × `chromium` + `mobile-chrome`, 1,0 min) com `E2E_BASE_URL=https://chambelze-star.github.io/gest-o-de-visitas/` |
| Token pessoal Supabase usado no deploy por CLI | ✅ **Revogado** no dashboard em 2027-01-01 e removido de `.secrets/` (os deploys futuros exigem gerar um novo token temporário) |

**Primeiro acesso (importante):**

1. Abra a aplicação publicada em <https://chambelze-star.github.io/gest-o-de-visitas/> (ou, em desenvolvimento, `npm run dev` → <http://localhost:5173>).
2. Inicie sessão com o email/senha do administrador guardados em `.secrets/supabase-project.txt` (recomenda-se alterar a palavra-passe após o primeiro login).
3. A conta aparece em **“A aguardar autorização”** (não há dispositivos com chave). Clique em **“Tenho um código de recuperação”** e introduza o código de `.secrets/recovery-code.txt` (uma linha, 29 caracteres). Isto autoriza este dispositivo.
4. **Altere a palavra-passe** na própria app: canto superior direito → **menu do utilizador** (avatar/inicial ou email) → **“Alterar palavra-passe”**; ou no dashboard Supabase → Authentication → Users.
5. Em **Administração → Renovar chave** (`Renovar chave`), gere uma **nova versão de chave e um novo código de recuperação**. Guarde-o num gestor de palavras-passe/cofre e elimine a pasta `.secrets/` (e o token) quando já não precisar dela.

> Os ficheiros `.env.local` e `.secrets/` estão no `.gitignore`. Nunca os publique nem os inclua em capturas de ecrã. O código de recuperação e a palavra-passe são segredos reais.

---

## Índice

0. [Estado atual da configuração](#estado-atual-da-configuração)
1. [Funcionalidades](#funcionalidades)
2. [Arquitetura](#arquitetura)
3. [Estrutura de ficheiros](#estrutura-de-ficheiros)
4. [Requisitos](#requisitos)
5. [Instalar dependências](#1-instalar-dependências)
6. [Executar localmente](#2-executar-localmente)
7. [Criar conta gratuita no Supabase](#3-criar-conta-gratuita-no-supabase)
8. [Criar o projeto Supabase](#4-criar-o-projeto-supabase)
9. [Executar os scripts SQL](#5-executar-os-scripts-sql)
10. [Configurar a autenticação](#6-configurar-a-autenticação)
11. [Criar os três utilizadores](#7-criar-os-três-utilizadores)
12. [Configurar o Realtime](#8-configurar-a-sincronização-em-tempo-real)
13. [Configurar as variáveis de ambiente](#9-configurar-as-variáveis-de-ambiente)
14. [Publicar no GitHub Pages](#10-publicar-no-github-pages)
15. [Instalar no smartphone (PWA)](#11-instalar-a-aplicação-num-smartphone)
16. [Como funciona a cifragem](#12-como-funciona-a-cifragem)
17. [Recuperar as chaves](#13-como-recuperar-as-chaves-criptográficas)
18. [Adicionar/remover utilizadores](#14-como-adicionar-ou-remover-utilizadores)
19. [Cópias de segurança](#15-cópias-de-segurança-cifradas)
20. [Recuperar os dados](#16-como-recuperar-os-dados)
21. [Limitações dos planos gratuitos](#17-limitações-dos-planos-gratuitos)
22. [Riscos de segurança residuais](#18-riscos-de-segurança-residuais)
23. [Chaves públicas vs. privadas](#chaves-públicas-vs-privadas-do-supabase)
24. [Testes](#testes)
25. [Segredos e ficheiros locais](#segredos-e-ficheiros-locais)
26. [Custos](#custos)

---

## Funcionalidades

- Registo de visitas: **data**, **cliente**, **telefone**, **morada**, **resultado** (lista com apenas duas escolhas: **Sim** ou **Não**; obrigatório) e **observações** (várias linhas). Registos antigos com texto livre no resultado continuam a ser apresentados e, ao editar, mantêm o valor como “(valor antigo)” até ser escolhido Sim/Não.
- Consulta, adição, edição e eliminação por qualquer utilizador autorizado.
- **Sincronização em tempo real** entre os três utilizadores (Fetch + Publish/Subscribe via Supabase Realtime/WebSockets), sem recarregar a página.
- **Cifragem ponta-a-ponta** (AES-256-GCM + RSA-OAEP-256) — o servidor guarda apenas texto cifrado.
- Autenticação por email/palavra-passe (Supabase Auth), registo público **desativado**, criação **só por convite**, limite de **3 utilizadores** aplicado no backend.
- **Menu do utilizador** (canto superior direito, após o login) com **“Alterar palavra-passe”** e **“Terminar sessão”**, e ecrã **“Definir nova palavra-passe”** quando se entra através de uma ligação de recuperação de email — sem afetar o E2EE (a chave de cifragem não é alterada).
- Registos apresentados numa **tabela**: uma linha por visita e colunas Data, Cliente, Telefone, Morada, Resultado, Observações e Ações (editar/eliminar). Cabeçalhos ordenáveis (Data, Cliente, Resultado) e deslocamento horizontal em ecrãs estreitos.
- **Paginação** no cliente: 10/25/50 registos por página (10 por omissão), barra com “A mostrar X–Y de Z registos”, botões Primeira/Anterior/Seguinte/Última e números de página (com elipses quando há muitas); volta à página 1 ao filtrar, ordenar ou mudar o tamanho de página, e ajusta-se automaticamente quando a lista encolhe. A exportação Excel e o envio por email incluem **todos os registos filtrados (todas as páginas)**, não apenas a página visível.
- Pesquisa, filtros (data, cliente, resultado — lista Todos/Sim/Não), ordenação (data, cliente, resultado, atualização), total de registos.
- **Exportar Excel (`.xlsx`)**: botão na barra de ferramentas que descarrega todos os registos filtrados e ordenados (todas as páginas, não só a página visível) num ficheiro Excel real (`visitas-AAAA-MM-DD.xlsx`, folha “Visitas”, cabeçalho fixo, filtro automático e colunas dimensionadas). O ficheiro é gerado **inteiramente no navegador** (ZIP + XML sem dependências externas, sem enviar dados para servidor nenhum). ⚠️ O ficheiro exportado contém os dados em **texto simples** — guarde-o em segurança e elimine-o quando já não precisar.
- **Enviar por email**: botão que envia esse mesmo ficheiro Excel para o **email da conta com sessão iniciada** (o destinatário é obtido no servidor a partir da sessão — nunca é indicado pelo cliente). Pede confirmação prévia com aviso de que o ficheiro segue em texto simples. Usa a Edge Function `send-visits-email`, que valida sessão/perfil ativo, nome e assinatura do `.xlsx`, tamanho máximo (~5 MB) e aplica um intervalo mínimo de 1 minuto entre envios. Requer um fornecedor de email configurado (ver secção 6, ponto 4) e a função publicada (ver secção 10).
- Indicadores de ligação e de sincronização, identificação do utilizador, modo claro/escuro.
- **PWA** instalável (Android, iOS, Windows, macOS, Linux), com aviso offline.
- Deteção de conflitos de edição simultânea; rotação de chaves; revogação de utilizadores.

---

## Arquitetura

```
┌─────────────────────────────────────────────────────────────┐
│  Navegador (PWA)                                            │
│  React + TypeScript + Vite + Tailwind                       │
│  · Web Crypto API — cifragem/decifragem local (E2EE)        │
│  · IndexedDB — chaves criptográficas do dispositivo         │
│  · Service Worker — cache de recursos estáticos (sem dados) │
└───────────────┬──────────────────────────────┬──────────────┘
                │ HTTPS (REST/Auth)            │ WebSockets
                │                              │ (Realtime)
┌───────────────▼──────────────────────────────▼──────────────┐
│  Supabase (plano gratuito)                                   │
│  · Postgres (dados cifrados + metadados)                     │
│  · Auth (email/password, convites)                           │
│  · Realtime (postgres_changes)                               │
│  · Edge Functions (convite/revogação — service_role só aqui) │
└──────────────────────────────────────────────────────────────┘
        ▲                                  ▲
        │ estático                         │
┌───────┴────────┐              ┌──────────┴───────────┐
│ GitHub Pages   │              │ GitHub Actions       │
│ (HTML/JS/CSS)  │              │ (build + deploy)     │
└────────────────┘              └──────────────────────┘
```

**Modelo de dados** (tabelas):

| Tabela | Conteúdo |
| --- | --- |
| `visits` | `id`, `ciphertext`, `iv`, `key_version`, `version`, `updated_by`, `updated_at` — **só cifrado** |
| `profiles` | `user_id`, `role` (admin/member), `is_active` |
| `public_keys` | chave pública RSA (JWK) por utilizador/dispositivo |
| `key_shares` | chave partilhada cifrada (RSA-OAEP) por utilizador/dispositivo/versão |
| `recovery_keys` | chave partilhada cifrada (AES-KW) com a frase de recuperação |
| `key_state` | versão atual da chave de cifragem |

---

## Estrutura de ficheiros

```text
gestao-visitas/
├── .env.example              # variáveis de ambiente de exemplo
├── .env.local                # (local, não versionado) URL + publishable key reais
├── .secrets/                 # (local, não versionado) projeto, código de recuperação, token CLI
├── .gitignore
├── index.html
├── package.json
├── vite.config.ts            # base relativa, CSP em produção, Tailwind
├── vitest.config.ts
├── playwright.config.ts
├── tsconfig*.json
├── scripts/
│   └── generate-icons.mjs    # gera os ícones PNG da PWA
├── public/
│   ├── manifest.webmanifest
│   ├── sw.js                 # Service Worker (não guarda dados pessoais)
│   ├── favicon.svg
│   ├── robots.txt
│   └── icons/
├── supabase/
│   ├── migrations/
│   │   ├── 0001_schema.sql   # tabelas + triggers (perfil automático, limite 3)
│   │   ├── 0002_rls.sql      # Row Level Security
│   │   └── 0003_realtime.sql # publicação Realtime
│   └── functions/
│       ├── admin-invite/     # convidar utilizador (service_role, servidor)
│       ├── admin-revoke/     # revogar utilizador
│       ├── admin-list-users/ # listar emails (painel admin)
│       └── send-visits-email/ # enviar grelha (.xlsx) para o email da conta
├── .github/workflows/deploy.yml
├── tests/
│   ├── crypto.test.ts
│   ├── validation.test.ts
│   ├── search.test.ts
│   ├── visit-form.test.tsx
│   └── e2e/visits.spec.ts    # Playwright (requer credenciais reais)
└── src/
    ├── main.tsx / App.tsx / index.css
    ├── config/env.ts
    ├── types.ts
    ├── lib/                  # crypto, supabase, data, session, visits, sync, keyStore…
    ├── hooks/                # useAuth, useCryptoSession, useVisits, useTheme…
    └── components/           # UI (Login, VisitsPage, AdminPanel, formulários…)
```

---

## Requisitos

- Node.js 20 ou superior e npm.
- Uma conta gratuita no [Supabase](https://supabase.com) e no [GitHub](https://github.com).

---

## 1. Instalar dependências

```bash
npm install
```

---

## 2. Executar localmente

Antes de executar, preencha o ficheiro `.env.local` (ver [secção 9](#9-configurar-as-variáveis-de-ambiente)). Depois:

```bash
npm run dev
```

O servidor de desenvolvimento fica em `http://localhost:5173`.

Para testes e build de produção:

```bash
npm run check     # type-check + Vitest + build de produção
npm run test      # testes unitários + componente (Vitest)
npm run build     # gera dist/ com type-check
npm run preview   # pré-visualiza a build de produção (http://localhost:4173)
```

> Neste ambiente, o Node/npm está em `C:\Users\chamb\Downloads\FRISMAG\instalador\node` (não há `npx`); use `& "...\node\npm.cmd" run check` com essa pasta no `PATH`.

---

## 3. Criar conta gratuita no Supabase

1. Vá a <https://supabase.com> e clique em **Start your project** (ou inicie sessão com GitHub/Google).
2. Confirme o email.
3. Crie uma **organização** (o nome serve apenas para si).

---

## 4. Criar o projeto Supabase

1. Em **Dashboard → New project**:
   - **Organization**: a sua organização.
   - **Name**: por exemplo `gestao-visitas`.
   - **Database Password**: guarde-a em segurança (não é usada pela app, só para acesso direto ao Postgres).
   - **Region**: escolha a região mais próxima (p. ex. `EU West (Ireland)`).
2. Clique em **Create new project** e aguarde a criação (~1 min).

---

## 5. Executar os scripts SQL

1. No dashboard do projeto, abra **SQL Editor** (ícone no menu lateral).
2. Clique em **New query**.
3. Cole, por ordem, o conteúdo de cada ficheiro em `supabase/migrations/` e execute com **Run**:
   - `0001_schema.sql`
   - `0002_rls.sql`
   - `0003_realtime.sql`

> Alternativa (CLI): `supabase db push` após configurar o `supabase link --project-ref <id>`. A CLI exige Docker para `db push`; para as Edge Functions use `--use-api` (ver secção 10).

O `0002_rls.sql` inclui ainda o **hardening de privilégios** (mínimo privilégio): `revoke all ... from anon`, revogação de `TRUNCATE/REFERENCES/TRIGGER` a `authenticated`, `GRANT` explícito de DML nas 6 tabelas a `authenticated` e `GRANT ALL` a `service_role`. Isto é necessário porque o Supabase concede privilégios por omissão a tabelas novas do schema `public`.

Verificação rápida no SQL Editor:

```sql
select grantee, count(*) as n
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated', 'service_role')
group by grantee;
-- esperado: authenticated 24 | service_role 42 (anon não aparece = 0 privilégios)
```

---

## 6. Configurar a autenticação

1. **Authentication → Sign In / Providers → Email**:
   - **Enable Email provider**: ligado.
   - **Confirm email**: ligado.
   - **Allow new users to sign up**: **DESLIGADO** (registo público desativado — obrigatório).
   - **Allow manual linking** e **Allow anonymous sign-ins**: **DESLIGADOS**.
2. **Authentication → URL Configuration**:
   - **Site URL**: `https://chambelze-star.github.io/gest-o-de-visitas/` (já configurado; use o URL da sua própria publicação se alojar noutro sítio).
   - **Redirect URLs**: `https://chambelze-star.github.io/gest-o-de-visitas/**`, `http://localhost:5173/**` e `http://127.0.0.1:5173/**` (já configurado).
3. **Edge Functions → Secrets**: `SITE_URL` está definido como `https://chambelze-star.github.io/gest-o-de-visitas/` (usado no `redirectTo` dos convites por email). Se publicar noutro URL, atualize este segredo.
4. **Authentication → Emails → SMTP Settings (obrigatório para convites e recuperação de palavra-passe reais)**:
   - O serviço de email **incorporado** do Supabase é só para testes: envia no máximo **2 emails por hora** (partilhados por todos os tipos de email) e **só entrega a endereços da equipa da organização**; para outros endereços (p. ex. `@hotmail.com`, `@gmail.com`) o email nunca chega ou o pedido devolve `429 over_email_send_rate_limit`.
   - Configure um **SMTP próprio** (qualquer fornecedor com plano gratuito, p. ex. Brevo — `smtp-relay.brevo.com`, porta 587, login + chave SMTP, remetente verificado; ou o SMTP do Gmail com palavra-passe de aplicação). Ao guardar no dashboard, o limite sobe para 30 emails/hora e o envio passa a funcionar para qualquer destinatário.
   - Sem SMTP próprio, os convites e os emails de recuperação **não são entregues**; nesse caso, crie/atualize a palavra-passe do utilizador diretamente no dashboard (Authentication → Users) ou no SQL Editor.
5. **Envio da grelha por email (botão “Enviar por email”)** — a Edge Function `send-visits-email` usa uma **API de email transacional** (não o SMTP do Auth). Escolha um fornecedor gratuito:
   - **Brevo** (recomendado; plano gratuito ~300 emails/dia): crie conta em <https://www.brevo.com>, confirme o **remetente** (Senders → adicionar e verificar o email, p. ex. o do administrador ou um Gmail) e crie uma **API key** (SMTP & API → API keys).
   - **Resend** (alternativa): API key em <https://resend.com> e um domínio verificado para o remetente (`EMAIL_FROM`).
   - Em **Edge Functions → Secrets** (ou com a CLI) defina:
     - `EMAIL_FROM` = endereço remetente verificado no fornecedor;
     - `EMAIL_FROM_NAME` = (opcional) nome apresentado, p. ex. `Gestão de Visitas`;
     - `BREVO_API_KEY` = chave da Brevo **ou** `RESEND_API_KEY` = chave da Resend.
   - Publique a função (ver secção 10): `supabase functions deploy send-visits-email ...`.
   - Enquanto não estiver configurada, o botão mostra um erro claro (“O envio de email ainda não está configurado…”).

> O limite máximo de 3 utilizadores e a desativação do registo público são aplicados no backend (trigger `profiles_user_limit` + definição de autenticação + Edge Function `admin-invite`), não apenas na interface.

---

## 7. Criar os três utilizadores

Como o registo público está desativado, os utilizadores são criados **apenas por convite**:

**Opção A — via painel da aplicação (recomendado):**
1. O administrador (o primeiro utilizador) inicia sessão, inicializa a cifragem e, no painel **Administração**, convida os restantes por email.

**Opção B — via dashboard do Supabase:**
1. **Authentication → Users → Add user → Invite user**, e indique o email.
2. O convidado recebe um email e define a sua palavra-passe.

> ⚠️ O email de convite/recuperação só é entregue depois de configurar um **SMTP próprio** (ver ponto 4 da secção 6). Enquanto usar o SMTP incorporado do Supabase, o convidado não recebe o email: crie o utilizador com **Add user → Create new user** (definindo uma palavra-passe temporária e marcando *Auto Confirm User*) ou defina/altere a palavra-passe em **Authentication → Users**. Qualquer utilizador autenticado pode depois alterar a sua própria palavra-passe na app (menu do utilizador, canto superior direito → “Alterar palavra-passe”).

> **Nota importante**: o **primeiro** utilizador criado torna-se automaticamente **administrador** (o trigger `handle_new_user` atribui `role = 'admin'` ao primeiro perfil). No projeto já configurado, o administrador inicial foi criado diretamente em **Authentication → Users → Add user** (com *Auto confirm user*), pelo que não precisa de convite. Se pretender alterar papéis manualmente, execute no SQL Editor:
> ```sql
> update public.profiles set role = 'admin' where user_id = '<uuid-do-utilizador>';
> ```

Depois de cada utilizador iniciar sessão, o administrador deve **autorizar o dispositivo** no painel **Administração** (verificando a impressão digital fora de banda) para que esse dispositivo receba a chave de cifragem.

---

## 8. Configurar a sincronização em tempo real

O Realtime é ativado pela migração `0003_realtime.sql` (adiciona a tabela `visits` à publicação `supabase_realtime` e define `REPLICA IDENTITY FULL` para os eventos DELETE).

Confirme em **Database → Replication → Publications → supabase_realtime** que a tabela `visits` está na lista. A app liga-se e sincroniza automaticamente.

---

## 9. Configurar as variáveis de ambiente

Crie um ficheiro `.env.local` na raiz do projeto (nunca o publique no repositório):

```bash
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
```

Obtenha estes valores em **Project Settings → API Keys**:
- **Project URL** → `VITE_SUPABASE_URL`
- **Publishable key** (`sb_publishable_...`) → `VITE_SUPABASE_ANON_KEY` (chave pública, destinada ao browser). A antiga **anon key** (JWT `eyJ...`) também funciona como alternativa; o nome da variável mantém-se por compatibilidade.

> **Nunca** coloque a **secret key** (`sb_secret_...`) nem a `service_role` no frontend, no `.env` público ou no repositório. As Edge Functions recebem automaticamente as variáveis de ambiente do projeto (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) no servidor — não é preciso configurá-las à mão.

Neste projeto, o `.env.local` (não versionado) já contém o URL e a publishable key reais. O build de produção lê estas variáveis em tempo de compilação (`import.meta.env`).

---

## 10. Publicar no GitHub Pages

> ✅ **Publicado.** A aplicação está em **<https://chambelze-star.github.io/gest-o-de-visitas/>**, servida pelo GitHub Pages a partir do repositório público **`chambelze-star/gest-o-de-visitas`** (branch `main`) através do workflow **`.github/workflows/deploy.yml`** (“Deploy to GitHub Pages”), que terminou com sucesso (build + deploy). O repositório foi tornado público porque o GitHub Pages no plano Free só está disponível em repositórios públicos (o código-fonte fica visível; os dados dos clientes continuam apenas no Supabase, cifrados, e nenhum segredo é versionado).

**O que já está configurado:**

| Item | Valor |
| --- | --- |
| URL publicado | `https://chambelze-star.github.io/gest-o-de-visitas/` |
| Repositório | `https://github.com/chambelze-star/gest-o-de-visitas` (público, branch `main`) |
| Actions secrets | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (apenas chaves públicas) |
| Pages | `Settings → Pages → Source: GitHub Actions`; HTTPS forçado |
| Supabase Auth → Site URL | `https://chambelze-star.github.io/gest-o-de-visitas/` |
| Supabase Auth → Redirect URLs | `https://chambelze-star.github.io/gest-o-de-visitas/**`, `http://localhost:5173/**`, `http://127.0.0.1:5173/**` |
| Edge Function secret `SITE_URL` | `https://chambelze-star.github.io/gest-o-de-visitas/` |
| Build publicado | `index.html` com `<meta http-equiv="Content-Security-Policy">`, `manifest.webmanifest`, `sw.js` e ícones servidos com HTTP 200 |
| Testes E2E contra produção | **10/10** com `E2E_BASE_URL=https://chambelze-star.github.io/gest-o-de-visitas/` |

**Como repetir a publicação noutro repositório/conta (ou republicar após alterações):**

1. Crie um repositório no GitHub (público para Pages no plano Free) e faça `git push` do código para `main` — **nunca** commite `.env.local`, `.secrets/`, `dist/`, `node_modules/`, `test-results/` nem `playwright-report/` (já estão no `.gitignore`).
2. Em **Settings → Secrets and variables → Actions → New repository secret**, adicione:
   - `VITE_SUPABASE_URL` = `https://eoubpagksgakeobfgxpl.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `sb_publishable_cUUP5cBHusr6F49GQ7DB0g_Cl6LJ68o`
3. Ative o Pages em **Settings → Pages → Source: GitHub Actions** (ou via API: `POST /repos/<owner>/<repo>/pages` com `{"build_type":"workflow"}`).
4. Faça `git push` para `main` (ou **Actions → Deploy to GitHub Pages → Run workflow**). O workflow `.github/workflows/deploy.yml` corre `npm ci` e `npm run build` (com as variáveis dos secrets) e publica `dist/` automaticamente. Cada novo `push` para `main` volta a publicar.
5. Se usar outro URL, atualize:
   - Supabase → Authentication → URL Configuration: **Site URL** = `https://<utilizador>.github.io/<repo>/` e adicione `https://<utilizador>.github.io/<repo>/**` a **Redirect URLs**;
   - Supabase → Edge Functions → Secrets: `SITE_URL` = `https://<utilizador>.github.io/<repo>/` (para os links de convite apontarem para a app publicada);
   - Opcional: voltar a correr os testes E2E contra produção com `E2E_BASE_URL=https://<utilizador>.github.io/<repo>/`.

> O `base: './'` no `vite.config.ts` e os caminhos relativos no manifest/SW garantem o funcionamento em `https://<utilizador>.github.io/<repo>/` (sem 404 em subcaminhos). Os testes E2E usam `page.goto('./')` e nomes de cliente únicos por execução (`runId`) para poderem correr contra o URL público e contra uma BD com registos anteriores.

> O GitHub guarda **apenas o código-fonte e recursos estáticos**. Os dados dos clientes ficam no Supabase, cifrados. Um novo deploy só é necessário quando o **código** muda — nunca quando adiciona/edita visitas.

As Edge Functions já estão publicadas no projeto. Para as republicar após alterações (CLI 3.x, sem Docker graças a `--use-api`):

```bash
# obter um Personal Access Token em https://supabase.com/dashboard/account/tokens (revogar depois)
export SUPABASE_ACCESS_TOKEN=...
supabase functions deploy admin-invite admin-revoke admin-list-users \
  --remote=<project-ref> --use-api --no-verify-jwt --yes

# Envio da grelha por email (depois de definir EMAIL_FROM + BREVO_API_KEY ou RESEND_API_KEY nos Secrets):
supabase functions deploy send-visits-email \
  --remote=<project-ref> --use-api --no-verify-jwt --yes
```

> As três funções de administração já estão publicadas no projeto; a `send-visits-email` ainda **não** foi publicada. O `--no-verify-jwt` é seguro porque cada função valida o utilizador com `auth.getUser()`; a `send-visits-email` usa sempre `user.email` como destinatário.

O `--no-verify-jwt` é intencional: cada função valida o utilizador com `auth.getUser()` e exige perfil `admin` ativo; sem `Authorization` válido respondem `401`. Não é necessário fazer `supabase login` nem `supabase link` quando se passa `--remote=<ref>`. (Se usar o editor do dashboard, desligue **Verify JWT with legacy secret** nas definições de cada função.)

---

## 11. Instalar a aplicação num smartphone

1. Abra o URL do GitHub Pages no navegador do telemóvel.
2. **Android/Chrome**: menu ⋮ → **Instalar aplicação** (ou a faixa de instalação).
3. **iOS/Safari**: **Partilhar → Adicionar ao ecrã principal**.
4. A app abre em ecrã completo, com o ícone próprio, e funciona offline para a interface (os dados só sincronizam com ligação).

---

## 12. Como funciona a cifragem

A aplicação usa apenas a **Web Crypto API** (não reimplementa algoritmos):

1. **Chave partilhada de grupo** — AES-256-GCM, gerada pelo administrador. Cifra todos os registos.
2. **Par RSA-OAEP-256 (2048 bits) por dispositivo** — a chave privada fica em IndexedDB como `CryptoKey` não exportável (nunca sai do dispositivo); a chave pública é publicada em `public_keys`; a chave partilhada é envolvida (`wrapKey`) com a chave pública de cada dispositivo autorizado e guardada em `key_shares`.
3. **Cada registo** é cifrado com AES-256-GCM, com **IV de 96 bits aleatório e único**, e um **AAD** que liga o texto cifrado ao `id` + `version` + `key_version` (protege a integridade do conteúdo **e** dos metadados associados).
4. **Autenticidade das chaves públicas** — cada chave tem uma **impressão digital SHA-256**, verificada **fora de banda** antes de o administrador autorizar um dispositivo.
5. **Recuperação** — a chave partilhada é também envolvida com uma chave derivada (**PBKDF2-SHA256, 600 000 iterações → AES-KW**) a partir de um **código de recuperação** gerado no primeiro arranque e mostrado uma única vez.
6. **Rotação** — ao revogar um utilizador (ou periodicamente), é gerada uma nova chave, todos os registos são recifrados e a nova chave é distribuída apenas aos autorizados.

O texto simples dos dados **nunca** é enviado nem guardado no Supabase. Pesquisa/filtros/ordenação são feitos **localmente**, após decifragem.

---

## 13. Como recuperar as chaves criptográficas

- **Código de recuperação** (gerado no primeiro arranque ou em **Administração → Renovar chave**, mostrado **uma única vez**): na aplicação, use **Tenho um código de recuperação** e introduza `XXXXX-XXXXX-XXXXX-XXXXX-XXXXX` (formato sem ambiguidades; o código gerado neste projeto tem 29 caracteres).
- A recuperação da **palavra-passe** do Supabase **não** permite decifrar os dados — apenas restabelece o acesso à conta. Um *reset* de palavra-passe **não contorna** o E2EE: sem uma chave privada de dispositivo autorizado ou o código de recuperação, a chave partilhada continua ilegível e os registos continuam cifrados.
- Quando um novo dispositivo introduz o código de recuperação, a chave partilhada é re-envolvida com a chave pública desse dispositivo e gravada em `key_shares` (o código não é guardado).
- O código de recuperação da versão de chave 1 está atualmente em `.secrets/recovery-code.txt` (fora do controlo de versões). **Copie-o para um gestor de palavras-passe/cofre e, após o primeiro acesso, gere um novo código via “Renovar chave”.**
- ⚠️ **Risco de perda definitiva**: se perder o código de recuperação **e** todos os dispositivos autorizados, os dados tornam-se **definitivamente ilegíveis** — nem o administrador do Supabase os consegue recuperar. Guarde o código impresso em local seguro (cofre) ou num gestor de palavras-passe, separado de cópias da base de dados.

---

## 14. Como adicionar ou remover utilizadores

- **Adicionar**: painel **Administração → Convidar utilizador** (ou dashboard Supabase). Depois autorize o dispositivo do novo utilizador.
- **Remover (revogar)**: painel **Administração → Revogar**. O backend:
  1. marca o perfil como inativo (bloqueia base de dados e Realtime via RLS);
  2. apaga as chaves partilhadas/públicas desse utilizador;
  3. termina as sessões;
  4. o administrador **renova a chave** e recifra os registos, distribuindo a nova chave só aos restantes.

> ⚠️ Não é possível retirar dados que um utilizador **já tenha descarregado/decifrado** anteriormente no seu próprio dispositivo.

---

## 15. Cópias de segurança cifradas

1. **Dados**: no SQL Editor, exporte as tabelas cifradas (`visits`, `key_shares`, `recovery_keys`, `public_keys`, `profiles`, `key_state`) — por exemplo via `supabase db dump` ou **Dashboard → Database → Backups**.
2. **A chave necessária para ler os dados** é o **código de recuperação** (guardado offline). Sem ele, uma cópia da base de dados não é legível.
3. Guarde o código de recuperação e a cópia da base de dados **separadamente**.

---

## 16. Como recuperar os dados

1. Restaure a base de dados no Supabase (ou num novo projeto).
2. Inicie sessão e use o **código de recuperação** para decifrar a chave partilhada.
3. A app passa a ler os registos normalmente.

---

## 17. Limitações dos planos gratuitos

Valores indicativos do **Supabase Free** / **GitHub Pages gratuito** (podem mudar — confirme em <https://supabase.com/pricing> e <https://docs.github.com/pages>):

| Recurso | Limite gratuito (aprox.) |
| --- | --- |
| Base de dados | 500 MB |
| Transferência | ~5 GB/mês (egress) |
| Autenticação | 50 000 utilizadores mensais ativos (MAU) |
| Mensagens Realtime | ~2 milhões/mês |
| WebSockets Realtime em simultâneo | ~200 conexões |
| Edge Functions | 500 000 invocações/mês |
| Backups | 7 dias |
| **Suspensão por inatividade** | Projetos inativos podem ser **pausados** (ativo < 2 semanas); reative no dashboard |
| GitHub Pages | 1 GB de repositório; 100 GB/mês de banda |

Para 3 utilizadores, estes limites são amplamente suficientes. **Não ative serviços pagos** sem autorização explícita.

---

## 18. Riscos de segurança residuais

- **Comprometimento do frontend / dependências**: se o código servido for alterado, a cifragem pode ser contornada. Mitigue com revisão de dependências e `npm audit`.
- **Comprometimento do navegador/dispositivo**: um dispositivo com malware pode ler os dados decifrados em memória. As chaves privadas vivem em IndexedDB como `CryptoKey` (não em texto simples).
- **Phishing/CSRF na autenticação**: mitigado pelo fluxo PKCE e confirmação de email.
- **Adjacente ao E2EE**: o servidor nunca vê texto simples, mas vê metadados (quando/quem editou).
- **Exportação Excel**: o botão “Exportar Excel” gera o ficheiro **no próprio dispositivo**, mas o `.xlsx` descarregado contém os dados em **texto simples**, fora do E2EE. Guarde-o apenas em locais seguros, não o envie por email/chat e elimine-o quando deixar de ser necessário.
- **Envio por email**: o botão “Enviar por email” entrega o `.xlsx` em texto simples na caixa de correio da própria conta (o email não é cifrado ponta-a-ponta; passa pelo fornecedor Brevo/Resend e fica retido no servidor de correio). O destinatário é sempre o email da conta autenticada, o envio é confirmado previamente na interface e limitado a 1 por minuto; ainda assim, é uma saída deliberada do perímetro E2EE — use apenas quando necessário e apague o email depois.
- **RGPD**: a cifragem **não é garantia absoluta** de conformidade com o RGPD. Aplique adicionalmente minimização de dados, eliminação atempada e controlo de acesso.

---

## Chaves públicas vs. privadas do Supabase

| Chave | Onde usar | Pode publicar? |
| --- | --- | --- |
| `sb_publishable_...` (publishable) ou `anon` (JWT legacy) | Browser (REST, Auth, Realtime) em `VITE_SUPABASE_ANON_KEY` | ✅ Sim (é pública por design; a segurança depende de RLS + privilégios mínimos) |
| `sb_secret_...` (secret key) | Só servidor (não usada pelo frontend) | ❌ **Nunca** |
| `service_role` (JWT legacy) | Só nas Edge Functions, via variável de ambiente injetada pelo Supabase | ❌ **Nunca** |

---

## Testes

```bash
npm run check       # type-check (tsc -b) + Vitest + build de produção
npm run test        # Vitest: cifragem, validação, pesquisa/ordenação, formulário
npm run test:e2e    # Playwright contra a build em preview (ou E2E_BASE_URL)
```

### Resultados reais (1 de janeiro de 2027, contra o Supabase real `eoubpagksgakeobfgxpl`)

| Suite | Resultado |
| --- | --- |
| `tsc -b` (type-check) | ✅ 0 erros |
| Vitest (`tests/crypto.test.ts`, `validation.test.ts`, `search.test.ts`, `visit-form.test.tsx`, `password-screens.test.tsx`, `user-menu.test.tsx`, `visits-table.test.tsx`, `pagination.test.tsx`, `xlsx.test.ts`, `email-export.test.ts`) | ✅ **67/67** em 10 ficheiros |
| Vite build | ✅ `dist/` gerado (aviso informativo de chunk principal > 500 kB) |
| Playwright E2E — projeto `chromium` (desktop), local (`vite preview`) | ✅ **4/4** (execução anterior, com os 4 primeiros testes) |
| Playwright E2E — projeto `mobile-chrome` (Pixel 7), local (`vite preview`) | ✅ **4/4** (execução anterior, com os 4 primeiros testes) |
| Playwright E2E — produção GitHub Pages (`E2E_BASE_URL=https://chambelze-star.github.io/gest-o-de-visitas/`) | ✅ **10/10** (5 testes × `chromium` + `mobile-chrome`, 1,0 min; CSP de produção ativa; inclui a exportação Excel) |
| Verificações REST/smoke via Node (`fetch`) | ✅ ver abaixo |
| Publicação GitHub Pages (workflow run `53181565257`) | ✅ `build` + `deploy` com sucesso; `/`, `manifest.webmanifest`, `sw.js` e `icons/icon-192.png` → HTTP 200 |

**Testes unitários de cifragem** (Web Crypto real do runtime, sem simulação): cifragem/decifragem de visitas, IV de 96 bits único por operação, deteção de integridade violada (AAD/versão/chave erradas), impossibilidade de decifrar com chave errada, distribuição RSA-OAEP-256 (`wrapKey`/`unwrapKey`), recuperação PBKDF2-SHA256 (600 000 iterações) e fingerprint SHA-256 da chave pública.

**Testes E2E (Playwright, `tests/e2e/visits.spec.ts`)** — executados com o Supabase real, tanto contra a build de produção servida por `vite preview` (local) como contra a aplicação publicada no GitHub Pages (`E2E_BASE_URL=https://chambelze-star.github.io/gest-o-de-visitas/`; 10/10 na produção com os 5 testes, CSP de produção ativa):

1. **Administrador: inicialização, criação, pesquisa e persistência** — login real, primeiro arranque (bootstrap da chave AES-256-GCM + código de recuperação), criação de visita (data pré-preenchida, telefone validado), pesquisa, persistência após `reload` (sessão + chave privada em IndexedDB).
2. **Sincronização em tempo real entre dois dispositivos** — dois contextos de navegador independentes (dois dispositivos, cada um com o seu par RSA e `key_share` obtido via código de recuperação): criar em A → aparece em B sem recarregar; editar em B → A recebe; eliminar em A → desaparece em B (WebSockets Realtime + fetch + subscribe).
3. **Edição simultânea: conflito detetado e resolução por substituição** — ambos abrem a mesma versão; A grava; B tenta gravar com versão antiga → diálogo “Conflito de edição” → “Substituir com a minha edição” → A recebe a versão de B.
4. **Exportação: descarrega ficheiro Excel (.xlsx) com os registos apresentados** — clica em “Exportar Excel” e interceta o download real do Playwright: nome `visitas-AAAA-MM-DD.xlsx`, assinatura ZIP (`PK`), partes `[Content_Types].xml`/`xl/workbook.xml`/`xl/worksheets/sheet1.xml` e os valores do registo criado (nome, resultado e observações com várias linhas) presentes no ficheiro.
5. **Administração: painel lista utilizador admin e dispositivos** — Edge Function `admin-list-users` autenticada devolve o email; estado da chave e dispositivos pendentes visíveis.

Variáveis usadas (não versionadas): `E2E_EMAIL`, `E2E_PASSWORD`, `E2E_RECOVERY_FILE=.secrets/recovery-code.txt` (ou `E2E_RECOVERY_CODE`), `E2E_BASE_URL` opcional. Na primeira execução contra um projeto novo, o teste inicializa a cifragem e escreve o código de recuperação no ficheiro indicado; execuções seguintes lêem-no para autorizar os dispositivos de teste. Os testes são seriais (`workers: 1`) porque partilham o mesmo projeto real; quando `E2E_BASE_URL` não está definido, o `playwright.config.ts` arranca `npm run preview` automaticamente. Cada execução usa nomes de cliente únicos (sufixo `runId`) e, no fim, os registos/dispositivos de teste são limpos da BD (voltando a `visits=0`, `public_keys=0`, `key_shares=0`, `recovery_keys=1`, `key_state=1`).

**Smoke tests REST (Node `fetch` contra o projeto real):**

| Verificação | Resultado |
| --- | --- |
| `GET /rest/v1/visits` sem sessão (apenas `apikey` publishable) | `401` — `permission denied for table visits` (sem privilégio para `anon`) |
| `POST /auth/v1/signup` com email não autorizado | `422` — `signup_disabled` (registo público desativado no backend) |
| Login email/palavra-passe | `200`, token emitido, perfil `admin`/`is_active=true` |
| `key_state` | `current_key_version = 1` após bootstrap |
| `POST /functions/v1/admin-list-users` com token de admin | `200` com lista de utilizadores |
| `POST /functions/v1/admin-list-users` sem `Authorization` | `401` — “Não autenticado.” |
| Estado final da BD após limpeza dos testes | `visits=0`, `public_keys=0`, `key_shares=0`, `recovery_keys=1` (versão 1), `key_state=1` |

> A limpeza dos registos/dispositivos de teste foi feita por script REST autenticado (equivalente a `delete from visits; delete from key_shares; delete from public_keys;` no SQL Editor). O código de recuperação da versão 1 permanece válido para o primeiro dispositivo real o autorizar.

### Cenários que exigem serviços externos e ainda **não** foram verificados

- **Revogação + rotação de chave** com um segundo utilizador real (`admin-revoke`, recifragem de todos os registos, distribuição da nova chave, novo código de recuperação).
- **Convite por email** (`admin-invite` + entrega do email do Supabase Auth, que no plano Free tem limites de envio) e login do convidado.
- **Limite de 3 utilizadores** ponta-a-ponta (o trigger e a Edge Function estão aplicados e revistos, mas não foi criado um 3.º/4.º utilizador real).
- **Instalação PWA** em dispositivos reais (Android/iOS/desktop) — manifest, ícones e service worker existem e são servidos, mas a instalação não foi testada num dispositivo físico.
- **Offline/reconexão** (perda de rede, aviso offline, refetch automático ao reconectar) — a lógica existe (`useOnline`, `createVisitsChannel`, refetch em `SUBSCRIBED`), mas não há teste E2E que corte a rede.
- **Envio da grelha por email (botão “Enviar por email”)** — interface, validação e Edge Function `send-visits-email` implementadas e cobertas por testes unitários (`tests/email-export.test.ts`, botão em `tests/visits-table.test.tsx`), mas a função **ainda não foi publicada** e não há fornecedor de email configurado; o envio real (Brevo/Resend) não foi verificado ponta-a-ponta.
- **Entrega real de emails de convite/recuperação** — depende de configurar um SMTP próprio (ver secção 6, ponto 4); com o SMTP incorporado do Supabase os emails só chegam a endereços da equipa e estão limitados a 2/hora. O ecrã “Definir nova palavra-passe” após a ligação de recuperação, o menu do utilizador e o diálogo “Alterar palavra-passe” estão implementados e cobertos por testes unitários (`tests/password-screens.test.tsx`, `tests/user-menu.test.tsx`), mas o fluxo completo com um email real ainda não foi verificado ponta-a-ponta.

> A publicação no GitHub Pages, a CSP em produção, o `base: './'` em subcaminho e os testes E2E contra o URL público **já foram verificados** (ver secção 10 e “Resultados reais”).

---

## Segredos e ficheiros locais

| Ficheiro/pasta | Conteúdo | Versionado? |
| --- | --- | --- |
| `.env.local` | URL do projeto + publishable key | ❌ (`.gitignore`) |
| `.secrets/supabase-project.txt` | dados do projeto, publishable key, password da BD, email do admin | ❌ (`.gitignore`) |
| `.secrets/recovery-code.txt` | **código de recuperação (versão de chave 1)** — segredo crítico | ❌ (`.gitignore`) |
| Token pessoal Supabase (deploy por CLI) | Já **revogado** e removido; se voltar a precisar, crie um token temporário (7 dias) e revogue-o no fim | — |
| `dist/`, `node_modules/`, `test-results/`, `playwright-report/` | artefactos | ❌ (`.gitignore`) |

- A **secret key** (`sb_secret_...`) e as chaves legacy `service_role` **não** foram guardadas em lado nenhum nem são necessárias no frontend; as Edge Functions usam as variáveis injetadas pelo próprio Supabase.
- O `.github/workflows/deploy.yml` só referencia os secrets `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (publishable key), que devem ser configurados no GitHub.
- **Nunca** imprima nem envie o código de recuperação, a password da BD, o token ou a palavra-passe do utilizador em chats, issues, capturas de ecrã ou commits. Se algum for exposto, rode-o imediatamente (Renovar chave / revogar token / alterar password).

---

## Custos

**0 €/mês**, usando os planos gratuitos do GitHub Pages, Supabase Free e bibliotecas open-source (React, Vite, Tailwind, Supabase JS). Apenas código e recursos estáticos ficam no GitHub; os dados ficam no Supabase, cifrados.
