from app.core.config import get_settings
from .bale import BaleAdapter
from .telegram import TelegramAdapter
from .eitaa import EitaaAdapter
from .abstract import AbstractChannelAdapter


def get_bale_adapter() -> BaleAdapter:
    s = get_settings()
    return BaleAdapter(bot_token=s.bale_bot_token, bot_secret=s.bale_bot_secret)


def get_telegram_adapter() -> TelegramAdapter:
    s = get_settings()
    return TelegramAdapter(bot_token=s.telegram_bot_token)


def get_eitaa_adapter() -> EitaaAdapter:
    s = get_settings()
    return EitaaAdapter(bot_token=s.eitaa_bot_token)


def get_adapter(channel: str) -> AbstractChannelAdapter:
    adapters = {
        "bale": get_bale_adapter,
        "telegram": get_telegram_adapter,
        "eitaa": get_eitaa_adapter,
    }
    factory = adapters.get(channel)
    if not factory:
        raise ValueError(f"Channel '{channel}' not supported")
    return factory()
