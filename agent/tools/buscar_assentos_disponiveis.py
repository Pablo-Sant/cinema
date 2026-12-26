import json
import os
import unicodedata
from typing import Optional

import httpx
from llama_index.core.workflow import Context

from agent.tools.session_selection import resolve_session_choice, session_label
from agent.tools.timed_http import get_cinema_api


API_BASE_URL = os.getenv("FRAME24_API_URL", "http://localhost:4000")


def _normalize(value: str) -> str:
    return "".join(
        char
        for char in unicodedata.normalize("NFD", value.casefold())
        if unicodedata.category(char) != "Mn"
    )


async def buscar_assentos_disponiveis(
    ctx: Context,
    sessao_numero: Optional[int] = None,
) -> str:
    """Lista assentos livres para uma sessão da lista numerada mais recente."""
    session, error = await resolve_session_choice(ctx, sessao_numero)
    if error:
        return error

    url = f"{API_BASE_URL.rstrip('/')}/v1/public/showtimes/{session['showtime_id']}/seats"
    async with httpx.AsyncClient(timeout=20.0) as client:
        response = await get_cinema_api(
            client, url, {}, ctx, "buscar_assentos_disponiveis"
        )
    payload = response.json()
    await ctx.store.set(
        "selected_session",
        {
            "option": session.get("option"),
            "showtime_id": session["showtime_id"],
            "session_label": session_label(session),
            "seats_checked": True,
        },
    )
    seats = payload.get("seats", []) if isinstance(payload, dict) else []
    available = []
    for seat in seats:
        if not isinstance(seat, dict):
            continue
        status = _normalize(str(seat.get("status", "")))
        if status in {"disponivel", "livre", "available"} and not seat.get("reserved"):
            available.append(
                {
                    "seat_code": seat.get("seat_code"),
                    "row_code": seat.get("row_code"),
                    "column_number": seat.get("column_number"),
                    "accessible": seat.get("accessible", False),
                    "seat_type": seat.get("seat_type_name"),
                    "additional_value": seat.get("additional_value", 0),
                }
            )

    return json.dumps(
        {
            "session_option": session.get("option"),
            "session": session_label(session),
            "base_ticket_price": payload.get("base_ticket_price") if isinstance(payload, dict) else None,
            "available_count": len(available),
            "available_seats": available,
        },
        ensure_ascii=False,
        separators=(",", ":"),
    )
