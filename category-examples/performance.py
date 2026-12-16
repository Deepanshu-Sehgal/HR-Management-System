"""Cache the three filters for the immutable sample dataset."""

from functools import lru_cache
from time import perf_counter

from database import list_leaves


def cached_reader(engine):
    @lru_cache(maxsize=3)
    def read(status):
        return list_leaves(engine, status)

    return read


def measure_read(read, status):
    started = perf_counter()
    rows = read(status)
    return rows, perf_counter() - started
