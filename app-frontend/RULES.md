# Engineering & Architecture Rules (`RULES.md`)

All new features, refactors, and bug fixes must follow these rules to keep the codebase modular, predictable, reusable, and easy to maintain.

---

## 1. Core Principles

- **Keep it simple and readable:** Prefer clear, straightforward code over clever one-liners or premature abstractions.
- **Single responsibility:** Each file, component, hook, and function should do one well-defined job.
- **Reuse before creating:** Before writing a new component, helper, constant, or API method, search `src/components/ui/`, `src/utils/`, `src/hooks/`, `src/constants/`, and `src/services/`.
- **Rule of Three for abstraction:** Do not build overly generic frameworks for a single use case. Extract a shared abstraction once a pattern repeats across 3 places (or is clearly cross-feature from the start).
- **Minimal diff:** Only edit files required for the current task. Do not refactor unrelated code in the same change.

---

## 2. Folder Boundaries & Dependency Rules

### Routing (`src/app/`)
- Keep `page.tsx` and `layout.tsx` thin: handle route params, SEO metadata, layout shells, and feature entry composition only.
- Do **not** place heavy business logic, API calls, large helper functions, or inline data maps inside `src/app/`.
- Push `'use client'` as low down the component tree as possible (leaf interactive components), rather than marking entire pages or layouts as client components unnecessarily.

### Direction of Imports (Unidirectional)
Allowed import flow:
```text
app/  ──▶  features/  ──▶  components/ | hooks/ | services/ | lib/ | utils/ | constants/ | config/ | types/
```
- `utils/`, `constants/`, `config/`, and `types/` must **not** import from `components/`, `features/`, or `app/`.
- `components/ui/` must stay domain-agnostic and must **not** import from `features/` or `services/`.
- Feature A must **not** import internal files directly from Feature B. If two features need the same piece, promote it to the shared root folder (`src/components/`, `src/utils/`, `src/services/`, etc.).
- Avoid deep barrel re-exports (`index.ts`) that pull in unused code or cause circular imports. Only export public feature entry points when helpful.

---

## 3. Naming Conventions

| Artifact | Convention | Example |
| :--- | :--- | :--- |
| React components | `PascalCase.tsx` | `OrderStatusBadge.tsx` |
| Hooks | `camelCase.ts` starting with `use` | `useOrderList.ts` |
| Utilities / helpers | `kebab-case.ts`, verb-first exports | `format-date.ts` → `formatRelativeDate()` |
| Services | `<domain>.service.ts` | `order.service.ts` → `orderService.getByToken()` |
| Config files | `<name>.config.ts` | `site.config.ts`, `routes.ts` |
| Constants | `UPPER_SNAKE_CASE` values | `MAX_UPLOAD_SIZE_BYTES` |
| Validation schemas | `<domain>.schema.ts` | `order.schema.ts` → `createOrderSchema` |
| TypeScript types | `<domain>.types.ts`, `PascalCase` | `order.types.ts` → `OrderSummary` |
| Feature folders | `kebab-case` | `features/order-room/` |
| Booleans | `is`, `has`, `can`, `should` prefix | `isLoading`, `canEditOrder`, `hasMore` |

---

## 4. API & Services Layer

- **No direct `fetch()` or Axios calls inside React components or pages.**
- All HTTP transport details (base URL, auth credentials/cookies, timeouts, JSON parsing, error normalization) live solely in `src/lib/api-client.ts`.
- Domain API calls live in `services/*.service.ts` (either `src/features/<name>/services/` for feature-only APIs or `src/services/` for shared APIs).
- Service functions must:
  - Be strongly typed (explicit request params and return type).
  - Return clean data or throw a typed `ApiError` — never trigger toasts, redirects, or UI state directly.
  - Use centralized endpoint path constants instead of scattered hardcoded URL strings.
- UI layers (hooks/components) call services, handle loading/error/empty states, and manage user feedback (toasts, inline errors).

```ts
// Example: src/features/orders/services/order.service.ts
import { apiClient } from '@/lib/api-client';
import type { OrderDetail } from '../types/order.types';

export const orderService = {
  getByToken(token: string, signal?: AbortSignal): Promise<OrderDetail> {
    return apiClient.get<OrderDetail>(`/orders/share/${encodeURIComponent(token)}`, {
      signal,
    });
  },
};
```

---

## 5. Utils / Helpers Rules

- Use `src/utils/` for **pure, deterministic functions** (no network calls, no React state, no DOM mutations unless explicitly named as a browser utility).
- Do **not** create a separate `helpers/` directory alongside `utils/` — keep one consistent home.
- Keep one topic per file (`format-date.ts`, `format-currency.ts`, `string.ts`, `validation.ts`) instead of one giant `utils.ts`.
- If a helper is only used inside one feature, place it inside `src/features/<name>/utils/`. Promote it to `src/utils/` only when reused by a second feature.
- Every utility function should have explicit parameter and return types, and avoid mutating input arrays or objects.

---

## 6. Values, Config & Constants

- **Zero magic numbers or repeated hardcoded strings** in components or services.
  - App identity, domains, support emails, SEO defaults, route paths → `src/config/`.
  - Environment variables → read and validate **once** in `src/config/env.ts` (never scatter raw `process.env.*` across components).
  - Static enums, upload size limits, timeouts, pagination defaults, regexes, status label maps → `src/constants/` (or feature-local `constants.ts`).
  - Design tokens (colors, spacing, radii, typography) → CSS variables / theme tokens in `src/app/globals.css`. Avoid hardcoded hex values inside component files.
- Never place secrets in `NEXT_PUBLIC_*` environment variables.

---

## 7. Components & Reusability

- Keep components focused and reasonably small (target under ~200 lines). Split large files into logical subcomponents and custom hooks.
- Always use explicit TypeScript interfaces for props (`interface OrderCardProps { ... }`). Avoid `any`.
- Separate **logic** from **presentation**: move complex effects, derived state, and API orchestration into custom hooks (`use<Feature>.ts`).
- Always handle all 4 UI states for async views: **loading**, **error** (with retry/fallback), **empty**, and **ready**.
- Build accessible UI by default: semantic elements (`<button>`, `<nav>`, `<main>`, `<section>`), keyboard support (`Esc` on modals), `aria-label` on icon-only buttons, and visible focus rings.
- Avoid `useEffect` for values that can be computed directly during render.
- Avoid spreading unknown props (`{...props}`) onto DOM elements without typing them properly.

---

## 8. Types, Validation & State

- Define request/form validation schemas with Zod (or the project's chosen validator) and derive TypeScript types via `z.infer<typeof schema>` so runtime validation and static types stay in sync.
- Validate untrusted external inputs (form data, query params, external API payloads where critical). Do not silence type errors with blind `as Type` casts or `@ts-ignore` without a clear reason comment.
- Keep state as local as possible. Promote state to Context/store only when genuinely shared across distant parts of the tree.
- Never store sensitive long-lived auth tokens in `localStorage` when `HttpOnly; Secure` cookies are supported.

---

## 9. Clean Code & Error Handling

- Use **early returns / guard clauses** to avoid deep `if/else` nesting.
- Keep functions focused (generally under ~40–50 lines). Extract named steps when logic branches heavily.
- Never swallow errors silently (`catch {}`). Surface meaningful user-facing messages and log technical details via `src/lib/logger.ts` (never leave raw `console.log` statements in committed code).
- Handle cancellation (`AbortSignal`) for search/filter/route-change requests to prevent race conditions.
- No commented-out dead code, unused imports, unused files, or leftover placeholder strings.
- Prefer short comments explaining **why** a non-obvious decision or workaround exists, not **what** the code literally says.

---

## 10. Feature Implementation Workflow

When adding a new feature `<name>`, follow this exact sequence:

1. Check existing `components/ui/`, `utils/`, `constants/`, `services/`, and `hooks/` for reusable pieces.
2. Add or update routes (`src/config/routes.ts`) and constants (`src/constants/` or feature `constants.ts`).
3. Define types and validation schemas (`features/<name>/types/`, `features/<name>/schemas/`).
4. Add API methods in `services/` using `src/lib/api-client.ts`.
5. Add pure helper functions in `utils/` (feature-local first).
6. Build state/data hooks in `features/<name>/hooks/`.
7. Build focused UI components in `features/<name>/components/`, composing from `src/components/ui/`.
8. Wire the thin page in `src/app/` (with proper metadata and `robots` settings if private/preview).
9. Clean up unused imports/code and run verification checks.

---

## 11. Definition of Done (Pre-Commit Checklist)

- [ ] Type check passes (`npm run typecheck` or `npx tsc --noEmit`).
- [ ] Linter & formatter pass (`npm run lint`).
- [ ] Production build passes (`npm run build`).
- [ ] No `fetch()` calls inside components, no magic values, no hardcoded hex colors, no dead code or stray `console.log`.
- [ ] All async views cover loading, error, empty, and success states.
- [ ] Mobile, tablet, and desktop layouts checked with zero horizontal overflow.
- [ ] Accessibility basics verified (labels, keyboard navigation, contrast).
