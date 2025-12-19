# Pair Programming (FastAPI + WebSockets + Postgres)

This repo implements the following:

- Create/join rooms (no authentication)
- Real-time code sync via WebSockets (last-write-wins)
- Mocke AI autocomplete called after 0.6s of idleness
- Room state persisted in Postgres
- Clean backend structure (routers/services/models)

## Repo structure

- `backend/` – FastAPI app
- `frontend/` – minimal React + TypeScript + Redux Toolkit UI
- `docker-compose.yml` – Postgres + backend

## Quick start (Docker Compose)

### 1) Clone the repository
```bash
git clone https://github.com/VinatG/pair_programming_app.git
cd pair_programming_app
```
### 2) Start Postgres + Backend

```bash
docker compose up --build
```

Backend will be on:

- API: `http://localhost:8000`
- Swagger: `http://localhost:8000/docs`

### 3) Start the frontend (In another terminal)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Frontend will be on:
- `http://localhost:5173`

## API / WebSocket

### Create room

```bash
curl -X POST http://localhost:8000/rooms
```

Response:

```json
{ "roomId": "..." }
```

### Mock autocomplete

```bash
curl -X POST http://localhost:8000/autocomplete \
  -H "Content-Type: application/json" \
  -d '{ "code": "import numpy" }'
```

Response:

```json
{ "suggestion": " as np" }
```

## Design choices

- **Sync model:** last-write-wins; simple and reliable for a prototype.
- **State storage:** in-memory cache per room for fast sync + Postgres persistence on each update.
- **No authentication:** 

## Future Work

- CRDT for conflict-free concurrent editing
- Rate limiting & batching DB writes (e.g., debounce persistence)
- Adding Presence (user list), cursors, selections
- Tests (unit tests for services + websocket integration tests)
- Smarter autocomplete

## Limitations

- Last-write-wins means simultaneous edits can overwrite each other.
- Autocomplete is intentionally mocked and rule-based.
