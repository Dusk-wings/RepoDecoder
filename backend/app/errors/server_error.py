from app.errors.app_error import AppError


class ServerError(AppError):
    def __init__(self, message: str, status: int = 500) -> None:
        super().__init__(status, message)
