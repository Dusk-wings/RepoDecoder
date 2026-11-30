from app.core.db import Base
from sqlalchemy import (
    ForeignKey,
    Boolean,
    UUID,
    func,
    DateTime,
    Index,
    text,
    Enum as SQLEnum,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from typing import TYPE_CHECKING
from datetime import datetime
import uuid

from app.models.repository import RepoStatus

if TYPE_CHECKING:
    from app.models.repository import Repository
    from app.models.auth_user import AuthUser
    from app.models.chats import Chats
    from app.models.pinned_chats import PinnedChat


class UserRepo(Base):
    __tablename__ = "user_repo"
    __table_args__ = (
        Index(
            "unique_active_user_repo",
            "repo_id",
            "user_id",
            unique=True,
            postgresql_where=text("is_deleted = False"),
        ),
    )

    user_repo_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("auth.users.id", ondelete="CASCADE"),
        nullable=False,
    )
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    repo_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("repository.repo_id", ondelete="CASCADE"),
        nullable=False,
    )
    # status: Mapped[str] = mapped_column(
    #     SQLEnum(RepoStatus, name="status_enum"),
    #     nullable=False,
    #     default=RepoStatus.processing,
    # )

    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    repository: Mapped["Repository"] = relationship(
        "Repository", back_populates="users"
    )
    user: Mapped["AuthUser"] = relationship("AuthUser")

    chats: Mapped[list["Chats"]] = relationship(
        "Chats", back_populates="users", cascade="all, delete-orphan"
    )
    pinned_chats: Mapped[list["PinnedChat"]] = relationship(
        "PinnedChat", back_populates="user_repo"
    )
