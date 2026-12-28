from datetime import date

from backend.clean import check_in, coordinates, credit, parse_date, phone, purpose, town


def test_aliases():
    assert town(" CBE ") == "Coimbatore"
    assert town("Nellai") == "Tirunelveli"
    assert town("Unknown") is None
    assert purpose("followup") == "Follow up"
    assert purpose("routine") == "Routine visit"


def test_dates():
    for raw in ["02/03/2026", "2026-03-02", "02-Mar-26"]:
        assert parse_date(raw) == date(2026, 3, 2)
    assert parse_date("29/02/2025") is None
    assert parse_date("") is None
    assert check_in("24:00") is None


def test_terms_and_phone():
    assert credit("COD") == ("COD", None)
    assert credit("0") == ("days", 0)
    assert credit("30 days") == ("days", 30)
    assert credit("") == (None, None)
    for raw in ["+91 90000 00000", "919000000000", "90000-00000"]:
        assert phone(raw) == "9000000000"
    for raw in ["", "0", "900000000", "abc9000000000"]:
        assert phone(raw) is None


def test_coordinates():
    assert coordinates("10", "78") == (10, 78)
    for pair in [("91", "77"), ("10", "-181"), ("", "0"), ("NaN", "1")]:
        assert coordinates(*pair) == (None, None)
