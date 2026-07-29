# Agenda de Aluguel - Hotel 123

Sistema de consulta de disponibilidade e gerenciamento de reservas para locação de espaços.

## Funcionalidades

- **Consulta pública de disponibilidade** - Verifique se uma data está disponível para locação
- **Painel administrativo** - Gerencie reservas, bloqueie/libere horários
- **Autenticação de administradores** - Login seguro via Supabase Auth
- **Notificações em tempo real** - Atualizações instantâneas via Supabase Realtime
- **Integração com WhatsApp** - Contato direto para reservas

## Tecnologias

- **Frontend:** React 18 + TypeScript + Vite
- **UI:** Tailwind CSS + shadcn/ui (Radix UI)
- **Backend/Database:** Supabase (PostgreSQL + Auth + Realtime)
- **Ícones:** Lucide React
- **Formulários:** React Hook Form + Zod
- **Data:** date-fns
- **Build:** Vite + SWC

## Pré-requisitos

- Node.js 18+
- npm ou bun
- Conta no [Supabase](https://supabase.com) (gratuita)

## Configuração do Ambiente

### 1. Clone o repositório

```bash
git clone https://github.com/igoroliveiradevv/agendadealuguel.git
cd agendadealuguel
```

### 2. Configure as variáveis de ambiente

Copie o arquivo de exemplo e preencha com suas credenciais:

```bash
cp .env.example .env
```

### 3. Configure o Supabase

Crie um projeto no [Supabase](https://supabase.com) e obtenha as credenciais em **Settings > API**:

| Variável | Descrição |
|---|---|
| `VITE_SUPABASE_URL` | URL do seu projeto (ex: `https://xxx.supabase.co`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Anon/Public key do projeto |
| `VITE_SUPABASE_PROJECT_ID` | ID do seu projeto (parte da URL) |

Preencha o arquivo `.env`:

```env
VITE_SUPABASE_URL="https://seu-projeto.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="sua-anon-key"
VITE_SUPABASE_PROJECT_ID="seu-project-id"
```

### 4. Execute as migrations do banco

No SQL Editor do Supabase, execute os arquivos em ordem:

1. `supabase/migrations/20251124221952_620fbebe-4742-4dbf-928f-1d7230b59e63.sql` - Cria tabela `bookings` e enum `shift_type`
2. `supabase/migrations/20251125192712_3329424a-ea9e-44e1-9f34-7ba37673d8fb.sql` - Cria tabelas `user_roles`, `profiles` e políticas RLS
3. `supabase/migrations/20251125201109_de6cd68b-56df-4951-9bb5-d2ef85a0a3fa.sql` - Habilita Realtime para `bookings`

### 5. Crie um administrador

No Supabase **Authentication > Users**, crie um usuário com email e senha.

Depois, no SQL Editor, execute:

```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE email = 'admin@exemplo.com';
```

### 6. Instale as dependências e inicie

```bash
npm install
npm run dev
```

O servidor iniciará em `http://localhost:8080`.

## Customização

### Alterar nome do estabelecimento

O nome "Hotel 123" aparece nas páginas `Index.tsx` e `Disponibilidade.tsx`:

```
src/pages/Index.tsx:16
src/pages/Disponibilidade.tsx:131
```

Altere a string `Hotel 123` para o nome desejado em ambos os arquivos.

### Alterar número do WhatsApp

O número de contato para reservas está em `src/pages/Disponibilidade.tsx:244`:

```ts
const whatsappUrl = `https://wa.me/99999999999?text=...`;
```

Substitua `99999999999` pelo número com código do país (ex: `5511999999999`).

### Alterar link de localização

O link "Ver Localização" aponta para um Google Photos. Edite a URL em `src/pages/Disponibilidade.tsx:141`:

```tsx
window.open('https://photos.app.goo.gl/seu-link', '_blank')
```

## Estrutura do Projeto

```
src/
├── components/       # Componentes reutilizáveis (shadcn/ui)
│   └── ui/          # Componentes de UI (botões, cards, tabelas, etc.)
├── hooks/           # Hooks personalizados
├── integrations/    # Integrações com serviços externos
│   └── supabase/   # Cliente Supabase + tipos TypeScript
├── lib/             # Utilitários
├── pages/           # Páginas da aplicação
│   ├── Index.tsx          # Página inicial
│   ├── Disponibilidade.tsx # Consulta pública de disponibilidade
│   ├── Auth.tsx           # Login administrativo
│   ├── AdminPainel.tsx    # Painel de gerenciamento
│   └── NotFound.tsx       # Página 404
├── App.tsx          # Rotas e providers
├── main.tsx         # Entry point
└── index.css        # Estilos globais e design tokens
```

## Rotas

| Rota | Descrição |
|---|---|
| `/` | Página inicial |
| `/disponibilidade` | Consulta de disponibilidade |
| `/auth` | Login do administrador |
| `/adminpainel` | Painel administrativo (requer autenticação) |

## Scripts

| Comando | Descrição |
|---|---|
| `npm run dev` | Inicia servidor de desenvolvimento |
| `npm run build` | Gera build de produção |
| `npm run preview` | Visualiza build de produção |
| `npm run lint` | Executa linter |

## Estrutura do Banco (Supabase)

### Tabelas

- **bookings** - Reservas e bloqueios de horário
  - `id` (UUID, PK)
  - `booking_date` (DATE)
  - `shift` (ENUM: diurno, vespertino_noturno, integral)
  - `customer_name`, `customer_email`, `customer_phone` (opcionais)
  - `reason` (TEXT, opcional)
  - `status` (TEXT, default: 'confirmed')
  - `blocked` (BOOLEAN, default: false)
  - `created_at`, `updated_at` (TIMESTAMPS)

- **profiles** - Perfis de usuários
  - `id` (UUID, FK -> auth.users)
  - `email` (TEXT)

- **user_roles** - Papéis de usuário
  - `id` (UUID, PK)
  - `user_id` (UUID, FK -> auth.users)
  - `role` (ENUM: admin, user)

### Enums

- `shift_type`: `diurno`, `vespertino_noturno`, `integral`
- `app_role`: `admin`, `user`
