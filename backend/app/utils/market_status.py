def get_market_status(deviation: float) -> str:
    if deviation <= 105:
        return "과열해소"
    if deviation < 120:
        return "정상"
    if deviation < 130:
        return "과열 경계 (관심)"
    return "과열"
