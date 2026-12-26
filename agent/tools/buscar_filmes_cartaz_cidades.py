import os
from typing import Optional

import httpx
from llama_index.core.workflow import Context

from agent.tools.compact_responses import compact_movies
from agent.tools.location_context import resolve_location_context
from agent.tools.movie_context import resolve_movie_context
from agent.tools.timed_http import get_cinema_api


API_BASE_URL = os.getenv("FRAME24_API_URL", "http://localhost:4000")


async def buscar_filmes_cartaz(
    ctx: Context,
    city: Optional[str] = None,
    state: Optional[str] = None,
    filme_query: Optional[str] = None,
    cinema_query: Optional[str] = None,
) -> str:
    """Lista filmes e resumo de sessões; use buscar_sessoes_filmes para horários detalhados."""
    location = await resolve_location_context(ctx, city, state, cinema_query)
    if not location["city"]:
        return "A cidade não está definida. Pergunte ao usuário em qual cidade deseja buscar os filmes em cartaz."

    params = {"city": location["city"]}
    if location["state"]:
        params["state"] = location["state"]
    if filme_query and filme_query.strip():
        movie_query = await resolve_movie_context(ctx, filme_query)
        params["filme_query"] = movie_query
    if location["cinema_query"]:
        params["cinema_query"] = location["cinema_query"]

    async with httpx.AsyncClient(timeout=20.0) as client:
        response = await get_cinema_api(
            client,
            f"{API_BASE_URL.rstrip('/')}/v1/public/movies",
            params,
            ctx,
            "buscar_filmes_cartaz",
        )
        return compact_movies(response.json())
