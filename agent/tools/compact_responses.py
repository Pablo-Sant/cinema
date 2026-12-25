import json
from typing import Any


def _items(payload: Any) -> tuple[list[dict[str, Any]], int | None]:
    if isinstance(payload, list):
        return [item for item in payload if isinstance(item, dict)], len(payload)

    if isinstance(payload, dict):
        items = payload.get("items")
        if isinstance(items, list):
            total = payload.get("total")
            return (
                [item for item in items if isinstance(item, dict)],
                total if isinstance(total, int) else len(items),
            )

    return [], 0


def _select(item: dict[str, Any], fields: tuple[str, ...]) -> dict[str, Any]:
    return {field: item[field] for field in fields if item.get(field) is not None}


def compact_cinemas(payload: Any) -> str:
    items, total = _items(payload)
    cinemas = [
        _select(item, ("id", "name", "city", "state", "address"))
        for item in items
    ]
    return json.dumps(
        {"count": total, "cinemas": cinemas},
        ensure_ascii=False,
        separators=(",", ":"),
    )


def compact_movies(payload: Any) -> str:
    items, total = _items(payload)
    movie_fields = (
        "id",
        "slug",
        "title",
        "original_title",
        "synopsis",
        "runtime_minutes",
        "age_rating",
        "genres",
        "poster_url",
        "backdrop_url",
        "rating",
        "cast",
        "price_from",
        "session_count",
        "next_session",
    )
    movies = []
    for item in items:
        movie = _select(item, movie_fields)
        cinemas = item.get("cinemas")
        if isinstance(cinemas, list):
            movie["cinemas"] = [
                _select(cinema, ("id", "name", "city", "state"))
                for cinema in cinemas
                if isinstance(cinema, dict)
            ]
        movies.append(movie)

    return json.dumps(
        {"count": total, "movies": movies},
        ensure_ascii=False,
        separators=(",", ":"),
    )


def compact_showtimes(payload: Any) -> str:
    items, total = _items(payload)
    sessions = []
    for option, item in enumerate(items, start=1):
        session = _select(
            item,
            (
                "date",
                "time",
                "format",
                "audio",
                "language",
                "price_from",
                "available_seats",
                "cinema_id",
                "id",
            ),
        )
        if "id" in session:
            session["showtime_id"] = session.pop("id")
        session["option"] = option

        cinema = item.get("cinema")
        if isinstance(cinema, dict):
            session["cinema"] = _select(cinema, ("id", "name", "city", "state"))

        room = item.get("room")
        if isinstance(room, dict):
            session["room"] = _select(room, ("id", "name", "room_number"))

        sessions.append(session)

    return json.dumps(
        {"count": total, "sessions": sessions},
        ensure_ascii=False,
        separators=(",", ":"),
    )
