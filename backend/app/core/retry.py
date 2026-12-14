"""Exponential backoff with jitter helper for Groq API calls (pure Python)."""

import random
import time
from typing import Callable, TypeVar

T = TypeVar("T")


def retry_with_backoff(
    fn: Callable[[], T],
    max_attempts: int = 3,
    base_delay: float = 0.5,
    max_delay: float = 8.0,
) -> T:
    """Execute fn() with exponential backoff and full jitter on transient errors."""
    last_exc: Exception | None = None
    for attempt in range(max_attempts):
        try:
            return fn()
        except Exception as exc:
            last_exc = exc
            if attempt == max_attempts - 1:
                break
            cap = min(max_delay, base_delay * (2**attempt))
            sleep_for = random.uniform(0.1 * cap, cap)
            time.sleep(sleep_for)
    assert last_exc is not None
    raise last_exc
