# RepoDecoder 

<p align="center">
  <img src="assets/logo.svg"  alt="RepoDecoder logo">
</p>


<p align="center">
  Chat with any GitHub repository using RAG.
</p>
<p align="center">
 <a href="https://repodecoder.vercel.app/"><strong>🌐 Live Demo</strong></a>
</p>
<br/>


RepoDecoder lets you paste any public GitHub repository URL to chunk, embed, and chat with its codebase. It uses a Retrieval-Augmented Generation (RAG) chat system and will also provide non-AI repository insights such as dependency extraction and structural analysis.

> **Status:** The RAG chat is ready for the public repository. The support for the private repository, non-AI features (dependency extraction, file relations, architecture view, and file-level vector search) are in progress: their data pipeline is partly done, but the back-end endpoints/services and the front-end are not built yet.

---

## Table of Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [How It Works](#how-it-works)
- [Access Tiers and Rate Limiting](#access-tiers-and-rate-limiting)
- [Evaluation](#evaluation)
- [Getting Started](#getting-started)
- [Docker Deployment](#docker-deployment)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)
- [Roadmap](#roadmap)
- [License](#license)

---

## Features

| Feature | Status | Description |
|---|---|---|
| Add a repository by URL | Available | Registered users paste a GitHub URL. Anonymous users pick from a preset list of repositories. |
| Repository ingestion | Available | A GitHub Action chunks and embeds every supported file in the repo. |
| RAG chat | Available | Hybrid retrieval (vector + trigram search, fused with RRF) feeds an LLM that answers questions about the code. |
| Per-repository chat rooms | Available | Each repository has its own chat rooms, and you can switch between them. |
| Authentication | Available | Email/password, Google sign-in, and anonymous login. Protected by Cloudflare Turnstile and rate limits. |
| Repository management | Available | Registered users can add and soft-delete their own repositories. |
| Evaluation dashboards | Available | Reports for retrieval, generation, and embedding, with per-query results. |
| Dependency extraction | In progress | Parses `go.mod`, `pom.xml`, `pyproject.toml`, `environment.yaml`, `package.json`, and `requirements.txt`. |
| File relations and architecture view | Planned | Shows how files import each other, based on the `file_imports` data. |
| Vector search per file | Planned | Semantic search scoped to a single file. |
| Bring Your Own Key (BYOK) | Planned | Users supply their own model API keys. |

---

## Screenshots

### Application UI

<details>
<summary>Click to expand the UI screenshots</summary>

<p align="center">
  <a href="assets/home-page.png"><img src="assets/home-page.png"  width="700" alt="RepoDecoder home page"></a>
</p>

<p align="center">
  <a href="assets/in-chat.png"><img src="assets/in-chat.png" width="700" alt="RepoDecoder chat view"></a>
</p>

<p align="center">
  <a href="assets/evaluation.png"><img src="assets/evaluation.png" width="700" alt="RepoDecoder chat view"></a>
</p>

</details>

### Chunking Flow

The full-resolution diagram is large. Click the thumbnail to open the full image.


<p align="center">
  <a href="assets/chunking-flow.png"><img src="assets/chunking-flow.png" width="700" alt="Chunking flow (thumbnail, click for full size)"></a>
</p>

Vector version: [chunking-flow.svg](assets/chunking-flow.svg)


### System Overview and Retrieval Flow

#### Ingestion Flow
<p align="center">
  <a href="assets/system-overview.png"><img src="assets/system-overview.png" width="700" alt="System overview: frontend, backend, GitHub Actions, Supabase"></a>
</p>

#### Retrieval Flow
<p align="center">
  <a href="assets/retrieval-flow.png"><img src="assets/retrieval-flow.png" width="700" alt="Retrieval flow"></a>
</p>

---

## Architecture

The front-end calls the FastAPI back-end. Adding a repository dispatches a GitHub Action that runs the ingestion pipeline and writes the results to Supabase.

```mermaid
flowchart LR
    U[User] --> FE[Next.js front-end<br/>Vercel]
    FE -->|REST| BE[FastAPI back-end<br/>Render]
    BE -->|dispatch: user_id, github_url| GA[GitHub Actions<br/>ingestion]
    GA -->|chunks, embeddings,<br/>file hashes, deps| DB[(Supabase<br/>Postgres + Storage)]
    BE -->|rate-limit buckets,<br/>model status| R[(Redis<br/>Upstash)]
    BE --> DB
    BE -->|LLM calls| LLM[Groq / Gemini]
```

### Tech Stack

| Layer | Technology |
|---|---|
| Front-end | Next.js, shadcn/ui, React Hook Form |
| Authentication | Supabase Auth, Cloudflare Turnstile |
| Back-end | FastAPI, SQLAlchemy |
| Database and storage | Supabase (Postgres, storage buckets) |
| Cache and rate limiting | Redis (official client) running on Upstash |
| LLM inference | Groq (all users), Google Gemini (registered users) |
| Embeddings | fastembed with `BAAI/bge-small-en-v1.5` |
| Document parsing | PyPandoc (DOCX, PPTX, ODT, RTF to Markdown), Docling (PDF to Markdown) |
| Code parsing | tree-sitter (AST parsing) |
| Ingestion runner | GitHub Actions |
| Hosting | Render (back-end), Vercel (front-end) |

---

## How It Works

### Ingestion Pipeline

When a user adds a repository, the back-end dispatches a GitHub Action with the `user_id` and `github_url`. The action clones the repository and processes each file as follows.

Before a file enters the pipeline, it is skipped if it lives in an ignored directory (`.git`, `node_modules`, `__pycache__`, `.venv`, `.target`, `build`) or if it is a lock file (for example `package-lock.json`, `yarn.lock`, `poetry.lock`, `go.sum`, `Cargo.lock`).

Each processed file gets a content hash that is stored in the `repo_file` table. On re-ingestion, only files whose hash changed are processed again.

| File category | Detection | Processing |
|---|---|---|
| Document: Word/slides/rich text | `docx`, `pptx`, `odt`, `rtf` | Converted to Markdown with PyPandoc, then chunked and embedded. |
| Document: PDF | `pdf` | Converted to Markdown with Docling, then chunked and embedded. |
| Document: spreadsheet | `csv`, `tsv`, `ods`, `xls`, `xlsx` | Table metadata and 5 sample rows are sent to an LLM, which writes the embedding text. The full table is saved to a Supabase storage bucket. |
| Document: other | Any other document type | Character-count chunking with the general parser. |
| Code: supported languages | `go`, `python`, `javascript`, `typescript`, `java` | Dedicated parsers extract imports to `file_imports` (marking internal vs. external). Code is chunked at function and class boundaries using AST parsing. Chunks over about 450 tokens are split into parts (part1, part2, ...), and each chunk keeps its file and function names as metadata. |
| Code: Markdown | `.md` | Parsed by its internal AST structure, then chunked and embedded. |
| Code: dependency manifests | `go.mod`, `pom.xml`, `pyproject.toml`, `environment.yaml` | Dependencies and project details are saved to `dependencies` and `repo_dep_details`. |
| Code: other | Any other code file | Token-count chunking with the general parser. |
| Data: `package.json` | `application/json`, named `package.json` | Dependencies and project details are saved as for manifests above. |
| Data: notebooks | `.ipynb` | `NotebookParser` splits markdown cells and code cells. Each goes through the matching parser and is embedded. |
| Data: other JSON | Other `application/json` files | Token-count chunking with the general parser. |
| Data: other | Any other data type | Rejected. |
| Text: `requirements.txt` | Matched by regex | Dependencies and project details are saved as for manifests above. |
| Text: other | Any other text file | General parser. |
| Unsupported | Anything else | Rejected. |

### Retrieval (RAG Chat)

1. The user's message is rewritten by an LLM into a clearer search query.
2. The query runs through two searches separately: vector similarity (embeddings) and trigram similarity (text).
3. Results from both searches are merged with Reciprocal Rank Fusion (RRF).
4. The top chunks go to the LLM as context. Anonymous users get **8 chunks**. Registered users get **20 chunks** when Gemini is the active model.
5. The response is streamed back to the user.

### Image Handling

Markdown files often contain screenshots and diagrams. During ingestion, images found while parsing Markdown are uploaded to a separate Supabase storage bucket (`<bucket-name>`) so the LLM can retrieve them later.

Each image is described by a vision model, `qwen/qwen3.8-27b` on Groq. The description is stored in the chunk's content and indexed by both vector and trigram search. A text query such as "search results page" can therefore find an image, even though the model does not look at the pixels at query time.

An image chunk looks like this (trimmed for readability):

```json
{
  "metadata": {
    "headings": {
      "1": "# Cartly A Full-Stack Project",
      "2": "## ScreenShot"
    },
    "is_image": true,
    "is_code_block": false,
    "is_table": false,
    "image": {
      "image_urls": ["cartly-images/search.png"],
      "alt_texts": ["search page image"],
      "descriptions": ["The image displays screenshots of the e-commerce website..."]
    }
  },
  "content": "Description generated by the vision model...",
  "token_count": 402
}
```

When an image chunk is retrieved, it is sent to the formatting step, which handles it as follows:

1. The formatter sees `is_image: true` and reads the keys in `image_urls`.
2. For each key, it calls a function with `file_id`, `repo_id`, and `image_url`. The function returns a signed URL for the file in the bucket.
3. The LLM places the signed URL in its answer in place of the stored key, along with the alt text.
4. The front-end renders the signed URL directly.

### Tool Calling

During a chat, the LLM can call three tools to get information that retrieved chunks do not cover well. Tool results supplement the retrieved chunks and do not replace them.

| Tool | Purpose | Parameters | Returns |
|---|---|---|---|
| `process_tabular_data` | Filters rows of a spreadsheet or delimited file (`.xlsx`, `.ods`, `.csv`, `.tsv`). | `file_path`, `conditions` (each with `column`, `operator`, and `value`), and `combine` (`and` or `or`, default `and`). | Up to 20 matching rows. If `conditions` is empty, the first 5 rows. |
| `get_repo_details` | Fetches details about the current repository, such as its description, owner, creation date, and information from its dependency files. | None | Repository metadata. |
| `get_dep_version` | Looks up a dependency's version in the project. | `dep_name`, for example `requests`, `django`, or `react`. | The dependency name, version, type (such as production or development), the file path where it is defined, and the language. |

The `process_tabular_data` tool supports these operators: `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `contains`, `in`, `between`, `is_null`, and `not_null`. Use a scalar value for most operators, a list for `in` and `between`, and omit the value for `is_null` and `not_null`. For example, a request for orders with a total between 100 and 500 becomes a single condition with the `between` operator and the value `[100, 500]`.


### Model Availability

The app tracks the status of each model in Redis. When a provider hits its free-tier rate limit, its models are marked inactive and the next available model is used. If every model is inactive, the application is unavailable until a model recovers.

---

## Access Tiers and Rate Limiting

Rate limiting uses a token bucket stored in Redis and refilled lazily, meaning the refill is calculated when a request arrives rather than on a timer.

| Limit | Anonymous | Registered |
|---|---|---|
| Bucket capacity (tokens) | 40,000 | 100,000 |
| Refill rate (tokens/second) | 0.463 | 1.157 |
| Repositories | Up to 2, cannot be removed | Unlimited, can be soft-deleted |
| Chat rooms | 5 total across all repositories. Deleted rooms still count. | 20 per repository. Deleted rooms do not count. |
| Re-ingestion when adding an existing repo | No, uses stored data | Yes, only changed files are reprocessed |
| Models | Groq | Groq and Gemini |

**Cost per message:** The cost is the number of input tokens sent to the model, which is the prompt, the chat history, and the retrieved content. A 100-token buffer is reserved for the output. After the response is generated, the bucket is adjusted to the actual input and output token count.

**Authentication protection:** Anonymous login and account creation require Cloudflare Turnstile verification. Login attempts are rate-limited by email, and anonymous login and sign-up are rate-limited by IP address.

**Anonymous accounts:** An anonymous user can link their account to a registered account and keep their data. If the target email already has an account, the anonymous data is lost. Signing out of an anonymous account deletes its data.

---

## Evaluation

RepoDecoder includes evaluation reports that show how the system performs. Each report lists per-query results, so you can inspect individual retrieval or generation outcomes.

- Retrieval: `/evaluation/retrieval`
- Generation: `/evaluation/generation`
- Embedding: `/evaluation/embedding`
<!-- Add any other reports here -->

Both anonymous and registered users can view these pages after signing in.

---

## Getting Started

### Prerequisites

- Python `<3.x>` and Node.js `<v22.x>`
- A Supabase project
- An Upstash Redis database
- Groq API key and Google Gemini API key
- Cloudflare Turnstile site and secret keys
- A GitHub personal access token with permission to dispatch workflows

### Back-end Setup

Requires [uv](https://docs.astral.sh/uv/).

```bash
cd backend
uv sync                           # creates .venv and installs dependencies
cp .env.example .env              # then fill in the values
uv run fastapi dev
```

### Front-end Setup

```bash
cd frontend
npm install
cp .env.example .env              # then fill in the values
npm run dev
```

The front-end runs at `http://localhost:3000` and the back-end at `http://localhost:8000`.

---

## Docker Deployment

The backend image is published to GitHub Container Registry (GHCR). The frontend image must be built locally because its `NEXT_PUBLIC_*` configuration is embedded in the image during the build.

### Configure environment files

Create environment files for the services using the provided examples:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
Fill in the values required by your deployment. Keep secret values, such as API keys and tokens, out of source control.

### Backend

Pull the published backend image:

```bash
docker pull ghcr.io/dusk-wings/repo_decoder-backend:latest
```

Run it with your backend environment file:

```bash
docker run -d \
  --name rd-backend \
  --env-file backend/.env \
  -p 8000:8000 \
  ghcr.io/dusk-wings/repo_decoder-backend:latest

```

### Frontend

Build the frontend image, supplying the public configuration values at build time:

```bash
docker build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key \
  --build-arg NEXT_PUBLIC_TURNSTILE_SITE_KEY=your-turnstile-site-key \
  --build-arg NEXT_PUBLIC_TURNSTILE_HOSTNAME=your-domain.com \
  -t repo_decoder-frontend:latest \
  ./frontend

```

Run the image:

```bash
docker run -d \
  --name rd-frontend \
  --env-file frontend/.env \
  -p 3000:3000 \
  repo_decoder-frontend:latest
```

The `NEXT_PUBLIC_*` values are embedded in the frontend image at build time. Changing those values in `frontend/.env` when running the container will not change the values already built into the image; rebuild it to apply changes. The runtime environment file is for any server-side variables your frontend needs at runtime.

Make sure the frontend is configured to reach the backend at the correct URL for your deployment. When running in separate containers, `localhost` inside the frontend container refers to that container itself, not the backend container. So, point to something like `http://{backend-container-name}:8000`

---

## Environment Variables

<!-- Confirm the exact names used in your code before publishing. -->

| Variable | Used by | Description |
|---|---|---|
| `SUPABASE_URL` | Back-end, front-end | Supabase project URL |
| `SUPABASE_KEY` | Back-end | Supabase service key |
| `DATABASE_URL` | Back-end | SQLAlchemy connection string |
| `REDIS_URL` | Back-end | Upstash Redis connection URL |
| `GROQ_API_KEY` | Back-end | Groq inference key |
| `GEMINI_API_KEY` | Back-end | Gemini key (registered users only) |
| `GITHUB_TOKEN` | Back-end | Token used to dispatch GitHub Actions |
| `TURNSTILE_SECRET_KEY` | Back-end | Cloudflare Turnstile verification |
| `NEXT_PUBLIC_SUPABASE_URL` | Front-end | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Front-end | Supabase anonymous key |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Front-end | Turnstile site key |
| `NEXT_PUBLIC_API_URL` | Front-end | Back-end base URL |


> **Note:** The environment variables listed above cover the main configuration options. However, the actual set of variables may change over time. Please refer to the `.env.example` files in both the frontend and backend directories for the most up-to-date list of environment variables and configure their values accordingly.


---

## Deployment

- **Back-end:** Render
- **Front-end:** Vercel
- **Database and auth:** Supabase
- **Redis:** Upstash
- **Ingestion:** GitHub Actions

Set the environment variables above in each hosting provider's dashboard. Do not commit `.env` files.

---

## Roadmap

- [ ] Dependency extraction endpoints and UI
- [ ] File relations and architecture view
- [ ] Vector search per file
- [ ] Bring Your Own Key (BYOK)

---

## License

<!-- Choose a license, for example MIT, and add a LICENSE file. -->
This project is licensed under the `MIT` License. See [LICENSE](LICENSE) for details.
