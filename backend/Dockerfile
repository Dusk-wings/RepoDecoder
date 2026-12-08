ARG EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
ARG MODEL_CACHE_DIR=/app/model/fastembed/embedding


## BUILD ##
FROM python:3.12-slim-bookworm AS builder

# Install UV
COPY --from=ghcr.io/astral-sh/uv:0.11.26 /uv /uvx /bin/

ARG EMBEDDING_MODEL
ARG MODEL_CACHE_DIR

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_PREFERENCE=only-system \
    EMBEDDING_MODEL=${EMBEDDING_MODEL} \
    MODEL_CACHE_DIR=${MODEL_CACHE_DIR}


WORKDIR /app


# Copy dependency files
COPY pyproject.toml uv.lock ./


# Install production dependencies only
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev --no-group actions --no-install-project



RUN mkdir -p "$MODEL_CACHE_DIR" && \
    .venv/bin/python -c "\
import os; \
from fastembed import TextEmbedding; \
TextEmbedding( \
    model_name=os.environ['EMBEDDING_MODEL'], \
    cache_dir=os.environ['MODEL_CACHE_DIR'] \
)"



## RUNTIME ##

FROM python:3.12-slim-bookworm AS runtime

ARG MODEL_CACHE_DIR


ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    FASTEMBED_CACHE_DIR=${MODEL_CACHE_DIR}

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    libmagic1 \
    && rm -rf /var/lib/apt/lists/*


WORKDIR /app

RUN groupadd --system appgroup && \
    useradd --system \
    --no-create-home \
    --shell /usr/sbin/nologin \
    --gid appgroup appuser


COPY --chown=appuser:appgroup --from=builder /app/.venv /app/.venv
COPY --chown=appuser:appgroup --from=builder ${MODEL_CACHE_DIR} ${MODEL_CACHE_DIR}


COPY --chown=appuser:appgroup main.py .
COPY --chown=appuser:appgroup app/ ./app/


USER appuser


EXPOSE 8000

HEALTHCHECK --interval=30s \
    --timeout=5s \
    --start-period=90s \
    --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/server-status', timeout=3)"


# Start application
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]