from app.errors.app_error import AppError


class GenerationError(AppError):
    def __init__(
        self, status_code: int, message: str, detail: dict | None = None
    ) -> None:
        self.status_code = status_code
        self.detail = detail

        super().__init__(status_code, message)
