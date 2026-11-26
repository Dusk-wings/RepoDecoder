from app.errors.app_error import AppError


class HTTPError(AppError):
    def __init__(self, status: int, message: str) -> None:
        super().__init__(status, message)
