# AGENTS.md — Fitcha Engineering Guidelines and Project Standards

This file defines the architectural patterns, code organization standards, and workflow guidelines that any AI agent must follow when working in this repository.

---

## 1. Repository Overview

- **`backend/`** — Go API and workers (`Gin`, `GORM`, `PostgreSQL`, `Asynq`).
- **`frontend/`** — Mobile/web application in React Native + Expo + TypeScript + React Navigation.
- **`admin/`** and **`landing/`** — Auxiliary projects.

---

## 2. General Principles (Mandatory)

1. **Readability above all:** write simple, explicit, easy-to-read code. Avoid over-engineering, premature abstractions, and unnecessary complexity — excessive complexity increases review friction and causes merge conflicts.
2. **Single responsibility:** every layer, file, function, and component must have a clear, well-defined role. Never mix transport, business logic, persistence, and presentation in the same place.
3. **Surgical changes:** modify only what is necessary for the task scope. Avoid broad refactorings outside the requested objective.
4. **Validation before finishing:**
   - Backend: `cd backend && go test ./...` and `go build ./...`
   - Frontend: `cd frontend && npx tsc --noEmit` and `npm run lint`
5. **Git workflow:** organize small, clear commits by responsibility. Prepare commits locally, but **do not run `git push`** without explicit user validation (unless requested).
6. **Backend-side filtering, search, and pagination:** filters, sorting, search, and pagination over collections that grow over time or are paginated (e.g., history, catalog, machine listings) must be executed **in the backend (SQL/PostgreSQL)** — never simulated in memory over partial pages in the frontend. In the frontend, apply `debounce` on search inputs and discard out-of-order responses (`requestIdRef`). Local filtering/transformation in the frontend is only acceptable for small, closed sets that are already 100% loaded on screen (e.g., exercises in the active workout) or purely visual toggles over a slice already filtered by the backend (e.g., metric displayed on a chart).

---

## 3. Backend — DDD and Separation of Concerns (`backend/`)

The backend follows a layered architecture guided by **Domain-Driven Design (DDD)**, with a ubiquitous domain language (`Workout`, `Machine`, `UserMachine`, `HistoryEntry`, `Credit`, `User`) and a strict dependency flow:

```text
routes -> controllers (+ dtos, middlewares) -> services -> repositories (I*Repository) -> models
```

**Never invert this flow.** Inner layers must not depend on outer layers (e.g., `services` and `repositories` never import `*gin.Context` or know about HTTP details).

### 3.1 Responsibility of Each Layer

- **`internal/routes/`**
  - Only registers routes, endpoint groups, and middlewares.
  - Must never contain business logic or database access.

- **`internal/controllers/`**
  - HTTP input/output layer.
  - Binds and structurally validates requests via `internal/dtos/`, extracts authenticated context (`userID`) and route parameters, delegates the operation to the corresponding `service`, and returns the HTTP status with the response DTO.
  - **Never** implements business rules, domain calculations, transactions, or GORM queries.

- **`internal/dtos/`**
  - Defines HTTP input (`*Type` / `*Input`) and output contracts, as well as mappers (`From*Model`), decoupling the public API contract from internal entities.

- **`internal/services/`**
  - Core of business rules, domain invariants, semantic validations, normalizations, and transaction orchestration (`db.Transaction`).
  - Depends on **repository interfaces** (`repositories.I*Repository`) to maintain low coupling and testability.
  - When a rule grows, split it into cohesive helpers in the same package (e.g., `workoutMachine.helper.go`, `auth.token.go`, `auth.errors.go`) instead of creating giant methods or generic abstractions that are hard to trace.

- **`internal/repositories/`**
  - Declares the interface (`I*Repository`) and the concrete persistence implementation (GORM/PostgreSQL).
  - Responsible exclusively for database queries, writes, sorting, and preloads.
  - **Never** contains business decisions or HTTP handling.

- **`internal/models/`**
  - Domain entities and aggregates persisted in the database.

- **`internal/jobs/` and `internal/workers/`**
  - Asynchronous enqueueing and processing (Asynq). Must delegate domain rules to the appropriate services/packages.

- **`pkg/`**
  - Reusable, use-case-agnostic infrastructure (`auth`, `db`, `email`, `mercadopago`, `queue`).

### 3.2 Backend Readability Rules

- Prefer short functions, linear flow with *early returns* on errors, and expressive domain names.
- Return clear, explicit errors; centralize domain errors when reused (e.g., `auth.errors.go`).
- Avoid introducing extra patterns or indirections (chained factories, unnecessary generics, internal frameworks) when direct, idiomatic Go solves the problem more clearly.

---

## 4. Frontend — Component and Page Organization Pattern (`frontend/`)

Each page (`frontend/src/screens/`) or domain component (`frontend/src/components/`) must be organized in its **own `PascalCase` folder** (e.g., `Workout/`, `MachineDetail/`, `AddMachineModal/`), avoiding monolithic files that mix JSX, state, helper logic, constants, and subcomponents in the same `.tsx`.

### 4.1 File Structure at the Component Root

Inside the component folder, each responsibility is isolated in a standardized file or subfolder (create only the files needed for that scope):

- **`index.tsx`** — **Presentation and composition:** contains the visual structure (JSX) and direct orchestration of subcomponents, consuming state and actions from `hooks/` (or keeping a few simple local states/small effects inline when a dedicated hook is not warranted).
- **`types.ts`** — **Types and contracts:** declares `Props` interfaces/types, hook return contracts, and data structures specific to that scope.
- **`consts.ts`** — **Constants:** stores static values, fixed configurations, options, labels, and immutable mappings.
- **`helpers.ts`** — **Pure helper functions:** holds data transformations, formatting, filters, and calculations without side effects or React lifecycle dependencies.
- **`hooks/`** — **Custom hooks (`useComponentName.ts` or `.tsx`):** encapsulates non-trivial state (`useState`, `useReducer`), effects (`useEffect`), navigation, and service calls (`frontend/src/services/`), exposing a clean, typed interface to `index.tsx`. Do **not** create a dedicated hook just for a few simple local states or small `useEffect`s — keep those directly in `index.tsx` to avoid unnecessary indirection.
- **`<component-name>.test.tsx` (or `tests/`)** — **Tests:** a single test file lives at the component root; multiple `.test.ts` / `.test.tsx` files are grouped inside `tests/` at that component's root.
- **`components/`** — **Internal subcomponents:** holds child components used exclusively by the parent component.

### 4.2 Fractal Structure in `components/`

Every subcomponent inside `components/` follows **the exact same structure** as the main component, ensuring predictability at any depth:

- Each subcomponent has its own `PascalCase` folder inside `components/` with its `index.tsx` and, as needed, its own `types.ts`, `consts.ts`, `helpers.ts`, `hooks/`, and even a nested `components/` subfolder when it has exclusive children.
- A subcomponent only lives in the `components/` folder of the parent that actually renders it (e.g., a modal exclusive to one screen lives in that screen's `components/`, not in another route).

### 4.3 Example Directory Tree

```text
ComponentName/
├── index.tsx                        # Main JSX and composition
├── types.ts                         # Props and state contracts
├── consts.ts                        # Static constants and configurations
├── helpers.ts                       # Pure supporting functions
├── tests/                           # Test folder (when there are multiple .test files)
│   ├── component-name.test.tsx
│   └── component-name-rules.test.ts
├── hooks/
│   └── useComponentName.ts          # State, service calls, and component actions
└── components/
    ├── SimpleSubcomponent/
    │   ├── index.tsx
    │   ├── types.ts
    │   └── helpers.ts
    └── ComplexSubcomponent/
        ├── index.tsx
        ├── types.ts
        ├── consts.ts
        ├── helpers.ts
        ├── hooks/
        │   └── useComplexSubcomponent.ts
        └── components/
            └── InnerItem/
                ├── index.tsx
                ├── types.ts
                ├── consts.ts
                └── helpers.ts
```

### 4.4 Cohesion and Maintenance Rules (Frontend)

1. **Single responsibility per file:** `index.tsx` must not declare loose utility functions, long configuration constants, or multiple components in the same file. Small, self-contained local UI state or tiny `useEffect`s may stay in `index.tsx`; extract to `hooks/` only when state, effects, or service orchestration meaningfully grow.
2. **Avoid over-componentizing:** do not extract trivial UI elements (such as a simple button or small static block) into separate components/folders just for the sake of splitting. Extract a component when it is **reused** or when it encapsulates **substantial self-contained logic or visual complexity** that would clutter the parent `index.tsx` and make debugging harder.
3. **Zero dead exports:** only export what is actually consumed by other files in the folder or externally.
4. **Scope locality:** types, constants, helpers, hooks, and subcomponents stay as close as possible to where they are used; only promote them to the parent folder when shared among siblings.
5. **Global vs. local scope:** components shared across more than one screen live in `frontend/src/components/` and shared pure utilities live in `frontend/src/utils/` — never loose inside a specific screen.
6. **Legacy code:** older files that deviate from this standard should be progressively aligned when modified, without rewriting files unrelated to the task.

### 4.5 Fitcha-Specific Conventions (Frontend)

- **Theme and Visuals (`frontend/src/styles/theme.ts`):**
  - Always use tokens from `useTheme()` (`t.bg`, `t.card`, `t.surface`, `t.border`, `t.accent`, `t.accentSoft`, `t.success`, `t.successBg`, `t.danger`, `t.dangerBg`, `t.textPrimary`, `t.textMuted`, `t.textDim`).
  - Every screen and component must work properly in both **Light** and **Dark** modes; never hardcode background or text colors outside the theme.
  - Prioritize clean, flat, high-readability surfaces, reserving the primary color (orange) for primary actions, active states, and functional highlights.
- **Internationalization (`frontend/src/translates/`):**
  - Do not leave UI text hardcoded. Every new translation key must be added simultaneously to `pt-BR.ts`, `en-US.ts`, and `es-ES.ts`.
- **Responsiveness (Mobile + Web):**
  - In modals and containers with internal scrolling, compute height bounds in pixels with `useWindowDimensions()` rather than relying only on percentages without a defined parent height.
  - Prefer libraries compatible with iOS, Android, and Web (e.g., `react-native-svg`).
- **Native Build vs. OTA:**
  - Changes restricted to `frontend/src/**` and assets are OTA-compatible.
  - Changes to native dependencies, plugins, `frontend/app.json`, or `frontend/eas.json` require bumping the native version (`expo.version`) and producing a new native build.
