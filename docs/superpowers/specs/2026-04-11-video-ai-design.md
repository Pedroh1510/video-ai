# VideoAI — Especificação de Design

**Data:** 2026-04-11
**Status:** Aprovado

---

## Visão Geral

Aplicação para processamento retrospectivo de vídeos com detecção e rastreamento de objetos e pessoas. O usuário faz upload de vídeos, o sistema processa em background com YOLOv8, e o resultado é visualizável via player com bounding boxes sobrepostos e painel lateral de eventos de detecção.

**Caso de uso principal:** análise forense/retrospectiva de gravações já realizadas.

---

## Requisitos Funcionais

- Upload de vídeos pelo frontend
- Processamento em fila/background (usuário pode fechar o browser e retornar)
- Detecção de 80 classes do COCO dataset via YOLOv8 com ByteTrack
- Rastreamento individual por `track_id` — distingue múltiplas instâncias da mesma classe em cena simultaneamente
- Registro de eventos `enter` (objeto aparece) e `exit` (objeto desaparece após N frames ausente)
- Player de vídeo com bounding boxes sobrepostos em tempo real
- Sidebar lateral com lista de todos os eventos, filtráveis por classe
- Clique em evento na sidebar salta o player para o timestamp correspondente
- Marcadores na timeline do player indicando momentos de detecção
- Dados persistidos por 7 dias e deletados automaticamente após expiração
- Sem autenticação — acesso aberto, uso local/individual

---

## Requisitos Técnicos

- Roda em container Docker via `docker-compose`
- Processamento exclusivamente via CPU (Python 3.11)
- API REST documentada via Swagger UI (`/docs`)
- Frontend React servido pelo próprio backend FastAPI
- Sem autenticação

---

## Arquitetura

### Stack

| Camada | Tecnologia |
|--------|-----------|
| Backend | FastAPI (Python 3.11) |
| Worker | Celery + YOLOv8 (Ultralytics) com ByteTrack |
| Broker / Cache de progresso | Redis 7 |
| Banco de dados | SQLite (via SQLAlchemy) |
| Frontend | React + Vite (SPA compilada para estático) |
| Documentação API | Swagger UI (FastAPI automático) |

### Containers (docker-compose)

```
video-ai-app   → FastAPI + Celery worker + Celery beat (supervisord)
video-ai-redis → Redis 7 Alpine
```

Apenas 2 serviços. O frontend compilado é servido como arquivos estáticos pelo FastAPI.

### Variáveis de Ambiente

| Variável | Padrão | Descrição |
|----------|--------|-----------|
| `REDIS_URL` | `redis://redis:6379` | URL do Redis |
| `DATABASE_URL` | `sqlite:////data/db.sqlite3` | Caminho do banco |
| `DATA_DIR` | `/data` | Volume para uploads e processados |
| `YOLO_MODEL` | `yolov8n.pt` | Modelo YOLO (nano = mais rápido em CPU) |
| `MIN_CONFIDENCE` | `0.5` | Confiança mínima para registrar detecção |
| `EXIT_FRAMES` | `30` | Frames sem detecção para considerar exit |
| `TTL_DAYS` | `7` | Dias até expiração dos dados |

### Armazenamento em Disco

```
/data/
  uploads/      → vídeos originais (mantidos até TTL)
  db.sqlite3    → banco de dados SQLite
```

Todos os metadados de detecção ficam no banco. Não há arquivos auxiliares externos por vídeo.

---

## Modelo de Dados (SQLite)

```sql
-- Vídeos
videos (
  id TEXT PRIMARY KEY,
  filename TEXT,
  original_path TEXT,
  status TEXT,          -- pending | processing | done | failed
  created_at DATETIME,
  expires_at DATETIME,
  duration_seconds REAL,
  fps REAL
)

-- Jobs de processamento
jobs (
  id TEXT PRIMARY KEY,
  video_id TEXT,
  status TEXT,          -- pending | processing | done | failed
  progress INTEGER,     -- 0-100
  error_message TEXT,
  started_at DATETIME,
  finished_at DATETIME
)

-- Detecções frame a frame (uma linha por objeto por frame)
detections (
  id TEXT PRIMARY KEY,
  video_id TEXT,
  track_id INTEGER,     -- ID único por objeto rastreado (ByteTrack)
  class_name TEXT,
  confidence REAL,
  frame INTEGER,
  timestamp_seconds REAL,
  bbox_x REAL,
  bbox_y REAL,
  bbox_w REAL,
  bbox_h REAL,
  event_type TEXT       -- "enter" | "exit" | NULL (frames intermediários)
)

-- Nota: event_type é preenchido apenas nos frames de transição (objeto aparece
-- ou desaparece). Frames intermediários têm event_type = NULL. Isso serve dois
-- propósitos: o overlay do player consulta todas as linhas de um dado frame para
-- renderizar bboxes; a sidebar consulta WHERE event_type IS NOT NULL para listar
-- os eventos de entrada/saída.
```

---

## API REST

### Vídeos

```
POST   /api/videos/upload              Upload de vídeo, cria job de processamento
GET    /api/videos                     Lista vídeos (id, nome, status, criado_em, expira_em)
GET    /api/videos/{id}                Detalhe do vídeo + metadados do job
DELETE /api/videos/{id}                Remove vídeo e dados associados
```

### Jobs e Detecções

```
GET    /api/videos/{id}/job            Status do job (pending | processing | done | failed)
GET    /api/videos/{id}/detections     Lista detecções (com filtro opcional por class_name)
GET    /api/videos/{id}/status/stream  SSE — atualizações de progresso em tempo real
```

### Configuração

```
GET    /api/config                     Retorna configurações atuais
PATCH  /api/config                     Atualiza configurações (confiança, exit_frames, etc.)
```

### Sistema

```
GET    /api/health                     Healthcheck
GET    /docs                           Swagger UI
```

### Payload de Detecção

```json
{
  "id": "uuid",
  "video_id": "uuid",
  "track_id": 3,
  "class_name": "person",
  "confidence": 0.94,
  "frame": 312,
  "timestamp_seconds": 10.4,
  "bbox": { "x": 120, "y": 45, "w": 80, "h": 160 },
  "event_type": "enter"
}
```

---

## Pipeline de Processamento (Celery Task)

```
1. Recebe video_id da fila
2. Marca job como processing, registra started_at
3. Abre vídeo com OpenCV
4. Para cada frame:
   a. model.track(frame, persist=True) → detecções com track_id (ByteTrack)
   b. Filtra por MIN_CONFIDENCE
   c. Para cada track_id novo na cena → registra evento enter
   d. Para cada track_id ausente por EXIT_FRAMES frames → registra evento exit
   e. Salva bbox + confiança no SQLite
   f. Atualiza progresso no Redis (para SSE)
5. Marca job como done, registra finished_at
```

**Rastreamento multi-objeto:** ByteTrack (nativo do Ultralytics) atribui `track_id` único e persistente por objeto, incluindo múltiplas instâncias da mesma classe simultâneas (ex: 3 pessoas em cena = track_ids 1, 2, 3 independentes). Usa filtro de Kalman para manter rastreamento durante oclusões parciais.

---

## Limpeza Automática (TTL)

Task Celery periódica via `celery beat`, executada diariamente:

```
1. Busca todos os vídeos com expires_at < now()
2. Deleta arquivos de /data/uploads/ e /data/processed/
3. Deleta registros de detections, jobs, videos do banco
```

---

## Frontend

### Telas

**Home — Lista de Vídeos**
- Tabela/lista com nome, status (concluído / processando / aguardando / falhou), número de detecções, duração, data de expiração
- Botão de upload (modal com drag-and-drop)
- Indicador de progresso para vídeos em processamento (via SSE)
- Botão de acesso ao player e botão de delete por vídeo

**Player — Revisão de Detecções**
- Vídeo ocupa a maior parte da tela (lado esquerdo)
- Bounding boxes sobrepostos no frame atual, coloridos por classe
- Label com nome da classe e confiança sobre cada bbox
- Timeline com marcadores clicáveis nos timestamps de detecção
- Sidebar lateral direita:
  - Filtro por classe (chips clicáveis)
  - Lista scrollável de eventos: `timestamp · class_name · enter/exit · confiança`
  - Clique em evento salta o player para aquele momento
  - Evento atual destacado na sidebar conforme posição do player

### Tecnologia

- React + Vite + TypeScript
- Biblioteca de player: `video.js` (suporte a controles customizados e seek programático)
- Canvas overlay para bounding boxes (renderizado via `requestAnimationFrame`)
- SSE via `EventSource` API para progresso de processamento

---

## Estrutura de Arquivos

```
video-ai/
  docker-compose.yml
  Dockerfile
  .env.example
  backend/
    main.py
    config.py
    models.py
    api/
      videos.py
      config.py
      health.py
    worker/
      tasks.py
      tracker.py
      cleanup.py
    static/          ← build do React (copiado no Dockerfile)
  frontend/
    src/
      pages/
        Home.tsx
        Player.tsx
      components/
        VideoPlayer.tsx       ← video.js + canvas overlay de bboxes
        DetectionSidebar.tsx  ← lista de eventos + filtro por classe
        UploadModal.tsx       ← drag-and-drop + progresso de upload
```

---

## Dockerfile (multi-stage)

```dockerfile
# Stage 1: Build do frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Backend Python
FROM python:3.11-slim
WORKDIR /app
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY --from=frontend-builder /app/frontend/dist ./static
COPY supervisord.conf ./
EXPOSE 8000
CMD ["supervisord", "-c", "supervisord.conf"]
```

`supervisord` gerencia FastAPI (uvicorn), Celery worker e Celery beat no mesmo container.
