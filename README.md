# 📚 Web Book Manager

Aplicação web full-stack para organização pessoal de leituras, curadoria inteligente de gêneros e compartilhamento de estantes com amigos.

🔗 **Deploy em produção:** [https://spa-livros.onrender.com](https://spa-livros.onrender.com)

---

## ✨ Funcionalidades

### 📖 Biblioteca & Jornada de Leitura
- Organização dos livros por **ano de leitura** (com seções colapsáveis, criação, renomeação e exclusão de anos).
- Painel compacto de **KPIs** (total de livros, lidos no ano atual, lendo agora e nota média).
- **Busca instantânea** por título ou autor e filtros por status (`All`, `Reading`, `Read`, `Want to Read`, `Abandoned`).
- Cadastro e edição em modal de 2 colunas com **pré-visualização ao vivo da capa** e avaliação de 0 a 10 com estrelas.
- Fallback automático para capas ausentes ou com URL inválida e carregamento otimizado (`loading="lazy"`).
- Lista dedicada de **Favoritos**.

### 🏷️ Gestão Inteligente de Gêneros
- **Tag Picker com autocomplete** no cadastro/edição de livros (prioriza gêneros já usados, reconhece sinônimos EN/PT e traz uma lista base curada).
- **Normalização e deduplicação automática** no backend (*case-insensitive* e *accent-insensitive*) ao salvar livros.
- Detector de categorias parecidas na aba **Genres** (grafia/acentuação duplicada, sinônimos e possíveis erros de digitação via distância de Levenshtein).
- Modal **Manage Genres** com:
  - **Suggested Merges:** unificação de duplicatas em 1 clique.
  - **All Genres:** seleção múltipla para renomear, mesclar manualmente ou remover uma categoria de todos os livros em lote.

### 👥 Amigos & Círculo de Leitura
- Hub organizado em 3 abas (**Friends**, **Requests** e **Find**), com avatares coloridos, filtro local de amigos e navegação *drill-down* no mobile / *master-detail* no desktop.
- Busca de usuários por nome, envio de convites, **aceite e recusa** de solicitações recebidas (com badge de notificação na navegação).
- **Estante do amigo interativa** com KPIs, contador de **livros em comum** (`In Common`), busca, filtro por gênero/status/favoritos e ordenação (*Group by Year*, *Top Rated*, *Recently Added*).
- Botão **`Save to Want to Read`** nos detalhes de livros de amigos para salvar recomendações rapidamente na sua biblioteca.

### 🎨 Interface Responsiva & Autenticação
- Design editorial minimalista com **Dark Mode ("Midnight Library")** e **Light Mode ("Warm Paper")**, salvo no `localStorage`.
- Responsividade completa de smartphones compactos (`320px`) até monitores ultrawide/4K usando **Tailwind CSS v4 Container Queries (`@container`)**.
- No mobile: **Bottom Tab Bar** fixa, top bar compacta e modais no estilo **Bottom Sheet**.
- Autenticação completa com **JWT (`Authorization: Bearer`)**, hash de senhas com `bcryptjs` e fluxo de **recuperação/redefinição de senha por e-mail**.

---

## 🛠️ Stack Tecnológica

- **Backend:** Node.js, Express 5, TypeScript (`strict`), MongoDB + Mongoose, Zod, JWT, bcryptjs, Nodemailer.
- **Frontend:** Vanilla JavaScript (ES Modules), HTML5, Tailwind CSS v4 (CLI), ícones Lucide em SVG inline.
- **Testes:** Vitest e Supertest.
- **Hospedagem:** Render.

---

## 📁 Estrutura do Projeto

```text
web-gerenciador-de-livros/
├── client/
│   ├── index.html
│   ├── assets/img/books.png
│   ├── css/
│   │   ├── input.css               # Configuração Tailwind v4 + tokens Dark/Light
│   │   └── app.css                 # CSS compilado e minificado
│   └── js/
│       ├── main.js                 # Bootstrap, navegação e sincronização global
│       ├── api.js                  # Cliente HTTP com auth Bearer e parsing de erros
│       ├── state.js                # Estado centralizado da aplicação
│       ├── components/
│       │   ├── book-card.js        # Card reutilizável (próprio e de amigos)
│       │   └── genre-picker.js     # Tag Picker com autocomplete e sinônimos
│       ├── ui/                     # Modais, toasts e skeletons de carregamento
│       ├── utils/                  # DOM, ícones inline e lógica de gêneros
│       └── views/                  # Auth, Library, Favorites, Genres e Friends
├── server/
│   ├── src/
│   │   ├── server.ts               # Inicialização e graceful shutdown
│   │   ├── app.ts                  # Configuração do Express e fallback SPA
│   │   ├── config/                 # env (Zod), database e mail provider
│   │   ├── errors/                 # AppError e códigos padronizados
│   │   ├── middlewares/            # Auth JWT, validação Zod e error handler global
│   │   ├── models/                 # Schemas Mongoose (Book, User, FriendRequest)
│   │   ├── schemas/                # Schemas de validação Zod
│   │   ├── repositories/           # Camada de acesso a dados
│   │   ├── services/               # Regras de negócio
│   │   ├── controllers/            # Camada HTTP fina
│   │   ├── routes/                 # Rotas REST (/api/auth, /api/books, /api/friends)
│   │   ├── utils/                  # Normalização e deduplicação de gêneros
│   │   └── scripts/                # Script idempotente de migração de campos
│   └── tests/                      # Testes unitários e de integração
├── .env.example
├── tsconfig.json
├── vitest.config.ts
└── package.json
```

---

## 🔌 Principais Endpoints da API

| Domínio | Método e Rota | Descrição |
| :--- | :--- | :--- |
| **Auth** | `POST /api/auth/register` | Cria uma nova conta |
| **Auth** | `POST /api/auth/login` | Autentica e retorna `{ token }` |
| **Auth** | `POST /api/auth/forgot-password` | Envia código de 6 dígitos por e-mail |
| **Auth** | `POST /api/auth/reset-password` | Redefine a senha com código válido |
| **Books** | `GET /api/books` | Lista os livros do usuário autenticado |
| **Books** | `POST /api/books` | Cadastra um novo livro |
| **Books** | `GET /api/books/:id` | Busca um livro por ID |
| **Books** | `PATCH /api/books/:id` | Atualiza campos de um livro |
| **Books** | `DELETE /api/books/:id` | Remove um livro |
| **Books** | `PATCH /api/books/reorder` | Atualiza ordenação dos livros |
| **Books** | `PATCH /api/books/years/:year` | Move livros de um ano para outro |
| **Books** | `DELETE /api/books/years/:year` | Exclui todos os livros de um ano |
| **Books** | `PATCH /api/books/genres/merge` | Mescla ou renomeia gêneros em lote |
| **Books** | `DELETE /api/books/genres/:genre` | Remove um gênero de todos os livros |
| **Friends** | `GET /api/friends/search?q=` | Busca usuários por nome |
| **Friends** | `GET /api/friends` | Lista amigos do usuário |
| **Friends** | `GET /api/friends/requests` | Lista solicitações pendentes recebidas |
| **Friends** | `POST /api/friends/requests` | Envia uma solicitação de amizade |
| **Friends** | `PATCH /api/friends/requests/:requestId/accept` | Aceita uma solicitação |
| **Friends** | `PATCH /api/friends/requests/:requestId/reject` | Recusa uma solicitação |
| **Friends** | `GET /api/friends/:friendId/books` | Lista a estante de um amigo |
| **Friends** | `DELETE /api/friends/:friendId` | Remove uma amizade |

Todas as respostas de erro seguem o formato padronizado:

```json
{
  "error": {
    "code": "BOOK_NOT_FOUND",
    "message": "Book with the specified ID was not found.",
    "details": null
  }
}
```

---

## ⚙️ Configuração e Execução Local

### Pré-requisitos
- Node.js 20+
- Instância MongoDB (local ou Atlas)

### 1. Instalar dependências
```bash
npm install
```

### 2. Configurar variáveis de ambiente
Copie `.env.example` para `.env` e preencha os valores:

```env
PORT=3000
NODE_ENV=development
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>/<database>
TOKEN_SECRET=replace-with-a-strong-random-secret
JWT_EXPIRES_IN=7d
CORS_ORIGIN=*

# Configuração de e-mail (Gmail ou SMTP)
GMAIL_USER=
GMAIL_PASS=
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
MAIL_FROM="Web Book Manager" <noreply@bookmanager.com>
```

### 3. Executar em desenvolvimento
```bash
npm run dev
```

*(Se editar classes Tailwind em `client/`, rode em paralelo: `npm run watch:css`.)*

### 4. Scripts úteis

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Inicia o servidor em modo watch com `tsx` |
| `npm run build` | Compila Tailwind CSS (`--minify`) e TypeScript (`dist/`) |
| `npm run build:css` | Gera `client/css/app.css` minificado |
| `npm run watch:css` | Observa mudanças de estilo no frontend |
| `npm start` | Executa o build compilado (`node dist/server.js`) |
| `npm run typecheck` | Valida a tipagem TypeScript sem emitir arquivos |
| `npm test` | Executa a suíte de testes com Vitest |
| `npm run migrate:books -- --dry-run` | Simula a migração de campos legados no MongoDB |
| `npm run migrate:books` | Executa a migração de campos legados no MongoDB |

---

## 🚀 Deploy no Render

No painel do serviço no Render:
- **Build Command:** `npm install --include=dev && npm run build`
- **Start Command:** `npm start`
- **Environment:** configure pelo menos `MONGO_URI` e `TOKEN_SECRET` (além das credenciais de e-mail se for usar recuperação de senha).
