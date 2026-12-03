# Roadmap — Workout Party (Treino em Grupo em Tempo Real)

Este documento detalha a avaliação técnica/de produto, a arquitetura recomendada e o plano de implementação em fases da feature de **Workout Party** no Fitcha, alinhado à arquitetura atual do repositório (`AGENTS.md`).

---

## 1. Avaliação da Ideia & Decisões de Produto

A feature tem **alto potencial de retenção e engajamento**, pois se encaixa diretamente no comportamento real de academia (amigos treinando juntos, revezando aparelhos e acompanhando cargas ao vivo) e reaproveita ativos que o Fitcha já construiu:

- Sistema de amizades (`tb_user_friends` / `FriendService`)
- Avatares (`UserAvatar`) e ranking de amigos por exercício (`MachineFriendsLeaderboard`)
- QR Code e Deep Linking (`react-native-qrcode-svg`, `expo-camera`, `fitcha://`)
- Redis + Asynq já provisionados em produção (`docker-compose.prod.yml`)

### Decisões de produto importantes (alinhadas para o MVP)

1. **Ficha única compartilhada (espelho da ficha do host):**
   - Apenas o **host** escolhe a ficha ao criar a Party (podendo trocá-la no lobby antes de iniciar).
   - Todos os convidados executam **exatamente o espelho dessa mesma ficha**, na mesma ordem de exercícios — ninguém escolhe ficha separada.
   - **Como funciona o espelho por trás dos panos (preservando histórico e PRs individuais):**
     - Ao criar/iniciar a Party, o backend gera um **snapshot imutável do plano de exercícios da Party** (`partyExerciseKey`, `position`, `catalogMachineId`, metadados da máquina).
     - Para cada **exercício de catálogo** (`catalogMachineId != null`), o app de cada participante consulta sua própria `UserMachine` vinculada àquele `MachineID`, puxando **último peso e recorde pessoal (PR) individuais**. Ao finalizar, `HistoryService.CreateWorkout` já resolve/cria a `UserMachine` via `CatalogMachineID` e salva no histórico oficial daquele usuário.
     - Para **exercícios customizados do host** (`catalogMachineId == null`), o convidado vê e registra o exercício normalmente usando os metadados do snapshot da Party; somente se ele realmente registrar séries e finalizar o treino, o backend cria/reutiliza uma `UserMachine` espelhada na conta dele para persistir o `HistoryEntry` respeitando o isolamento por `user_id`.
2. **Switch de amigo em modo espectador ao vivo (read-only):**
   - Acima dos exercícios na `WorkoutScreen`, aparece a barra de participantes da Party (`Você`, `Amigo A`, `Amigo B`).
   - Como todos compartilham o mesmo plano de exercícios, ao tocar em um amigo você vê exatamente o andamento dele naquela ficha (exercício atual, séries confirmadas, peso × reps ou duração, volume e progresso).
   - **Seus controles pessoais não param:** seu cronômetro de treino e seu timer de descanso continuam rodando normalmente enquanto você espia o amigo, e há um indicador visual claro de que você está visualizando o treino dele + botão de 1 toque para voltar ao seu treino.
   - Um usuário **nunca edita** séries do amigo — cada um registra apenas as próprias execuções.
3. **Entrada tardia (*Late Join*) permitida:**
   - Na academia é comum um amigo atrasar 5 minutos. Permitir aceitar convite/entrar mesmo quando a Party já estiver com status `active` evita frustração (o convidado já entra direto no treino espelhando a ficha do host).
4. **Encerramento independente por participante:**
   - Quando um amigo finaliza o treino dele, o histórico individual dele já é salvo oficialmente (`tb_history_entries` + `tb_history_sets`) e o status dele na Party muda para `finished`. Os demais continuam treinando normalmente; quando o último finalizar (ou sair), a Party encerra (`completed`).
5. **Limite saudável de participantes:**
   - Limitar entre **2 e 6 participantes** por Party no MVP mantém o switcher horizontal limpo em telas mobile e o tráfego de eventos leve.

---

## 2. Arquitetura Recomendada: Híbrida (HTTP REST + WebSocket + Redis)

> **Ponto-chave de arquitetura:** Em apps mobile (iOS/Android), o app frequentemente vai para background entre séries (tela bloqueia, usuário responde WhatsApp ou troca música), derrubando conexões WebSocket. Por isso, **não devemos depender de WebSocket puro para tudo**.

### Divisão de responsabilidades

| Canal | Responsabilidade | Exemplos |
| :--- | :--- | :--- |
| **HTTP REST** | Mutações críticas com validação, autorização, transação ACID e resposta garantida | Criar sala, convidar amigo, aceitar/recusar convite, entrar por código, iniciar treino, finalizar treino (grava histórico oficial), sair da sala |
| **WebSocket (por sala)** | Tempo real de baixa latência, presença e atualização ao vivo do treino | `party.snapshot`, registrar/desmarcar série, registrar duração, trocar exercício atual, presença online/offline, eventos de PR/entrada/saída/finalização |
| **PostgreSQL** | Fonte da verdade durável da Party, membros, convites e histórico final | `tb_workout_parties`, `tb_workout_party_members`, `tb_workout_party_invites`, `tb_history_entries` |
| **Redis** | Snapshot efêmero do treino em andamento (séries ainda não finalizadas) + tickets WS descartáveis + Pub/Sub (escala futura) | Estado vivo de cada membro com TTL (ex.: 6h), sobrevive a reconexões sem sobrecarregar o Postgres |
| **Asynq Worker** | Limpeza automática de salas abandonadas/expiradas | Expirar lobbies inativos após 45 min e parties ativas sem atividade após 4h |

### Fluxo ponta a ponta

```mermaid
sequenceDiagram
    participant Host as Host (App)
    participant API as Backend Go (HTTP + WS Hub)
    participant DB as PostgreSQL
    participant Redis as Redis (Live State)
    participant Friend as Amigo (App)

    Host->>API: POST /me/parties (workoutId)
    API->>DB: Cria Party (status=lobby) + Host como membro
    API-->>Host: 201 { party, code }

    Host->>API: POST /me/ws-ticket
    API->>Redis: Salva ticket (TTL 30s)
    Host->>API: WS /ws/parties/:id?ticket=...
    API-->>Host: server: party.snapshot

    Host->>API: POST /me/parties/:id/invites { friendIds }
    API->>DB: Valida amizade + cria invites (TTL 15m)
    API-->>Friend: Notificação (WS pessoal / polling / QR Code)

    Friend->>API: POST /me/parties/:id/join
    API->>DB: Adiciona membro na Party (herda plano do Host)
    API-->>Host: WS broadcast: party.member_joined
    Friend->>API: WS /ws/parties/:id?ticket=...
    API-->>Friend: server: party.snapshot (com plano + histórico individual)

    Host->>API: POST /me/parties/:id/start
    API->>DB: status=active, startedAt=now
    API-->>Host: WS broadcast: party.started
    API-->>Friend: WS broadcast: party.started

    Friend->>API: WS client: workout.set_logged
    API->>Redis: Atualiza live state do Amigo
    API-->>Host: WS broadcast: party.member_progress_updated

    Host->>API: POST /me/parties/:id/finish (results[])
    API->>DB: TX: HistoryService.CreateWorkout + member.status=finished
    API-->>Friend: WS broadcast: party.member_finished
```

### Autenticação segura no WebSocket (Mobile + Web)

No React Native Web e browsers, `new WebSocket(url)` não permite enviar header `Authorization: Bearer ...`. Para não expor o JWT principal na query string (que pode vazar em logs de proxy):

1. Cliente chama `POST /me/ws-ticket` (autenticado com Bearer JWT padrão).
2. Backend gera um token aleatório curto de uso único, guarda `ws_ticket:{token} -> userID` no Redis com **TTL de 30 segundos**.
3. Cliente abre `wss://<api>/ws/parties/:partyId?ticket=<token>`.
4. No handshake, o servidor consome e invalida o ticket (one-time use), valida que o `userID` pertence à sala e faz upgrade para WebSocket.

---

## 3. Modelagem de Dados

### 3.1 PostgreSQL — Migration `000017_create_workout_parties`

#### `tb_workout_parties`
| Coluna | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | `VARCHAR(16) PK` | ID curto gerado pelo helper `generateID()` |
| `code` | `VARCHAR(8) UNIQUE NOT NULL` | Código curto amigável para entrada rápida / QR (`fitcha://party?code=...`) |
| `host_user_id` | `BIGINT NOT NULL FK -> tb_users(id)` | Dono atual da sala (transferível se o host sair) |
| `host_workout_id` | `BIGINT NULL FK -> tb_workouts(id) ON DELETE SET NULL` | Ficha original escolhida pelo host |
| `workout_title` | `VARCHAR(120) NOT NULL` | Título congelado da ficha da Party |
| `exercises_snapshot` | `JSONB NOT NULL DEFAULT '[]'` | Snapshot ordenado dos exercícios da ficha do host (`exerciseKey`, `position`, `catalogMachineId`, `name`, `categoryKey`, `trackingType`, `requiresWeight`, `photo`, `description`) |
| `status` | `VARCHAR(20) NOT NULL` | `lobby` \| `active` \| `completed` \| `cancelled` |
| `max_members` | `INT NOT NULL DEFAULT 6` | Limite de participantes |
| `started_at` | `TIMESTAMPTZ NULL` | Momento em que o treino da party iniciou |
| `ended_at` | `TIMESTAMPTZ NULL` | Encerramento da party |
| `expires_at` | `TIMESTAMPTZ NOT NULL` | Expiração de segurança contra salas zumbis |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | Auditoria |

#### `tb_workout_party_members`
| Coluna | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | `BIGSERIAL PK` | Identificador interno |
| `party_id` | `VARCHAR(16) NOT NULL FK -> tb_workout_parties(id) ON DELETE CASCADE` | Sala |
| `user_id` | `BIGINT NOT NULL FK -> tb_users(id) ON DELETE CASCADE` | Participante (índice único em `(party_id, user_id)`) |
| `role` | `VARCHAR(16) NOT NULL` | `host` \| `member` |
| `status` | `VARCHAR(20) NOT NULL` | `joined` \| `training` \| `finished` \| `left` |
| `summary_volume` | `DOUBLE PRECISION NOT NULL DEFAULT 0` | Volume final registrado ao finalizar |
| `summary_sets` | `INT NOT NULL DEFAULT 0` | Séries confirmadas ao finalizar |
| `summary_duration_seconds` | `INT NOT NULL DEFAULT 0` | Duração total do treino do membro |
| `joined_at` / `finished_at` / `left_at` | `TIMESTAMPTZ` | Timestamps do ciclo de vida |

> **Regra de domínio:** Um usuário só pode participar de **uma Party ativa (`lobby` ou `active`) por vez** (validar no `PartyService` antes de criar/entrar).

#### `tb_workout_party_invites`
| Coluna | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | `VARCHAR(16) PK` | ID do convite |
| `party_id` | `VARCHAR(16) NOT NULL FK -> tb_workout_parties(id) ON DELETE CASCADE` | Sala |
| `inviter_user_id` | `BIGINT NOT NULL FK -> tb_users(id)` | Quem convidou |
| `invitee_user_id` | `BIGINT NOT NULL FK -> tb_users(id)` | Amigo convidado (índice em `(invitee_user_id, status)`) |
| `status` | `VARCHAR(20) NOT NULL` | `pending` \| `accepted` \| `declined` \| `expired` |
| `expires_at` | `TIMESTAMPTZ NOT NULL` | TTL do convite (ex.: 15 minutos) |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | Auditoria |

### 3.2 Redis — Estado ao Vivo do Treino (`party:live:{partyId}`)

Como o plano de exercícios já é único e compartilhado em `tb_workout_parties.exercises_snapshot`, o Redis armazena apenas o **progresso enxuto** de cada participante (`HSET party:live:{partyId} {userId} <json>`, `EXPIRE 6h`), indexado pelo `exerciseKey` do plano:

```json
{
  "userId": 42,
  "online": true,
  "currentExerciseKey": "ex_1",
  "currentExerciseIndex": 0,
  "startedAt": 1764760000000,
  "restEndsAt": 1764760090000,
  "totalVolume": 2450,
  "totalConfirmedSets": 6,
  "progressByExercise": {
    "ex_1": {
      "sets": [
        { "key": "s1", "weight": 60, "reps": 10, "confirmed": true },
        { "key": "s2", "weight": 65, "reps": 8, "confirmed": true },
        { "key": "s3", "weight": 0, "reps": 0, "confirmed": false }
      ],
      "durationSeconds": 0,
      "isComplete": false
    }
  },
  "updatedAt": 1764760085000
}
```

> Nota: suportar tanto `trackingType: "sets"` (com ou sem `requiresWeight`) quanto `trackingType: "duration"`, respeitando o modelo atual de `UserMachine` e `HistorySet`.

---

## 4. Contrato de API (HTTP + WebSocket)

### 4.1 Endpoints HTTP REST (autenticados via `AuthMiddleware`)

| Método | Rota | Responsabilidade |
| :--- | :--- | :--- |
| `POST` | `/me/ws-ticket` | Gera ticket descartável (30s) para abrir conexão WebSocket |
| `POST` | `/me/parties` | Cria Party (`workoutId`, `maxMembers?`), retorna sala + `code` |
| `GET` | `/me/parties/active` | Retorna Party ativa do usuário (se houver), para retomar sessão |
| `GET` | `/me/parties/:partyId` | Retorna detalhes + snapshot completo da Party (fallback HTTP) |
| `POST` | `/me/parties/:partyId/invites` | Convida 1 ou mais amigos (`friendIds[]`); valida amizade em `tb_user_friends` |
| `GET` | `/me/parties/invites/pending` | Lista convites pendentes recebidos pelo usuário (não expirados) |
| `POST` | `/me/parties/invites/:inviteId/decline` | Recusa convite pendente |
| `POST` | `/me/parties/:partyId/join` | Entra na Party (via convite pendente) herdando o plano de exercícios do host |
| `POST` | `/me/parties/join-by-code` | Entra na Party pelo `code`/QR (valida amizade com o host) |
| `PATCH` | `/me/parties/:partyId/workout` | Somente host: permite trocar a ficha espelhada da Party enquanto estiver no `lobby` |
| `POST` | `/me/parties/:partyId/start` | Host inicia a Party (`lobby` -> `active`), inicializando snapshots e disparando broadcast |
| `POST` | `/me/parties/:partyId/finish` | Finaliza treino do membro: persiste no histórico oficial via `HistoryService.CreateWorkout`, atualiza resumo do membro e dispara broadcast |
| `POST` | `/me/parties/:partyId/leave` | Sai explicitamente da Party (se for host, transfere host ou cancela se ficar vazia) |

### 4.2 WebSocket — Sala da Party (`/ws/parties/:partyId?ticket=...`)

Envelope padrão de mensagem JSON:

```json
{
  "type": "workout.set_logged",
  "requestId": "uuid-opcional-para-ack",
  "timestamp": "2026-12-03T11:30:00Z",
  "payload": {}
}
```

#### Eventos Cliente → Servidor (`client.*`)

| Evento | Payload principal | Comportamento no servidor |
| :--- | :--- | :--- |
| `ping` | `{}` | Responde `pong` (keepalive contra proxies/NAT mobile) |
| `workout.exercise_selected` | `{ exerciseKey, index }` | Atualiza exercício atual do membro no Redis e faz broadcast |
| `workout.set_logged` | `{ exerciseKey, setKey, weight, reps, isPr? }` | Atualiza série confirmada + recalcula volume/sets no Redis, responde ACK e faz broadcast |
| `workout.set_unconfirmed` | `{ exerciseKey, setKey }` | Desmarca série confirmada + recalcula volume/sets e faz broadcast |
| `workout.duration_logged` | `{ exerciseKey, durationSeconds }` | Atualiza exercício de duração e faz broadcast |
| `workout.rest_timer_updated` | `{ restEndsAt }` | Informa aos amigos se o membro está em descanso (opcional, leve) |

#### Eventos Servidor → Cliente (`server.*`)

| Evento | Quando é emitido |
| :--- | :--- |
| `party.snapshot` | Imediatamente ao conectar/reconectar (plano do host + estado de todos os membros) |
| `party.member_joined` | Novo amigo entrou na sala |
| `party.member_left` | Amigo saiu explicitamente da sala |
| `party.member_presence` | Amigo ficou `online` ou `offline` (ex.: minimizou o app) — **sem removê-lo da Party** |
| `party.workout_changed` | Host trocou a ficha da Party enquanto ainda estava no lobby |
| `party.started` | Host iniciou o treino (todos navegam para a `WorkoutScreen` com o plano espelhado) |
| `party.member_progress_updated` | Amigo confirmou/desconfirmou série, registrou duração ou mudou de exercício |
| `party.member_pr` | Amigo bateu recorde pessoal (PR) em um exercício (toast celebratório na sala!) |
| `party.member_finished` | Amigo finalizou o treino (com volume, séries e duração finais) |
| `party.host_transferred` | Host saiu e liderança passou para o próximo membro mais antigo |
| `party.completed` | Todos finalizaram (ou sala encerrou) — exibe resumo da Party |
| `ack` / `error` | Confirmação ou erro de validação para mensagens enviadas pelo cliente |

### 4.3 Entrega de Convites para Amigos

Como o amigo ainda não está conectado no WS da sala quando é convidado:

- **MVP (Fase 2–3):**
  1. **WebSocket leve de eventos do usuário (`/ws/me?ticket=...`)** conectado enquanto o app está em foreground → exibe um banner/toast instantâneo *"João convidou você para uma Party de treino"* com botões **Aceitar / Recusar**.
  2. **Fallback HTTP** ao focar `HomeScreen` ou `WeekScreen` (`GET /me/parties/invites/pending`) → garante que mesmo se o app estava fechado, o convite aparece imediatamente ao abrir.
  3. **QR Code / Código curto (`fitcha://party?code=XXXXXX`)** no lobby → ideal para amigos lado a lado na academia.
- **Pós-MVP (Fase 6):** Push Notifications remotas via **Expo Push API** (requer tabela `tb_user_push_tokens` + job Asynq + configuração FCM/APNs).

---

## 5. Arquitetura no Backend (`backend/`)

Seguindo rigorosamente o fluxo DDD definido em `AGENTS.md` (`routes -> controllers -> services -> repositories -> models`):

### Nova dependência Go
- `github.com/coder/websocket` (recomendada: leve, suporte nativo a `context.Context`, sem código legado) ou `github.com/gorilla/websocket`.
- Promover `github.com/redis/go-redis/v9` (já presente como indireta no `go.mod` via `asynq`) para dependência direta.

### Estrutura de arquivos proposta

```text
backend/
├── pkg/
│   ├── realtime/
│   │   ├── hub.go                 # Gerencia salas (rooms), conexões por usuário e broadcast
│   │   ├── client.go              # Read/Write pumps, ping/pong keepalive, timeouts
│   │   ├── protocol.go            # Envelope WS, constantes de eventos
│   │   └── ticket.go              # Emissão/consumo de ws-ticket one-time no Redis
│   └── db/migrations/
│       ├── 000017_create_workout_parties.up.sql
│       └── 000017_create_workout_parties.down.sql
└── internal/
    ├── models/
    │   ├── workoutParty.go        # WorkoutParty, WorkoutPartyMember, WorkoutPartyInvite
    ├── repositories/
    │   ├── party.repository.go    # IPartyRepository + implementação GORM
    │   └── partyLive.repository.go# IPartyLiveStore (Redis) para estado em andamento
    ├── dtos/party/
    │   ├── createParty.dto.go
    │   ├── inviteFriends.dto.go
    │   ├── joinParty.dto.go
    │   ├── finishPartyWorkout.dto.go
    │   └── partyResponse.dto.go   # Mappers FromPartyModel / Snapshot DTOs
    ├── services/
    │   ├── party.errors.go        # Erros de domínio centralizados
    │   ├── party.service.go       # Regras de negócio, transações, coordenação com FriendRepo & HistoryService
    │   └── party.live.go          # Processamento de eventos WS (set_logged, exercise_selected, etc.)
    ├── controllers/
    │   ├── party.controller.go    # Handlers HTTP REST
    │   └── partyWs.controller.go  # Upgrade HTTP -> WS, delega eventos ao PartyService
    ├── routes/
    │   └── party.route.go         # Registra /me/ws-ticket, /me/parties/* e /ws/*
    └── jobs/ & workers/
        └── partyCleanup.worker.go # Task periódica no Asynq para expirar salas abandonadas
```

### Detalhe importante de infra/produção
- Verificar no proxy reverso (Nginx/Traefik/Cloudflare/Caddy em frente ao `docker-compose.prod.yml`) o suporte a headers `Upgrade: websocket` e `Connection: Upgrade`, além de `proxy_read_timeout` compatível com heartbeat de **25–30s**.
- Para 1 instância da API, o `Hub` em memória + snapshot no Redis já atende com folga. Quando escalar para múltiplas réplicas da API, basta plugar **Redis Pub/Sub** dentro de `pkg/realtime/hub.go` sem alterar services ou controllers.

---

## 6. Arquitetura no Frontend (`frontend/`)

> **Compatibilidade OTA:** Como React Native e Web já possuem a API global `WebSocket`, toda a implementação do MVP vive em `frontend/src/**` — **100% compatível com OTA (`expo-updates`)**, sem necessidade de novo build nativo.

Seguindo o padrão fractal de `AGENTS.md`, `useTheme()` (Light/Dark), i18n simultâneo (`pt-BR.ts`, `en-US.ts`, `es-ES.ts`) e responsividade com `useWindowDimensions()`:

### Novos serviços e contexto

```text
frontend/src/
├── dtos/
│   └── Party.ts                     # Tipos de Party, Member, Invite, LiveState, Eventos WS
├── services/
│   ├── party.ts                     # Chamadas HTTP REST (axiosApp)
│   └── partySocket.ts               # Cliente WS com reconexão exponencial, heartbeat, fila de retry e AppState
├── contexts/
│   └── PartyContext/
│       ├── index.tsx                # Provider global: party ativa, convites pendentes, conexão WS, ações
│       └── types.ts
```

### Telas e componentes (padrão fractal)

```text
frontend/src/
├── components/
│   └── PartyInviteBanner/           # Banner global ou no topo de Home/Week para convite pendente ou party ativa
│       ├── index.tsx
│       └── types.ts
├── screens/
│   ├── Week/
│   │   └── components/
│   │       └── PartyEntryCard/      # Botão/card no topo da lista de treinos ("Criar Party" / "Entrar com código" / "Voltar para Party")
│   │           ├── index.tsx
│   │           └── types.ts
│   ├── PartyLobby/                  # Sala de espera antes de começar o treino
│   │   ├── index.tsx
│   │   ├── types.ts
│   │   ├── helpers.ts
│   │   ├── hooks/
│   │   │   └── usePartyLobby.ts
│   │   └── components/
│   │       ├── InviteFriendsModal/  # Busca paginada backend-side (debounce + requestIdRef) na lista de amigos
│   │       ├── PartyCodeModal/      # Exibe código curto + QR Code copiável/escaneável
│   │       ├── PartyMemberList/     # Lista de membros conectados e status online
│   │       └── WorkoutPickerModal/  # Exclusivo do host: escolher/trocar a ficha espelhada da Party no lobby
│   ├── PartySummary/                # Resumo pós-treino da Party (ranking amigável de volume, séries, tempo e PRs)
│   │   ├── index.tsx
│   │   ├── types.ts
│   │   └── helpers.ts
│   └── Workout/
│       └── components/
│           ├── PartyMemberSwitcher/ # Switch horizontal acima dos exercícios (Você + amigos com avatar/progresso/status)
│           │   ├── index.tsx
│           │   ├── types.ts
│           │   └── helpers.ts
│           └── FriendLiveWorkoutView/ # Visualização read-only ao vivo do exercício/séries do amigo selecionado
│               ├── index.tsx
│               ├── types.ts
│               └── helpers.ts
```

### Alterações cirúrgicas em telas existentes

1. **`frontend/src/screens/Week/index.tsx`:**
   - Adicionar `PartyEntryCard` no topo do `listHeader` (acima ou junto às ações de "Nova ficha" e "Criar com IA"), mostrando:
     - Estado padrão: botão **Party de treino** (abre opções: *Criar Party* ou *Entrar com código/QR*).
     - Com convite pendente: badge com quantidade + atalho direto para aceitar.
     - Com Party ativa: destaque para retornar ao lobby ou treino em andamento.
2. **`frontend/src/screens/Workout/index.tsx` e `useWorkoutScreen.tsx`:**
   - Receber `partyId?: string` nos parâmetros da rota `Workout` em `router/types.ts`.
   - Renderizar `PartyMemberSwitcher` **logo abaixo do `WorkoutHeader` e acima da barra de exercícios** quando `partyId` estiver ativo.
   - Manter `viewingUserId` (padrão = usuário logado).
   - Quando `viewingUserId === user.id`: renderiza o `WorkoutExerciseCard` editável normalmente; a cada `toggleConfirmDraftField`, `handleDurationAction`, troca de exercício ou edição de máquinas temporárias, emite o evento correspondente via `PartyContext`.
   - Quando `viewingUserId !== user.id`: renderiza a barra de exercícios do amigo + `FriendLiveWorkoutView` (read-only, com badge "Ao vivo" / "Offline" / "Finalizou" e botão rápido para voltar ao próprio treino).
   - Ao finalizar o treino dentro de uma Party, chama `POST /me/parties/:id/finish` (em vez de apenas `POST /me/history`) para manter atomicidade entre histórico oficial e estado da sala.
3. **`frontend/src/screens/Home/index.tsx`:**
   - Exibir `PartyInviteBanner` caso exista convite pendente ou Party ativa para retomada rápida.

---

## 7. Roadmap de Implementação por Fases

### Fase 0 — Alinhamento Rápido (Pré-desenvolvimento)
- [x] Modo de ficha definido: **sempre espelho da ficha escolhida pelo host** (convidado não escolhe ficha própria).
- [ ] Confirmar limite de membros por sala (sugestão: `6`).
- [ ] Validar configuração de WebSocket no proxy reverso do ambiente de produção.

---

### Fase 1 — Backend: Domínio, Persistência e REST (Sem WS ainda)
**Objetivo:** Toda a gestão do ciclo de vida da Party funcionando via HTTP, com regras de negócio testadas.

- [ ] Criar migration `000017_create_workout_parties.{up,down}.sql`.
- [ ] Criar models `WorkoutParty`, `WorkoutPartyMember`, `WorkoutPartyInvite`.
- [ ] Implementar `IPartyRepository` e `PartyRepository` (GORM).
- [ ] Implementar `PartyService` + `party.errors.go`:
  - Criar sala (validando que não há outra party ativa do usuário, que o `workoutId` pertence ao host e gerando o `exercises_snapshot` da ficha).
  - Convidar amigos (validando amizade via `IFriendRepository`, evitando duplicatas, aplicando TTL).
  - Listar convites pendentes / recusar convite.
  - Entrar via convite ou via código/QR (validando amizade com o host e `max_members`, retornando o plano espelhado com último peso/PR individual de cada máquina de catálogo).
  - Trocar ficha da Party no lobby (somente host, atualizando o `exercises_snapshot`).
  - Iniciar treino (`lobby` -> `active`, somente host).
  - Finalizar treino (transação resolvendo máquinas de catálogo e espelhando eventual máquina customizada do host que o convidado tenha executado -> chamando `HistoryService.CreateWorkout` -> atualizando resumo do membro -> concluindo Party se todos finalizaram).
  - Sair da sala (transferência automática de host se o host sair; cancelamento se ficar vazia).
- [ ] Criar DTOs em `internal/dtos/party/`, `PartyController` e `RegisterPartyRoutes`.
- [ ] Escrever testes unitários em `party.service_test.go` cobrindo permissões, amizade, concorrência de entrada, transferência de host e finalização.
- [ ] Validar: `cd backend && go test ./... && go build ./...`.

---

### Fase 2 — Backend: Real-Time (WebSocket Hub + Tickets + Redis Live State)
**Objetivo:** Sincronização em tempo real confiável e resiliente a quedas de conexão.

- [ ] Adicionar dependência WebSocket (`github.com/coder/websocket`) e cliente Redis direto (`go-redis/v9`).
- [ ] Implementar `pkg/realtime/` (`Hub`, `Client`, `protocol.go`, `ticket.go`).
- [ ] Implementar `IPartyLiveStore` (Redis) para salvar e ler snapshot vivo dos membros com TTL.
- [ ] Implementar endpoint `POST /me/ws-ticket` e rota WS `/ws/parties/:partyId` (+ canal leve `/ws/me` para entrega instantânea de convites).
- [ ] Integrar `PartyService` com `Hub`:
  - Mutações HTTP (`join`, `leave`, `start`, `finish`, `invite`) disparam broadcasts automáticos.
  - Mensagens WS (`workout.sync_plan`, `workout.exercise_selected`, `workout.set_logged`, `workout.set_unconfirmed`, `workout.duration_logged`, `workout.rest_timer_updated`) validam payload, atualizam Redis e fazem broadcast com ACK.
  - Ao conectar/reconectar, servidor envia `party.snapshot` completo e emite `party.member_presence` (`online: true/false`).
- [ ] Adicionar job periódico no `worker` (Asynq) para expirar lobbies e parties abandonadas.
- [ ] Testes de integração do Hub e fluxo WS (reconexão, snapshot, broadcast entre 2 clientes).

---

### Fase 3 — Frontend: Fundação Real-Time, Entrada em `WeekScreen` e `PartyLobby`
**Objetivo:** Usuários conseguem criar Party, convidar amigos, aceitar convites e aguardar juntos no lobby até o início.

- [ ] Criar tipos (`dtos/Party.ts`), serviço HTTP (`services/party.ts`) e cliente WS (`services/partySocket.ts`) com:
  - Reconexão com backoff exponencial (1s, 2s, 4s, 8s, max 15s).
  - Heartbeat (`ping`/`pong`) a cada 25s.
  - Listener de `AppState` (`background` -> `active`) para reconectar e pedir snapshot fresco imediatamente.
- [ ] Criar `PartyContext` envolvendo o `AppNavigator` autenticado.
- [ ] Adicionar rotas `PartyLobby` e `PartySummary` em `frontend/src/router/`.
- [ ] Adicionar `PartyEntryCard` no topo da `WeekScreen` (lista de treinos disponíveis) e `PartyInviteBanner` na `HomeScreen`.
- [ ] Implementar `PartyLobby`:
  - Exibir participantes conectados em tempo real com `UserAvatar` e ficha selecionada.
  - `InviteFriendsModal` com busca server-side (reaproveitando `GET /me/friends?q=...` com debounce + `requestIdRef`).
  - `PartyCodeModal` com código curto + QR Code (`react-native-qrcode-svg`) + scanner (`expo-camera`) para entrar.
  - `WorkoutPickerModal` para escolher ficha.
  - Botão **Começar treino** (habilitado para o host; ao disparar `party.started`, todos navegam juntos para a `WorkoutScreen`).
- [ ] Adicionar todas as chaves de tradução em `pt-BR.ts`, `en-US.ts` e `es-ES.ts`.
- [ ] Validar: `cd frontend && npx tsc --noEmit && npm run lint`.

---

### Fase 4 — Frontend: Treino em Party & Switch de Amigos na `WorkoutScreen`
**Objetivo:** Experiência principal de treinar em conjunto e alternar para acompanhar os amigos em tempo real.

- [ ] Adaptar `useWorkoutScreen.tsx` e `activeWorkout.ts` para suportar `partyId`:
  - Carregar os exercícios a partir do `exercises_snapshot` da Party (com último peso/PR individuais resolvidos por `catalogMachineId`).
  - Emitir `workout.exercise_selected` ao mudar exercício.
  - Emitir `workout.set_logged` / `workout.set_unconfirmed` ao confirmar/desmarcar séries (incluindo flag de PR quando `WorkoutPrCelebration` disparar).
  - Emitir `workout.duration_logged` ao concluir exercício por tempo.
  - Finalizar via `POST /me/parties/:id/finish` (garantindo que o histórico oficial é salvo e o resumo do membro é publicado).
- [ ] Criar `PartyMemberSwitcher` acima dos exercícios na `WorkoutScreen`:
  - Chips horizontais com `UserAvatar`, primeiro nome, indicador de conexão (online/offline/finalizou) e progresso (ex.: `3/6`).
  - Feedback visual claro de qual treino está selecionado (próprio vs. amigo).
- [ ] Criar `FriendLiveWorkoutView` (modo espectador read-only):
  - Faixa de contexto no topo ("Vendo treino de João • Ao vivo" + botão "Voltar para meu treino").
  - Pílulas de exercícios do amigo (permitindo ver o exercício atual dele ou navegar pelos demais).
  - Card do exercício exibindo séries registradas (peso × reps ou duração), volume total e status de descanso/conclusão.
  - Toast sutil quando um amigo bate PR ou finaliza o treino.
- [ ] Validar Light/Dark mode e layout Mobile + Web.

---

### Fase 5 — Resumo da Party, Resiliência & Polimento
**Objetivo:** Fechar todos os edge cases de uso real em academia (4G instável, tela bloqueada, saídas parciais).

- [ ] Implementar tela/modal `PartySummary` ao finalizar treino em Party (mostra seu resumo + status/comparativo em tempo real dos amigos conforme vão terminando).
- [ ] Garantir fila local de sincronização caso o usuário confirme séries durante queda momentânea de sinal (ao reconectar, reenvia o estado completo via `workout.sync_plan` + séries confirmadas).
- [ ] Tratamento de conflito caso o usuário já tenha uma `activeWorkoutSession` solo salva localmente ao tentar entrar em uma Party (modal perguntando se deseja retomar/descartar a sessão solo).
- [ ] Suporte completo a Deep Link `fitcha://party?code=...` ao abrir o app.
- [ ] Revisão completa de testes backend, typecheck/lint frontend e testes manuais em 2 aparelhos reais simultâneos.

---

### Fase 6 — Evoluções Futuras (Pós-MVP)
- [ ] **Push Notifications remotas (Expo Push API):** notificar amigo mesmo com app fechado quando receber convite de Party (requer `tb_user_push_tokens` + worker Asynq + credenciais FCM/APNs).
- [ ] **Reações rápidas ao vivo:** enviar um "🔥" ou "💪" quando um amigo confirmar uma série pesada ou bater PR.
- [ ] **"Fazer este exercício agora":** botão na visão do amigo para adicionar o exercício de catálogo dele como máquina temporária no seu treino atual.
- [ ] **Histórico de Parties:** registrar com quais amigos você treinou naquele dia no resumo do histórico/perfil do amigo.

---

## 8. Riscos Técnicos, Edge Cases e Mitigações

| Cenário / Risco | Impacto | Mitigação planejada |
| :--- | :--- | :--- |
| **App vai para background entre séries (iOS/Android fecha socket)** | Usuário parece ter saído ou perde atualizações dos amigos | Separar *presença* (`online: false`) de *saída* (`leave`). Ao voltar para foreground (`AppState`), reconectar WS, receber `party.snapshot` e reenviar rascunho local se houver delta. |
| **Host fecha o app ou sai da Party** | Sala ficaria travada sem conseguir iniciar/encerrar | Se sair explicitamente (`leave`), transferir `host_user_id` para o próximo membro ativo mais antigo e emitir `party.host_transferred`. Se todos saírem, cancelar sala. |
| **Duplo clique em "Finalizar treino"** | Duplicação de entradas em `tb_history_entries` | Lock/verificação transacional no backend (`member.status == finished` retorna idempotente o resumo já salvo) + botão desabilitado durante envio no front. |
| **Convidado usa máquina customizada que o amigo não tem** | Erro de lookup de máquina ao visualizar treino do amigo | O snapshot vivo no Redis carrega `name`, `categoryKey`, `trackingType`, `requiresWeight` e `photo` da máquina já resolvidos — o espectador não depende de ter aquela máquina na própria conta. |
| **Reverse proxy derruba conexão WS ociosa (60s timeout)** | Desconexões frequentes sem motivo aparente | Heartbeat `ping`/`pong` a cada 25s + configuração explícita de `Upgrade`/`Connection` e timeout no proxy. |
| **Usuário tenta entrar em Party já estando em treino solo** | Perda acidental do treino em andamento | Verificar `getActiveWorkoutSession()` antes de criar/entrar em Party e exibir modal de confirmação claro. |
| **Salas abandonadas acumulando no banco/Redis** | Usuário fica "preso" em uma Party antiga | TTL de 6h no Redis + `expires_at` no Postgres + worker periódico no Asynq para finalizar/cancelar salas expiradas automaticamente. |

---

## 9. Critérios de Validação (Definition of Done)

Antes de considerar a feature pronta para merge/release:

- **Backend:** `cd backend && go test ./...` e `go build ./...` passando sem erros; testes cobrindo criação, convites (somente amigos), entrada, desconexão/reconexão com snapshot, transferência de host e finalização idempotente.
- **Frontend:** `cd frontend && npx tsc --noEmit` e `npm run lint` sem erros ou warnings novos.
- **Multi-dispositivo (E2E manual):**
  - 2 usuários amigos criam Party, convidam, entram, iniciam treino juntos.
  - Alternam no switch acima do exercício, confirmam séries (peso × reps e duração) e verificam atualização ao vivo em < 500ms.
  - Simulam bloqueio de tela / perda de internet em 1 aparelho e validam reconexão automática sem perder séries.
  - Finalizam em momentos diferentes e confirmam que o histórico oficial de ambos foi salvo corretamente em `Home`/`MachineDetail`.
- **UI & i18n:** Verificado em **Light e Dark mode**, em **Mobile e Web**, e traduzido em **`pt-BR`**, **`en-US`** e **`es-ES`**.
