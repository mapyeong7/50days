"""Future Telegram notification integration.

Expected environment variables for a later version:
- TELEGRAM_BOT_TOKEN
- TELEGRAM_CHAT_ID
"""


def send_telegram_message(_: str) -> None:
    raise NotImplementedError("Telegram alerts are not implemented in v1.")
