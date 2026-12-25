# Gemini / Antigravity Project Instructions — Web Book Manager

## 1. Overview & Tech Stack
This project is a **Web Book Manager** application.
- **Runtime:** Node.js
- **Language:** TypeScript (strict mode enabled)
- **Goal:** Refactor, maintain, and evolve the codebase following clean architecture, strong typing, consistent error handling, and English naming conventions.

## 2. Language & Naming Conventions (Strict)
All code identifiers, file names, folders, routes, and database/schema fields **must be in English**.
- **Translate existing Portuguese names to English** whenever touching or refactoring files (e.g., `livro` → `book`, `autor` → `author`, `titulo` → `title`, `paginas` → `pages`, `lido` → `read`, `em_leitura` → `reading`, `buscarLivros` → `getBooks`).
- **Files & Folders:** `kebab-case` (e.g., `book.service.ts`, `book-controller.ts`, `app-error.ts`).
- **Variables, functions, methods:** `camelCase` (e.g., `findBookById`, `totalPages`).
- **Classes, Interfaces, Types, Enums:** `PascalCase` (e.g., `Book`, `CreateBookDTO`, `AppError`).
- **Constants & Environment Variables:** `UPPER_SNAKE_CASE` (e.g., `DEFAULT_PAGE_SIZE`, `PORT`).
- **API Endpoints:** Plural nouns in lowercase `kebab-case` (e.g., `GET /books`, `POST /books`, `GET /books/:id`, `PATCH /books/:id`, `DELETE /books/:id`).
- **Comments & Logs:** Write technical comments, commit messages, and internal logs in English.

## 3. Node.js & TypeScript Best Practices
- **Strict TypeScript:** Avoid `any`. Use explicit types, interfaces, `unknown` (with type guards), and generics where appropriate.
- **Separation of Concerns:** Keep responsibilities cleanly separated:
  - **Routes:** Define endpoints and connect middlewares/controllers.
  - **Controllers:** Parse HTTP requests, invoke services, and return standardized HTTP responses.
  - **Services:** Contain business logic and orchestration. Throw domain/application errors here instead of returning raw HTTP responses.
  - **Repositories / Data Access:** Handle database queries and persistence only.
- **Validation:** Validate all incoming request bodies, params, and query strings at the boundary (controller/middleware) before reaching services (e.g., using Zod or equivalent already present in the repo).
- **Async/Await:** Always use `async/await` with proper error propagation to the global error handler. Never leave unhandled promises.
- **Environment Config:** Read and validate environment variables in a single centralized config module. Never hardcode secrets or ports.
- **Immutability & Pure Functions:** Prefer `const` over `let`, and keep helper functions small, predictable, and focused on a single responsibility.

## 4. Standardized Error Handling
All errors across the application must follow a single predictable structure.

### Custom Error Class (`AppError`)
Create/use a centralized `AppError` class (extending `Error`):
- `statusCode: number` (HTTP status code)
- `code: string` (machine-readable uppercase identifier, e.g., `BOOK_NOT_FOUND`, `VALIDATION_ERROR`, `INTERNAL_SERVER_ERROR`)
- `message: string` (clear, human-readable message in English)
- `details?: unknown` (optional field for validation issues or context)

### Global Error Handler Middleware
Use a single global error-handling middleware at the end of the middleware chain that catches all thrown/forwarded errors and returns this exact JSON format:

```json
{
  "error": {
    "code": "BOOK_NOT_FOUND",
    "message": "Book with the specified ID was not found.",
    "details": null
  }
}