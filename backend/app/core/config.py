from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent.parent
ENV_FILE_PATH = BASE_DIR / ".env"


class Settings(BaseSettings):
    DATABASE_URL: str | None = None
    JWT_SECRET: str | None = None
    ALLOWED_ORIGIN: str | None = None
    GROQ_API_KEY: str | None = None
    GEMINI_API_KEY: str | None = None
    SUPABASE_URL: str | None = None
    SUPABASE_KEY: str | None = None
    SPREADSHEAT_BUCKET_NAME: str | None = None
    IMAGE_BUCKET_NAME: str | None = None
    SUPABASE_PROJECT_ID: str | None = None
    SUPABASE_SECRET_KEY: str | None = None
    GITHUB_USER: str | None = None
    GITHUB_REPO: str | None = None
    GITHUB_TOKEN: str | None = None
    REPO_ID: str | None = None
    EMBEDDING_MODEL_NAME: str = "BAAI/bge-small-en-v1.5"
    EVALUATION_API_KEY: str | None = None
    FASTEMBED_CACHE_DIR: Path = Path.home() / ".cache" / "fastembed"

    REDIS_URL: str | None = None

    @property
    def ISSUER_URL(self) -> str:
        return f"{self.SUPABASE_URL}/auth/v1"

    

    @property
    def JWKS_ISSUER_URL(self) -> str:
        return f"{self.ISSUER_URL}/.well-known/jwks.json"
    
    model_config = SettingsConfigDict(
        env_file=ENV_FILE_PATH if ENV_FILE_PATH.exists() else None,
        env_file_encoding="utf-8",
        extra="ignore",
    )


env_config = Settings()
