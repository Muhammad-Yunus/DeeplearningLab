<div align="center">

<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 32 32" fill="none" aria-label="Deep Learning Lab Logo">
  <rect width="32" height="32" rx="8" fill="#139B8F" fill-opacity="0.12" stroke="#139B8F" stroke-width="1.5"/>
  <path d="M12.5 6.5h7M14 6.5v4.6l-5.4 9.7A2.4 2.4 0 0 0 10.7 24.5h10.6a2.4 2.4 0 0 0 2.1-3.7L18 11.1V6.5" stroke="#139B8F" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="16" cy="16" r="1.7" fill="#139B8F"/>
  <circle cx="12.5" cy="20.5" r="1.4" fill="#139B8F"/>
  <circle cx="19.5" cy="20.5" r="1.4" fill="#139B8F"/>
  <path d="M16 16l-3.5 4.5M16 16l3.5 4.5M12.5 20.5h7" stroke="#139B8F" stroke-width="1.3" stroke-linecap="round"/>
</svg>

<h1>Deep Learning Lab</h1>

<p>
  <strong>Visual Computer Vision Neural Network Studio, Real-Time <code>js-pytorch</code> Training Workbench, and One-Click Inference Deployment Platform</strong>
</p>

<p>
  <img src="https://img.shields.io/badge/React-19.0-139B8F?style=for-the-badge&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-7.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-8.3-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/js--pytorch-0.7.2-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white" alt="js-pytorch" />
  <img src="https://img.shields.io/badge/Express-4.21-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/Socket.IO-4.8-010101?style=for-the-badge&logo=socketdotio&logoColor=white" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/PostgreSQL-Drizzle_ORM-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL & Drizzle ORM" />
  <img src="https://img.shields.io/badge/RustFS-S3_Object_Storage-139B8F?style=for-the-badge&logo=amazons3&logoColor=white" alt="RustFS S3" />
  <img src="https://img.shields.io/badge/OpenAPI-Swagger_UI-85EA2D?style=for-the-badge&logo=swagger&logoColor=black" alt="Swagger OpenAPI" />
</p>

</div>

---

## Interface Showcase

<p align="center">
  <img src="docs/01-model-builder.png" alt="Visual Neural Network Architecture Builder" width="100%" />
  <br />
  <sub><strong>Model Studio</strong> — Visual drag-and-wire neural network graph builder with live tensor shape propagation and layer property inspection.</sub>
</p>

<table>
  <tr>
    <td width="33.33%" align="center" valign="top">
      <img src="docs/02-projects-dashboard.png" alt="Projects Dashboard" width="100%" />
      <br />
      <sub><strong>1. Projects Workspace</strong><br />Manage personal &amp; sample CV pipelines (MNIST, CIFAR-10, YOLOv8-Tiny).</sub>
    </td>
    <td width="33.33%" align="center" valign="top">
      <img src="docs/03-datasets-overview.png" alt="Datasets Overview" width="100%" />
      <br />
      <sub><strong>2. Vision Datasets</strong><br />Create classification, detection &amp; segmentation datasets with ingest APIs.</sub>
    </td>
    <td width="33.33%" align="center" valign="top">
      <img src="docs/04-dataset-detail-rustfs.png" alt="Dataset Detail and Bulk RustFS Upload" width="100%" />
      <br />
      <sub><strong>3. Bulk Upload &amp; RustFS Sync</strong><br />Upload thousands of images to RustFS with auto-detect &amp; CSV/JSON label import.</sub>
    </td>
  </tr>
  <tr>
    <td width="33.33%" align="center" valign="top">
      <img src="docs/05-data-preprocessing.png" alt="Data Preprocessing and Split Tab" width="100%" />
      <br />
      <sub><strong>4. Preprocessing &amp; Splits</strong><br />Configure Train/Val/Test ratios, normalization, resizing &amp; augmentations.</sub>
    </td>
    <td width="33.33%" align="center" valign="top">
      <img src="docs/06-training-telemetry.png" alt="Real-Time Training Telemetry" width="100%" />
      <br />
      <sub><strong>5. Live Training Telemetry</strong><br />Stream epoch loss, accuracy, throughput &amp; tensor ops over Socket.IO.</sub>
    </td>
    <td width="33.33%" align="center" valign="top">
      <img src="docs/07-cv-results-matrix.png" alt="Cross-Validation Results and Confusion Matrix" width="100%" />
      <br />
      <sub><strong>6. Evaluation &amp; Confusion Matrix</strong><br />Inspect K-fold CV metrics, per-class F1 scores &amp; multi-run comparisons.</sub>
    </td>
  </tr>
  <tr>
    <td width="33.33%" align="center" valign="top">
      <img src="docs/08-model-export-sdk.png" alt="Model Export and Python SDK" width="100%" />
      <br />
      <sub><strong>7. Artifact Export (.pt / .onnx)</strong><br />Download trained checkpoints &amp; copy PyTorch / ONNX Runtime snippets.</sub>
    </td>
    <td width="33.33%" align="center" valign="top">
      <img src="docs/09-model-deployment.png" alt="Model Deployment Console" width="100%" />
      <br />
      <sub><strong>8. One-Click Model Deployment</strong><br />Publish trained runs as versioned REST inference endpoints with cURL &amp; SDK docs.</sub>
    </td>
    <td width="33.33%" align="center" valign="top">
      <img src="docs/10-api-keys-swagger.png" alt="API Keys and Swagger Integration" width="100%" />
      <br />
      <sub><strong>9. API Keys &amp; OpenAPI Docs</strong><br />Scoped <code>dll_live_*</code> credentials for external ingestion &amp; production inference.</sub>
    </td>
  </tr>
</table>

---

## Project Structure

```text
deep-learning-lab/
├── docs/                          # README screenshots and visual documentation
│   ├── 01-model-builder.png
│   ├── 02-projects-dashboard.png
│   ├── 03-datasets-overview.png
│   ├── 04-dataset-detail-rustfs.png
│   ├── 05-data-preprocessing.png
│   ├── 06-training-telemetry.png
│   ├── 07-cv-results-matrix.png
│   ├── 08-model-export-sdk.png
│   ├── 09-model-deployment.png
│   └── 10-api-keys-swagger.png
├── scripts/
│   └── ingest_simulator.ts        # CLI synthetic vision dataset streaming simulator
├── server/
│   ├── auth.ts                    # JWT session auth, scrypt hashing & X-API-Key guard
│   ├── routes.ts                  # REST API routes (auth, datasets, projects, train, deploy, logs)
│   ├── swagger.ts                 # OpenAPI 3.0 specification served via Swagger UI
│   ├── db/
│   │   ├── index.ts               # PostgreSQL connection pool & idempotent schema bootstrap (dll.*)
│   │   └── schema.ts              # Drizzle ORM schema definitions (users, datasets, projects, runs, etc.)
│   ├── ml/
│   │   ├── exporters.ts           # Model serialization to .pt (state dict) and .onnx graph artifacts
│   │   ├── imageDecoder.ts        # PNG/JPEG/DataURL tensor decoder & resize/normalization pipeline
│   │   └── torchEngine.ts         # js-pytorch autograd training loop, K-fold CV & forward inference
│   └── storage/
│       └── rustfs.ts              # S3-compatible RustFS client (upload, presign, batch delete)
├── shared/
│   └── graphTypes.ts              # Shared TypeScript contracts for layer DAGs, hyperparams & samples
├── src/
│   ├── components/
│   │   ├── AuthScreen.tsx         # Sign-in & registration view with compact flask-neuron logo
│   │   ├── DataTab.tsx            # Dataset binding, split ratio editor & preprocessing inspector
│   │   ├── GlobalViews.tsx        # Projects, Datasets, Bulk RustFS Upload, Deployments, File Browser, Logs & Keys
│   │   ├── HyperParametersTab.tsx # Optimizer, loss, batch size, LR scheduler & K-fold configuration
│   │   ├── InferenceDeployTab.tsx # Batch/Form canvas inference, .pt/.onnx download & endpoint deploy guide
│   │   ├── LayerIcons.tsx         # Custom compact icons for neural network layers & brand mark
│   │   ├── ModelTab.tsx           # Interactive DAG canvas, layer palette & parameter editor
│   │   ├── ResultsTab.tsx         # Confusion matrix heatmap, fold metrics, sample gallery & Markdown export
│   │   ├── Sidebar.tsx            # Collapsible navigation rail & environment switcher
│   │   ├── TopBar.tsx             # Header workspace breadcrumb, theme accent & user session menu
│   │   └── TrainingTab.tsx        # Real-time loss/accuracy telemetry charts & compute resource gauges
│   ├── lib/
│   │   └── api.ts                 # Typed HTTP client & Socket.IO telemetry subscription helper
│   ├── App.tsx                    # Root SPA state coordinator & workspace tab router
│   ├── index.css                  # Tailwind CSS v4 entry & custom design tokens
│   └── main.tsx                   # React 19 client mount
├── .env.example                   # Environment variable template (DB, RustFS, APP_URL)
├── drizzle.config.ts              # Drizzle Kit PostgreSQL migration configuration (schema: dll)
├── index.html                     # HTML entry point & typography setup
├── metadata.json                  # Application metadata manifest
├── package.json                   # Scripts & dependencies
├── server.ts                      # Express + Socket.IO + Swagger + Vite middleware server entrypoint
├── tsconfig.json                  # TypeScript compiler configuration
└── vite.config.ts                 # Vite 8 + React + Tailwind v4 build configuration
```

---

## App System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (React 19 + Vite 8 + Tailwind CSS v4)"]
        UI["Studio UI<br/>(Model Graph · Data · HyperParams · Training · Results · Inference/Deploy)"]
        Canvas["Interactive Test Canvas<br/>(Draw / Upload PNG -> Base64)"]
        WSClient["Socket.IO Client<br/>(JWT Authenticated Room: project:{id})"]
        HTTPClient["Typed Fetch Client<br/>(/api/* + X-API-Key / Bearer)"]
    end

    subgraph Server["Unified Node.js Runtime (server.ts — Port 3000)"]
        Express["Express REST Router (/api/*)<br/>+ Swagger UI (/api-docs)"]
        Auth["Auth & API Key Guard<br/>(JWT Session + SHA-256 dll_live_* Keys)"]
        WSServer["Socket.IO Telemetry Server<br/>(Epoch Metrics & Status Events)"]
        Engine["js-pytorch CV Engine<br/>(Autograd Training · K-Fold CV · Forward Pass)"]
        Exporter["Artifact Exporters<br/>(.pt Checkpoint · .onnx Graph · .md Report)"]
    end

    subgraph DataPlane["Persistence & Object Storage"]
        PG[("PostgreSQL (Schema: dll)<br/>Drizzle ORM + Auto-Bootstrap")]
        RustFS[("RustFS Object Storage<br/>(@aws-sdk/client-s3)")]
    end

    subgraph External["External Pipelines & Edge Clients"]
        Ingest["External Dataset Ingest<br/>(POST /api/v1/ingest/datasets/:id/records)"]
        Predict["Live Inference Consumers<br/>(POST /api/v1/models/:serviceName/predict)"]
    end

    UI --> HTTPClient
    Canvas --> HTTPClient
    UI <--> WSClient
    HTTPClient <--> Express
    WSClient <--> WSServer
    Express --> Auth
    Auth --> Engine
    Engine --> WSServer
    Engine --> Exporter
    Express <--> PG
    Engine <--> PG
    Express <--> RustFS
    Exporter --> RustFS
    Ingest -->|X-API-Key| Express
    Predict -->|X-API-Key / Bearer| Express
```

### Key Architectural Highlights
- **Single-Process Full-Stack Server (`server.ts`)**: Serves the Express REST API, Socket.IO real-time telemetry server, Swagger OpenAPI UI (`/api-docs`), and either Vite dev middleware or compiled `dist/` static assets on port `3000`.
- **Automatic Schema Bootstrap (`server/db/index.ts`)**: Runs an idempotent `ensureDatabaseSchema()` routine on boot to provision the `dll` PostgreSQL schema and all 8 relational tables (`users`, `api_keys`, `datasets`, `dataset_records`, `projects`, `training_runs`, `deployments`, `api_logs`) automatically on fresh databases.
- **Hybrid Storage & Binary Pipeline (`server/storage/rustfs.ts`)**: Stores metadata, labels, metrics, and graph topologies in PostgreSQL while offloading bulk raw images, `.pt` checkpoints, `.onnx` exports, and evaluation reports to S3-compatible RustFS.
- **Native TypeScript Tensor Engine (`server/ml/torchEngine.ts`)**: Parses visual node DAGs from `ModelTab` into executable `js-pytorch` computation layers, runs batched training or K-fold cross-validation, computes confusion matrices & per-class precision/recall/F1, and serves sub-10ms live inference endpoints.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19, TypeScript 7, Vite 8, Tailwind CSS v4 | Component UI, DAG studio, responsive telemetry charts, build pipeline |
| **Icons & Motion** | `lucide-react`, `motion` | Compact UI iconography and smooth workspace transitions |
| **Deep Learning** | `js-pytorch` (`0.7.2`), `pngjs` | Autograd tensor ops, CNN/MLP training, image decoding & inference |
| **Backend & Real-Time** | Express 4, Socket.IO 4.8, `tsx` | REST API, JWT & API key auth, live training event streaming |
| **API Documentation** | `swagger-ui-express` | Interactive OpenAPI 3.0 docs at `/api-docs` and `/api/openapi.json` |
| **Database & ORM** | PostgreSQL (`pg`), Drizzle ORM, Drizzle Kit | Relational persistence across 8 tables in schema `dll` |
| **Object Storage** | RustFS (`@aws-sdk/client-s3`) | S3-compatible storage for image datasets, `.pt`, `.onnx`, and reports |

---

## How to Build

### 1. Prerequisites
- **Node.js** `v20+` (or `v22 LTS`) and `npm` (or `bun`)
- A **PostgreSQL** instance (e.g. local PostgreSQL, Supabase Pooler, or Cloud SQL)
- A **RustFS** (or S3-compatible) bucket endpoint for dataset & model artifact storage

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

```env
APP_URL="http://localhost:3000"

# PostgreSQL (Drizzle ORM — schema: dll)
DB_HOST="your-postgres-host"
DB_PORT="5432"
DB_NAME="postgres"
DB_USER="your-db-user"
DB_PASSWORD="your-db-password"

# RustFS S3-Compatible Storage
RUSTFS_BUCKET="deeplearninglab"
RUSTFS_REGION="us-east-1"
RUSTFS_ENDPOINT="https://your-rustfs-endpoint"
RUSTFS_ACCESS_KEY="your-access-key"
RUSTFS_SECRET_KEY="your-secret-key"
```

### 3. Install Dependencies & Sync Database Schema

```bash
npm install
npm run db:push
```

> **Note:** Even without running `npm run db:push` manually, `server.ts` invokes `ensureDatabaseSchema()` on startup to create the `dll` schema and required tables if they do not exist.

### 4. Type-Check, Build & Run Locally

```bash
# TypeScript static check
npm run lint

# Build production frontend bundle into dist/
npm run build

# Start development server (Express + Socket.IO + Vite HMR/middleware on port 3000)
npm run dev
```

Optional synthetic dataset ingest simulator (streams labeled images into an existing dataset via API key):

```bash
npm run simulate:ingest
```

---

## How to Deploy

### 1. Build for Production

```bash
npm ci
npm run lint
npm run build
```

This compiles the React SPA into `dist/` and copies static assets ready to be served by `server.ts`.

### 2. Start the Production Server

```bash
npm run start
# Equivalent to: NODE_ENV=production tsx server.ts
```

When `NODE_ENV=production`, `server.ts` serves:
- **Frontend SPA**: Static files from `dist/` with SPA fallback on port `3000`
- **REST API**: `/api/*`
- **WebSockets**: Socket.IO telemetry on the same HTTP server (`0.0.0.0:3000`)
- **Swagger UI**: `/api-docs` and raw spec `/api/openapi.json`

### 3. Production Secrets & Storage Checklist
1. Inject `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` via your platform's secret manager (Cloud Run, Fly.io, Railway, Kubernetes, etc.). SSL is automatically enabled when `DB_HOST` targets `supabase.com`.
2. Ensure your RustFS bucket (`RUSTFS_BUCKET`) exists and `RUSTFS_ENDPOINT`, `RUSTFS_ACCESS_KEY`, and `RUSTFS_SECRET_KEY` grant read/write/delete permissions.
3. Set `APP_URL` to your public HTTPS origin so the **Deploy** tab and Swagger specs display accurate live endpoint URLs.

### 4. Calling a Deployed Inference Service

Once a trained model is deployed from **Inference/Deploy → Deploy**, invoke it from any service using an API key (`dll_live_*`) or session JWT:

```bash
curl -X POST "https://your-app-domain/api/v1/models/MNIST/predict" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: dll_live_your_api_key_here" \
  -d '{
    "imageData": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg..."
  }'
```
