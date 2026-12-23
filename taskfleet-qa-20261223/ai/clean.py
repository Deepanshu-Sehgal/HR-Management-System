def total_pay(hours: float, rate: float) -> float:
    if hours < 0 or rate < 0:
        raise ValueError('Invalid input')
    return hours * rate
