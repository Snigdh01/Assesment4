"""Tests for the pricing service (assessment 12 coverage for A05/A06)."""

from __future__ import annotations

import importlib.util
import pathlib
import sys
from typing import Iterator

import pytest
from fastapi.testclient import TestClient

MODULE_PATH = pathlib.Path(__file__).resolve().parents[1] / "services" / "pricing" / "main.py"
spec = importlib.util.spec_from_file_location("pricing_main", MODULE_PATH)
assert spec is not None and spec.loader is not None
pricing_main = importlib.util.module_from_spec(spec)
sys.modules["pricing_main"] = pricing_main
spec.loader.exec_module(pricing_main)


@pytest.fixture()
def client() -> Iterator[TestClient]:
    with TestClient(pricing_main.app) as test_client:
        yield test_client


def test_health(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_promo_code_sphere10(client: TestClient) -> None:
    response = client.post("/pricing/promo", json={"code": "SPHERE10", "subtotal": 200.0})
    assert response.status_code == 200
    body = response.json()
    assert body["valid"] is True
    assert body["percent_off"] == 10.0
    assert body["discount"] == 20.0
    assert body["total"] == 180.0


def test_promo_code_invalid(client: TestClient) -> None:
    response = client.post("/pricing/promo", json={"code": "NOPE", "subtotal": 100.0})
    assert response.status_code == 200
    body = response.json()
    assert body["valid"] is False
    assert body["total"] == 100.0


def test_promo_code_rejects_negative_subtotal(client: TestClient) -> None:
    response = client.post("/pricing/promo", json={"code": "SPHERE10", "subtotal": -5})
    assert response.status_code == 422


def test_commission_default_rate(client: TestClient) -> None:
    response = client.post("/commissions/calculate", json={"gross_amount": 500.0})
    assert response.status_code == 200
    body = response.json()
    assert body["commission_rate"] == 10.0
    assert body["commission_amount"] == 50.0
    assert body["seller_net"] == 450.0


def test_commission_custom_rate(client: TestClient) -> None:
    response = client.post("/commissions/calculate", json={"gross_amount": 500.0, "commission_rate": 25.0})
    assert response.status_code == 200
    assert response.json()["commission_amount"] == 125.0


def test_commission_rejects_rate_over_100(client: TestClient) -> None:
    response = client.post("/commissions/calculate", json={"gross_amount": 100.0, "commission_rate": 150.0})
    assert response.status_code == 422


def test_recommendations_same_category(client: TestClient) -> None:
    response = client.post(
        "/recommendations", json={"product_name": "Arc Desk Lamp", "category": "Home", "limit": 3}
    )
    assert response.status_code == 200
    body = response.json()
    names = [rec["product_name"] for rec in body["recommendations"]]
    assert names == ["Cloud Knit Blanket"]
    assert all(rec["category"] == "Home" for rec in body["recommendations"])
