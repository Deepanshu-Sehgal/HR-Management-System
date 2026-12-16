from datetime import date

import pytest
from fastapi.testclient import TestClient

from app import create_app
from database import create_database, encrypted_reason, list_leaves
from leave_policy import leave_days
from performance import cached_reader, measure_read
from security import reason_cipher


@pytest.fixture
def client():
    with TestClient(create_app("fixture-only")) as test_client:
        yield test_client


def test_filter_and_aggregate(client):
    rows = client.get("/api/leaves").json()
    assert len(rows) == 3
    assert sum(row["days"] for row in rows) == 6
    assert all("reason" not in row for row in rows)
    approved = client.get("/api/leaves", params={"status": "Approved"})
    assert approved.json() == [row for row in rows if row["status"] == "Approved"]
    assert client.get("/api/leaves?status=Unknown").status_code == 422
    with pytest.raises(ValueError):
        leave_days(date(2026, 12, 17), date(2026, 12, 16))


def test_reviewer_access(client):
    path = "/api/leaves/1/reason"
    assert client.get(path).status_code == 401
    assert client.get(path, headers={"Authorization": "Bearer wrong"}).status_code == 401
    headers = {"Authorization": "Bearer fixture-only"}
    response = client.get(path, headers=headers)
    assert response.json() == {"reason": "Family trip"}
    assert response.headers["cache-control"] == "no-store"
    assert client.get("/api/leaves/99/reason", headers=headers).status_code == 404
    with TestClient(create_app()) as disabled:
        assert disabled.get(path, headers=headers).status_code == 503


def test_ciphertext_sql_parameters_and_cache():
    cipher = reason_cipher()
    engine = create_database(cipher)
    try:
        ciphertext = encrypted_reason(engine, 1)
        assert b"Family trip" not in ciphertext
        assert cipher.decrypt(ciphertext) == b"Family trip"
        assert list_leaves(engine, "unknown") == ()
        read = cached_reader(engine)
        rows, elapsed = measure_read(read, "Pending")
        assert elapsed >= 0
        assert rows == read("Pending")
        assert read.cache_info().hits == 1
        assert read("Approved") != rows
    finally:
        engine.dispose()


def test_logs_metrics_traces_and_timing(client, caplog):
    with caplog.at_level("INFO", logger="uvicorn.error"):
        result = client.get("/api/leaves")
    trace_id = result.headers["x-trace-id"]
    assert trace_id in caplog.text
    assert trace_id == format(client.app.state.spans[-1].context.trace_id, "032x")
    assert result.headers["server-timing"].startswith("lookup;dur=")
    metrics = client.get("/metrics").text
    assert 'leave_requests_total{status="200"} 1.0' in metrics
    assert "leave_request_seconds_count 1.0" in metrics
