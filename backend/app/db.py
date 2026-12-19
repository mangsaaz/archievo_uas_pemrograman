"""Klien tipis untuk Turso (libSQL) lewat HTTP pipeline API.

Turso diekspos sebagai endpoint HTTP `/v2/pipeline`, jadi tidak perlu
library native. Semua query memakai parameter binding (?) agar aman
dari SQL injection.
"""
from __future__ import annotations

import base64
import json
import urllib.error
import urllib.request
from typing import Any, Iterable, Sequence

from .config import settings

Query = tuple[str, Sequence[Any]]


class TursoError(RuntimeError):
    pass


def _encode_value(value: Any) -> dict[str, Any]:
    if isinstance(value, bytes):
        return {"type": "blob", "base64": base64.b64encode(value).decode("ascii")}
    if value is None:
        return {"type": "null"}
    if isinstance(value, bool):
        return {"type": "integer", "value": "1" if value else "0"}
    if isinstance(value, int):
        return {"type": "integer", "value": str(value)}
    if isinstance(value, float):
        return {"type": "float", "value": value}
    return {"type": "text", "value": str(value)}


def _decode_value(cell: dict[str, Any]) -> Any:
    kind = cell.get("type")
    if kind == "null":
        return None
    if kind == "integer":
        return int(cell["value"])
    if kind == "float":
        return float(cell["value"])
    if kind == "blob":
        encoded = cell.get("base64", cell.get("value", ""))
        encoded += "=" * (-len(encoded) % 4)
        return base64.b64decode(encoded)
    return cell.get("value")


class _Transaction:
    def __init__(self, baton: str | None) -> None:
        self.baton = baton


_tx: _Transaction | None = None


def _call(requests: list[dict[str, Any]]) -> list[dict[str, Any]]:
    payload = json.dumps({"requests": requests}).encode()
    headers = {
        "Authorization": f"Bearer {settings.turso_token}",
        "Content-Type": "application/json",
    }
    req = urllib.request.Request(settings.turso_url, data=payload, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as response:
            body = json.loads(response.read().decode())
    except urllib.error.HTTPError as exc:  # pragma: no cover - jaringan
        detail = exc.read().decode(errors="ignore")
        raise TursoError(f"Turso HTTP {exc.code}: {detail}") from exc
    except urllib.error.URLError as exc:  # pragma: no cover - jaringan
        raise TursoError(f"Tidak dapat menghubungi Turso: {exc.reason}") from exc

    if body.get("baton"):
        global _tx
        _tx = _Transaction(body["baton"])

    results: list[dict[str, Any]] = []
    for item in body.get("results", []):
        if item.get("type") == "error":
            raise TursoError(item.get("error", {}).get("message", "Turso error"))
        results.append(item.get("response", {}).get("result", {}))
    return results


def query_all(sql: str, params: Iterable[Any] = ()) -> list[dict[str, Any]]:
    """Jalankan SELECT dan kembalikan list of dict."""
    result = _call(
        [
            {
                "type": "execute",
                "stmt": {
                    "sql": sql,
                    "args": [_encode_value(p) for p in params],
                    "want_rows": True,
                },
            },
            {"type": "close"},
        ]
    )[0]
    columns = [col["name"] for col in result.get("cols", [])]
    return [
        {name: _decode_value(cell) for name, cell in zip(columns, row)}
        for row in result.get("rows", [])
    ]


def query_one(sql: str, params: Iterable[Any] = ()) -> dict[str, Any] | None:
    rows = query_all(sql, params)
    return rows[0] if rows else None


def execute(sql: str, params: Iterable[Any] = ()) -> dict[str, Any]:
    """Jalankan INSERT/UPDATE/DELETE. Kembalikan last_insert_rowid & affected rows."""
    result = _call(
        [
            {
                "type": "execute",
                "stmt": {
                    "sql": sql,
                    "args": [_encode_value(p) for p in params],
                    "want_rows": False,
                },
            },
            {"type": "close"},
        ]
    )[0]
    return {
        "last_insert_rowid": result.get("last_insert_rowid"),
        "affected_rows": result.get("affected_row_count", 0),
    }


def insert(sql: str, params: Iterable[Any] = ()) -> int:
    result = execute(sql, params)
    return int(result["last_insert_rowid"] or 0)


def batch(statements: list[Query]) -> None:
    """Kirim beberapa statement dalam satu round-trip (DDL/seeder)."""
    requests: list[dict[str, Any]] = []
    for sql, params in statements:
        requests.append(
            {
                "type": "execute",
                "stmt": {
                    "sql": sql,
                    "args": [_encode_value(p) for p in params],
                    "want_rows": False,
                },
            }
        )
    requests.append({"type": "close"})
    _call(requests)


def transaction(statements: list[Query]) -> None:
    batch([("BEGIN", ()), *statements, ("COMMIT",)])


def ping() -> str:
    row = query_one("select sqlite_version() as v")
    return (row or {}).get("v", "unknown")
