"""Future alert orchestration hooks.

Telegram and threshold-change alerts are intentionally not implemented in v1.
This module keeps the service boundary ready for a later notification layer.
"""

from app.models.kospi import KospiDataPoint


def should_send_alert(_: KospiDataPoint) -> bool:
    return False
