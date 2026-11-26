from app.errors.app_error import AppError


class NetworkError(AppError):
    def __init__(self) -> None:
        super().__init__(503, "SERVICE UNAVAILABLE")
