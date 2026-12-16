"""Sample leave policy, with a test alongside the implementation."""

from datetime import date


def leave_days(start: date, end: date) -> int:
    if end < start:
        raise ValueError("End date precedes start date")
    return (end - start).days + 1


def test_leave_days_counts_both_endpoints():
    assert leave_days(date(2028, 2, 28), date(2028, 3, 1)) == 3
    assert leave_days(date(2026, 12, 16), date(2026, 12, 16)) == 1
