from datetime import date

def inclusive_days(start: date, end: date) -> int:
    if end < start:
        raise ValueError('End date must not precede start date')
    return (end - start).days + 1
