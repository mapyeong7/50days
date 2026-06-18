def get_market_status(deviation: float) -> str:
    if deviation < 95:
        return "침체"
    if deviation < 105:
        return "정상"
    if deviation < 115:
        return "강세"
    if deviation < 125:
        return "과열 주의"
    return "과열"
