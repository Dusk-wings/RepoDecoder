from app.errors.app_error import AppError


class ValidationError(AppError):
    def __init__(self, message: str, status: int = 400) -> None:
        super().__init__(status, message)
