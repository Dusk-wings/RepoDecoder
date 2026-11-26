from pydantic import BaseModel
from uuid import UUID
from app.models.conversation import Status


class StartChat(BaseModel):
    chat_id: UUID | None
    query: str
    repo_id: UUID | None


class EditChat(BaseModel):
    chat_id: UUID
    conversation_id: UUID | None
    query: str


class EditStatus(BaseModel):
    chat_id: UUID
    conversation_id: UUID
    status: Status


class ConversationSource(BaseModel):
    file_id: str
    file_name: str


class ConversationResponse(BaseModel):
    repo_id: UUID | None = None
    conversation_id: str
    query: str
    response: str | None = None
    models: str | None = None
    tool: list | None = None
    error: list | dict | None = None
    chunks_used: int | None = None
    status: str
    sources: list[ConversationSource] = []
