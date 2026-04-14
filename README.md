# VideoAI

Plataforma de análise de vídeo com detecção automática de objetos e pessoas usando YOLO. Faz upload de vídeos, processa em background e exibe as detecções sobre o player com navegação por eventos.

## O que faz

- **Upload de vídeos** via interface web (drag-and-drop ou seleção de arquivo)
- **Detecção de objetos e pessoas** com rastreamento frame a frame (YOLOv8)
- **Eventos de entrada/saída de cena** — registra quando cada objeto aparece e desaparece
- **Player com overlay** — exibe bounding boxes sobre o vídeo em tempo real
- **Sidebar de detecções** — lista de eventos com filtro por tipo de objeto e atalho para o momento exato no vídeo
- **Progresso em tempo real** via SSE (Server-Sent Events)
- **API REST documentada** — Swagger disponível em `/docs`
- **Configuração via UI** — ajuste de confiança mínima e janela de saída de cena

## Stack

| Camada | Tecnologia |
|--------|------------|
| Frontend | React + TypeScript + Vite |
| Backend | FastAPI (Python 3.11) |
| Processamento | Celery + Redis |
| Detecção | YOLOv8 (Ultralytics) + OpenCV |
| Banco de dados | SQLite |
| Servidor | Uvicorn + Supervisord |
| Container | Docker + Docker Compose |

---

## Executar com Docker (recomendado)

### Pré-requisitos

- Docker >= 24
- Docker Compose >= 2.20

### Subir a aplicação

```bash
docker compose up --build
```

Acesse em: `http://localhost:8000`

A API Swagger fica em: `http://localhost:8000/docs`

### Parar

```bash
docker compose down
```

Para remover também os volumes com os dados:

```bash
docker compose down -v
```

---

## Executar em desenvolvimento local

### Pré-requisitos

- Python 3.11
- Node.js 20+
- Redis rodando localmente

### Backend

```bash
# Instalar dependências Python
pip install -r backend/requirements.txt

# Variáveis de ambiente (opcional — os defaults funcionam localmente)
export REDIS_URL=redis://localhost:6379
export DATABASE_URL=sqlite:////tmp/video-ai.db
export DATA_DIR=/tmp/video-ai-data

# Iniciar o servidor FastAPI
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

Em outro terminal, iniciar o worker Celery:

```bash
celery -A backend.worker.celery_app.celery worker --loglevel=info --concurrency=1
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Acesse em: `http://localhost:5173`

---

## Variáveis de ambiente

| Variável | Default | Descrição |
|----------|---------|-----------|
| `REDIS_URL` | `redis://redis:6379` | URL de conexão com o Redis |
| `DATABASE_URL` | `sqlite:////data/db.sqlite3` | URL do banco de dados |
| `DATA_DIR` | `/data` | Diretório para uploads e dados |
| `YOLO_MODEL` | `yolov8n.pt` | Modelo YOLO a usar (`n`, `s`, `m`, `l`, `x`) |
| `MIN_CONFIDENCE` | `0.5` | Confiança mínima para aceitar uma detecção (0–1) |
| `EXIT_FRAMES` | `30` | Frames sem detecção para considerar que o objeto saiu de cena |
| `TTL_DAYS` | `7` | Dias até os vídeos expirarem |

### Modelos YOLO disponíveis

| Modelo | Velocidade | Precisão | Indicado para |
|--------|------------|----------|---------------|
| `yolov8n.pt` | Mais rápido | Menor | CPU / testes |
| `yolov8s.pt` | Rápido | Médio | CPU com boa performance |
| `yolov8m.pt` | Médio | Bom | GPU recomendada |
| `yolov8l.pt` | Lento | Alto | GPU |
| `yolov8x.pt` | Mais lento | Máximo | GPU com VRAM |

---

## Rodar com GPU (NVIDIA)

Substitua o serviço `app` no `docker-compose.yml`:

```yaml
services:
  app:
    build: .
    runtime: nvidia
    environment:
      - NVIDIA_VISIBLE_DEVICES=all
      - YOLO_MODEL=yolov8m.pt
      # ... demais variáveis
```

Requisito: [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/install-guide.html) instalado no host.

---

## API endpoints

| Método | Rota | Descrição |
|--------|------|-----------|
| `POST` | `/api/videos/upload` | Upload de vídeo (multipart) |
| `GET` | `/api/videos` | Lista todos os vídeos |
| `GET` | `/api/videos/{id}` | Detalhes de um vídeo |
| `DELETE` | `/api/videos/{id}` | Remove vídeo e detecções |
| `GET` | `/api/videos/{id}/stream` | Stream do arquivo de vídeo |
| `GET` | `/api/videos/{id}/status/stream` | Progresso do processamento (SSE) |
| `GET` | `/api/videos/{id}/job` | Status do job de processamento |
| `GET` | `/api/videos/{id}/detections` | Lista detecções (filtros: `class_name`, `frame`, `all_frames`) |
| `GET` | `/api/config` | Configuração atual |
| `PATCH` | `/api/config` | Atualiza `min_confidence` e/ou `exit_frames` |
| `GET` | `/api/health` | Health check |

Documentação interativa completa: `http://localhost:8000/docs`

---

## Testes

### Frontend

```bash
cd frontend
npm run test          # modo watch
npm run test -- --run # execução única
```

### Backend

```bash
python -m pytest tests/
```

### Lint e build

```bash
# Frontend
cd frontend
npm run lint
npm run build

# Docker
docker build -t video-ai .
```

---

## Arquitetura

```
browser
  └── React SPA (Vite)
        └── FastAPI (Uvicorn :8000)
              ├── POST /api/videos/upload  → salva arquivo + cria Job
              ├── GET  /api/videos/*/status/stream  → SSE (Redis pub)
              ├── GET  /api/videos/*/detections  → SQLite
              └── Celery Worker
                    └── YOLO track() frame a frame
                          └── TrackerState (entrada/saída)
                                └── Detection rows → SQLite
```

Os três processos (Uvicorn, Celery worker, Celery beat) são gerenciados pelo Supervisord dentro do container.
