from app.errors.app_error import AppError


class NotFoundError(AppError):
    def __init__(self, message: str, status: int = 404) -> None:
        super().__init__(status, message)
