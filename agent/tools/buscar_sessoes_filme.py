import os
import json
from typing import Optional

import httpx
from llama_index.core.workflow import Context

from agent.tools.compact_responses import compact_showtimes
from agent.tools.location_context import resolve_location_context
from agent.tools.movie_context import resolve_movie_context
from agent.tools.timed_http import get_cinema_api


API_BASE_URL = os.getenv("FRAME24_API_URL", "http://localhost:4000")


async def buscar_sessoes_filmes(
    ctx: Context,
    filme: Optional[str] = None,
    city: Optional[str] = None,
    cinema_query: Optional[str] = None,
    state: Optional[str] = None,
) -> str:
    """Busca sessões por filme usando cidade, UF e cinema do contexto quando omitidos."""
    movie_query = await resolve_movie_context(ctx, filme)
    if not movie_query:
        return "Não há um filme definido nesta conversa. Pergunte qual filme o usuário deseja consultar."

    location = await resolve_location_context(ctx, city, state, cinema_query)
    if not location["city"]:
        return "A cidade não está definida. Pergunte ao usuário em qual cidade deseja buscar sessões."

    params = {
        "city": location["city"],
        "filme_query": movie_query,
    }
    if location["cinema_query"]:
        params["cinema_query"] = location["cinema_query"]
    if location["state"]:
        params["state"] = location["state"]

    async with httpx.AsyncClient(timeout=20.0) as client:
        response = await get_cinema_api(
            client,
            f"{API_BASE_URL.rstrip('/')}/v1/public/showtimes",
            params,
            ctx,
            "buscar_sessoes_filmes",
        )
        compact_result = compact_showtimes(response.json())
        sessions = json.loads(compact_result).get("sessions", [])
        await ctx.store.set("session_options", sessions)
        await ctx.store.set("selected_session", None)
        await ctx.store.set("pending_reservation", None)
        return compact_result
