import os
from typing import Optional

import httpx
from llama_index.core.workflow import Context

from agent.tools.compact_responses import compact_cinemas
from agent.tools.location_context import resolve_location_context
from agent.tools.timed_http import get_cinema_api


async def buscar_cinemas_cidade(
    ctx: Context,
    city: Optional[str] = None,
    state: Optional[str] = None,
    cinema_query: Optional[str] = None,
) -> str:
    """Busca cinemas ativos, reutilizando a cidade atual quando city é omitida."""
    location = await resolve_location_context(
        ctx,
        city,
        state,
        cinema_query,
        use_saved_cinema=False,
    )
    if not location["city"]:
        return "A cidade não está definida. Pergunte ao usuário em qual cidade deseja buscar cinemas."

    params = {"city": location["city"]}
    if location["state"]:
        params["state"] = location["state"]
    if cinema_query and location["cinema_query"]:
        params["cinema_query"] = location["cinema_query"]

    api_base_url = os.getenv("FRAME24_API_URL", "http://localhost:4000").rstrip("/")
    async with httpx.AsyncClient(timeout=20.0) as client:
        response = await get_cinema_api(
            client,
            f"{api_base_url}/v1/public/cinemas",
            params,
            ctx,
            "buscar_cinemas_cidade",
        )
        return compact_cinemas(response.json())
