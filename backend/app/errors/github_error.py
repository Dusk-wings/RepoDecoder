from app.errors.app_error import AppError

class GitHubError(AppError):
    """Base class for GitHub-related errors."""
    def __init__(self, status: int = 500, message: str = "INTERNAL SERVER ERROR") -> None:
        super().__init__(status, message)

class GitHubResponseError(GitHubError):
    """Raised when GitHub returns an unsuccessful HTTP response."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int,
        upstream_status: int | None = None,
    ) -> None:
        self.status_code = status_code
        self.upstream_status = upstream_status
        
        super().__init__(status_code, message)


class GitHubConnectionError(GitHubError):
    """Raised when a connection to GitHub cannot be established."""
