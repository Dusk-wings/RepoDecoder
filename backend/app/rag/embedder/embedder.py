import logging
from typing import List, Dict, Any
from fastembed import TextEmbedding
import uuid
from app.core.config import env_config
from pathlib import Path

logger = logging.getLogger(__name__)


class Embedder:
    def __init__(
        self,
        model_name: str = "BAAI/bge-small-en-v1.5",
        threads: int = 1,
    ) -> None:
        try:
            cache_dir = env_config.FASTEMBED_CACHE_DIR
            cache_dir.mkdir(parents=True, exist_ok=True)

            self.embedder = TextEmbedding(
                model_name=model_name,
                threads=threads,
                cache_dir=str(cache_dir),
            )
            logger.info(
                "[EMBEDDER] SUCCESSFULLY LOADED THE EMBEDDING MODEL: %s", model_name
            )
        except Exception as e:
            logger.error(
                "[EMBEDDER] FAILED TO LOAD THE TEXT EMBEDDING MODEL %s, ERROR %s",
                model_name,
                e,
            )
            raise

    def count_tokens(self, text: str) -> int:
        return self.embedder.token_count(text)

    def generate_embeddings(
        self,
        content: List[Dict[str, Any]],
        batch_size: int = 32,
        parallel: int = 1,
        file_id: uuid.UUID | None = None,
        repo_id: uuid.UUID | None = None,
    ) -> List[Dict[str, Any]]:

        if not content:
            logger.warning(
                "[EMBEDDER] RECEIVED EMPTY CONTENT LIST. RETURNING EMPTY DATA."
            )
            return []

        try:
            embedding_texts = []

            for index, item in enumerate(content):
                if not isinstance(item, dict):
                    raise TypeError(
                        f"Content item at index {index} must be a dictionary."
                    )

                if "chunk_str" in item:
                    embedding_text = item["chunk_str"]
                elif "embedding_str" in item:
                    embedding_text = item["embedding_str"]
                else:
                    raise KeyError(
                        f"CONTENT ITEM AT INDEX {index} IS MISSING "
                        "'embedding_str' OR 'chunk_str'"
                    )

                if not isinstance(embedding_text, str):
                    raise TypeError(
                        f"'embedding_str' AT INDEX {index} MUST BE A STRING"
                    )

                embedding_texts.append(embedding_text)

            # logger.info('[EMBEDDER] EMBEDING FILE ID %s', file_id)
            # `embed()` returns a generator of NumPy arrays.
            embeddings_generator = self.embedder.embed(
                embedding_texts,
                batch_size=batch_size,
                parallel=parallel,
            )

            embeddings = list(embeddings_generator)

            if len(embeddings) != len(content):
                raise ValueError(
                    "THE NUMBER OF GENERATED EMBEDING DOES NOT MATCH THE CONTENT ITEM, "
                    f"Expected {len(content)}, got {len(embeddings)}."
                )

            if file_id:
                return [
                    {
                        "content": item["chunk"],
                        "embedding_text": item["embedding_str"],
                        "embedding": embedding.tolist(),
                        "file_id": file_id,
                        "repo_id": repo_id,
                    }
                    for item, embedding in zip(content, embeddings)
                ]
            if "embed_id" in content[0]:
                return [
                    {"embed_id": item["embed_id"], "vector": embedding}
                    for item, embedding in zip(content, embeddings)
                ]
            else:
                return []

        except Exception:
            logger.exception("[EMBEDDER] ERROR GENERATING EMBEDDINGS")
            raise

    def embed(self, text: str):
        if not text:
            raise ValueError("[EMBEDDER] PLEASE DEFINE THE CONTENT TO EMBED")

        try:
            embedding = self.embedder.embed(text, parallel=None)
            return embedding
        except Exception as e:
            logger.exception(
                "[EMBEDDER] UNABLE TO GENERATE THE EMBEDDING, ERROR: %s", e
            )
            raise
