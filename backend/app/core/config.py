from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # Database
    database_url: str = "postgresql+asyncpg://amline:amline123@localhost:5432/amline_db"

    # Redis
    redis_url: str = "redis://localhost:6379"

    # JWT
    jwt_secret_key: str = "change-this-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30

    # Kavenegar
    kavenegar_api_key: str = ""

    # App
    environment: str = "development"

    # OTP
    otp_ttl_seconds: int = 120
    otp_max_attempts: int = 3

    # Bale
    bale_bot_token: str = ""
    bale_bot_secret: str = ""

    # Telegram
    telegram_bot_token: str = ""

    # Eitaa
    eitaa_bot_token: str = ""

    # Khodnevis
    khodnevis_api_key: str = ""
    khodnevis_base_url: str = "https://api.khodnevis.ir/v1"

    # National Registry
    national_registry_api_key: str = ""
    national_registry_base_url: str = "https://api.sabteahval.ir/v1"

    # PSP
    zarinpal_merchant_id: str = ""
    idpay_api_key: str = ""
    nextpay_api_key: str = ""

    # Divar
    divar_api_key: str = ""

    # SMS
    ghasedak_api_key: str = ""

    # App
    app_base_url: str = "http://localhost:8000"

    @property
    def is_development(self) -> bool:
        return self.environment == "development"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
