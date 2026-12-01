# AGENTS.md — Diretrizes de Engenharia e Padrões do Projeto Fitcha

Este arquivo define os padrões arquiteturais, de organização de código e de fluxo de trabalho que qualquer agente de IA deve seguir ao atuar neste repositório.

---

## 1. Visão Geral do Repositório

- **`backend/`** — API e workers em Go (`Gin`, `GORM`, `PostgreSQL`, `Asynq`).
- **`frontend/`** — Aplicativo mobile/web em React Native + Expo + TypeScript + React Navigation.
- **`admin/`** e **`landing/`** — Projetos auxiliares.

---

## 2. Princípios Gerais (Obrigatórios)

1. **Legibilidade acima de tudo:** escreva código simples, explícito e fácil de ler. Evite over-engineering, abstrações prematuras e complexidade desnecessária — complexidade em excesso aumenta atrito de revisão e gera conflitos de merge.
2. **Responsabilidade única:** cada camada, arquivo, função e componente deve ter um papel claro e bem delimitado. Não misture transporte, regra de negócio, persistência e apresentação no mesmo lugar.
3. **Mudanças cirúrgicas:** altere apenas o que é necessário para o escopo da tarefa. Evite refatorações amplas fora do objetivo pedido.
4. **Validação antes de encerrar:**
   - Backend: `cd backend && go test ./...` e `go build ./...`
   - Frontend: `cd frontend && npx tsc --noEmit` e `npm run lint`
5. **Fluxo de Git:** organize commits pequenos e claros por responsabilidade. Prepare o commit localmente, mas **não execute `git push`** sem validação explícita do usuário (a menos que solicitado).
6. **Filtros, buscas e paginação no Backend:** filtros, ordenações, buscas e paginação sobre coleções que crescem com o tempo ou são paginadas (ex.: histórico, catálogo, listagens de máquinas) devem ser executados **no backend (SQL/PostgreSQL)** — nunca simulados em memória sobre páginas parciais no frontend. No frontend, aplique `debounce` em campos de busca e descarte respostas fora de ordem (`requestIdRef`). Filtragem/transformação local no frontend só é aceitável para conjuntos pequenos, fechados e já 100% carregados na tela (ex.: exercícios do treino ativo) ou alternância puramente visual sobre um recorte já filtrado pelo backend (ex.: métrica exibida no gráfico).

---

## 3. Backend — DDD e Separação de Responsabilidades (`backend/`)

O backend segue uma arquitetura em camadas orientada a **Domain-Driven Design (DDD)**, com linguagem ubíqua do domínio (`Workout`, `Machine`, `UserMachine`, `HistoryEntry`, `Credit`, `User`) e fluxo estrito de dependências:

```text
routes -> controllers (+ dtos, middlewares) -> services -> repositories (I*Repository) -> models
```

**Nunca inverta esse fluxo.** Camadas internas não podem depender de camadas externas (ex.: `services` e `repositories` nunca importam `*gin.Context` nem conhecem detalhes HTTP).

### 3.1 Responsabilidade de cada camada

- **`internal/routes/`**
  - Apenas registra rotas, grupos de endpoints e middlewares.
  - Proibido conter lógica de negócio ou acesso a banco.

- **`internal/controllers/`**
  - Camada de entrada/saída HTTP.
  - Faz bind/validação estrutural da requisição via `internal/dtos/`, extrai contexto autenticado (`userID`) e parâmetros de rota, delega a operação ao `service` correspondente e retorna o status HTTP com o DTO de resposta.
  - **Nunca** implementa regras de negócio, cálculos de domínio, transações ou queries GORM.

- **`internal/dtos/`**
  - Define contratos de entrada (`*Type` / `*Input`) e saída HTTP, além de mappers (`From*Model`), desacoplando o contrato público da API das entidades internas.

- **`internal/services/`**
  - Núcleo das regras de negócio, invariantes de domínio, validações semânticas, normalizações e orquestração de transações (`db.Transaction`).
  - Depende de **interfaces de repositório** (`repositories.I*Repository`) para manter baixo acoplamento e testabilidade.
  - Quando uma regra crescer, quebre em helpers coesos no mesmo pacote (ex.: `workoutMachine.helper.go`, `auth.token.go`, `auth.errors.go`) em vez de criar métodos gigantes ou abstrações genéricas difíceis de rastrear.

- **`internal/repositories/`**
  - Declara a interface (`I*Repository`) e a implementação concreta de persistência (GORM/PostgreSQL).
  - Responsável exclusivamente por consultas, gravações, ordenações e preloads de banco.
  - **Nunca** contém decisões de negócio ou tratamento HTTP.

- **`internal/models/`**
  - Entidades e agregados do domínio persistidos no banco de dados.

- **`internal/jobs/` e `internal/workers/`**
  - Enfileiramento e processamento assíncrono (Asynq). Devem delegar regras de domínio aos serviços/pacotes apropriados.

- **`pkg/`**
  - Infraestrutura reutilizável e agnóstica de caso de uso (`auth`, `db`, `email`, `mercadopago`, `queue`).

### 3.2 Regras de Legibilidade no Backend

- Prefira funções curtas, fluxo linear com *early return* em erros e nomes expressivos do domínio.
- Retorne erros claros e explícitos; centralize erros de domínio quando reutilizados (ex.: `auth.errors.go`).
- Evite introduzir padrões ou indirections extras (factories encadeadas, generics desnecessários, frameworks internos) quando código Go direto e idiomático resolve com mais clareza.

---

## 4. Frontend — Padrão de Organização de Componentes e Páginas (`frontend/`)

Cada página (`frontend/src/screens/`) ou componente de domínio (`frontend/src/components/`) deve ser organizado em uma **pasta própria em `PascalCase`** (ex.: `Workout/`, `MachineDetail/`, `AddMachineModal/`), evitando arquivos monolíticos que misturam JSX, estado, regras auxiliares, constantes e subcomponentes no mesmo `.tsx`.

### 4.1 Estrutura de arquivos na raiz do componente

Dentro da pasta do componente, cada responsabilidade fica isolada em um arquivo ou subpasta padronizada (crie apenas os arquivos necessários para aquele escopo):

- **`index.tsx`** — **Apresentação e composição:** contém exclusivamente a estrutura visual (JSX) e a orquestração direta dos subcomponentes, consumindo estado e ações fornecidos pelo hook principal.
- **`types.ts`** — **Tipagens e contratos:** declara interfaces/tipos de `Props`, contratos de retorno dos hooks e estruturas de dados próprias daquele escopo.
- **`consts.ts`** — **Constantes:** armazena valores estáticos, configurações fixas, opções, rótulos e mapeamentos imutáveis.
- **`helpers.ts`** — **Funções puras auxiliares:** concentra transformações de dados, formatações, filtros e cálculos sem efeitos colaterais nem dependência do ciclo de vida do React.
- **`hooks/`** — **Hooks customizados (`useNomeDoComponente.ts` ou `.tsx`):** encapsula estados locais (`useState`, `useReducer`), efeitos (`useEffect`), navegação e chamadas aos serviços (`frontend/src/services/`), expondo uma interface limpa e tipada para o `index.tsx`.
- **`<nome-do-componente>.test.tsx` (ou `tests/`)** — **Testes:** um único arquivo de teste fica na raiz da pasta do componente; múltiplos arquivos `.test.ts` / `.test.tsx` ficam agrupados em `tests/` na raiz daquele componente.
- **`components/`** — **Subcomponentes internos:** abriga os componentes filhos exclusivos utilizados pelo componente principal.

### 4.2 Estrutura fractal em `components/`

Todo subcomponente dentro de `components/` segue **exatamente a mesma estrutura** do componente principal, garantindo previsibilidade em qualquer profundidade:

- Cada subcomponente possui sua própria pasta em `PascalCase` dentro de `components/` com seu `index.tsx` e, conforme necessário, seus próprios `types.ts`, `consts.ts`, `helpers.ts`, `hooks/` e até um subnível `components/` quando possuir filhos exclusivos.
- Um subcomponente só existe na pasta `components/` do pai que de fato o renderiza (ex.: um modal exclusivo de uma tela mora em `components/` dessa tela, não em outra rota).

### 4.3 Exemplo de árvore de diretórios

```text
NomeDoComponente/
├── index.tsx                        # JSX principal e composição
├── types.ts                         # Props e contratos de estado
├── consts.ts                        # Constantes e configurações estáticas
├── helpers.ts                       # Funções puras de apoio
├── tests/                           # Pasta de testes (quando há múltiplos arquivos .test)
│   ├── nome-do-componente.test.tsx
│   └── nome-do-componente-regras.test.ts
├── hooks/
│   └── useNomeDoComponente.ts       # Estado, chamadas de serviço e ações do componente
└── components/
    ├── SubcomponenteSimples/
    │   ├── index.tsx
    │   ├── types.ts
    │   └── helpers.ts
    └── SubcomponenteComplexo/
        ├── index.tsx
        ├── types.ts
        ├── consts.ts
        ├── helpers.ts
        ├── hooks/
        │   └── useSubcomponenteComplexo.ts
        └── components/
            └── ItemInterno/
                ├── index.tsx
                ├── types.ts
                ├── consts.ts
                └── helpers.ts
```

### 4.4 Regras de Coesão e Manutenção (Frontend)

1. **Responsabilidade única por arquivo:** `index.tsx` não declara funções utilitárias soltas, constantes longas de configuração nem múltiplos componentes no mesmo arquivo.
2. **Zero exportação morta:** exporte apenas o que é efetivamente consumido por outros arquivos da pasta ou externamente.
3. **Localidade de escopo:** tipos, constantes, helpers, hooks e subcomponentes ficam no nível mais próximo de onde são usados; só sobem para a pasta pai quando compartilhados entre irmãos.
4. **Escopo global vs. local:** componentes compartilhados entre mais de uma tela moram em `frontend/src/components/` e utilitários puros compartilhados em `frontend/src/utils/` — nunca soltos dentro de uma tela específica.
5. **Código legado:** arquivos antigos que fogem do padrão devem ser ajustados progressivamente quando forem alterados, sem reescrever arquivos não relacionados à tarefa.

### 4.5 Convenções Específicas do Fitcha (Frontend)

- **Tema e Visual (`frontend/src/styles/theme.ts`):**
  - Use sempre os tokens do `useTheme()` (`t.bg`, `t.card`, `t.surface`, `t.border`, `t.accent`, `t.accentSoft`, `t.success`, `t.successBg`, `t.danger`, `t.dangerBg`, `t.textPrimary`, `t.textMuted`, `t.textDim`).
  - Toda tela e componente deve funcionar corretamente nos modos **Claro** e **Escuro**; nunca hardcode cores de fundo ou texto fora do tema.
  - Priorize superfícies limpas, planas e de alta legibilidade, reservando a cor primária (laranja) para ações principais, estados ativos e destaques funcionais.
- **Internacionalização (`frontend/src/translates/`):**
  - Não deixe textos de interface hardcoded. Toda nova chave de tradução deve ser adicionada simultaneamente em `pt-BR.ts`, `en-US.ts` e `es-ES.ts`.
- **Responsividade (Mobile + Web):**
  - Em modais e containers com scroll interno, calcule limites de altura em pixels com `useWindowDimensions()` em vez de depender apenas de percentuais sem altura definida no pai.
  - Dê preferência a bibliotecas compatíveis com iOS, Android e Web (ex.: `react-native-svg`).
- **Build nativa vs. OTA:**
  - Alterações restritas a `frontend/src/**` e assets são compatíveis com OTA.
  - Alterações em dependências nativas, plugins, `frontend/app.json` ou `frontend/eas.json` exigem atualização de versão nativa (`expo.version`) e nova build.
