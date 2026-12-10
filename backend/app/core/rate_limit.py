"""Small in-process login throttle.

For a single-process local deployment this is enough to stop brute force from
one address. In a multi-worker production setup, replace the dict with Redis or
a reverse-proxy rate limiter; the call sites do not need to change.
"""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

from app.core.errors import ApiError

WINDOW_SECONDS = 15 * 60
MAX_FAILURES = 5


class LoginThrottle:
    def __init__(self) -> None:
        self._failures: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, key: str, now: float) -> None:
        bucket = self._failures[key]
        while bucket and now - bucket[0] > WINDOW_SECONDS:
            bucket.popleft()

    def check(self, key: str) -> None:
        now = time.monotonic()
        with self._lock:
            self._prune(key, now)
            if len(self._failures[key]) >= MAX_FAILURES:
                raise ApiError(429, "too_many_attempts", "Muitas tentativas. Aguarde 15 minutos.")

    def fail(self, key: str) -> None:
        with self._lock:
            self._failures[key].append(time.monotonic())

    def success(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)


login_throttle = LoginThrottle()
