import os
from typing import Optional

import httpx
from llama_index.core.workflow import Context

from agent.tools.movie_context import resolve_movie_context
from agent.tools.timed_http import get_cinema_api


API_BASE_URL = os.getenv("FRAME24_API_URL", "http://localhost:4000")


async def buscar_informacoes_filmes(
    ctx: Context,
    filme_query: Optional[str] = None,
) -> str:
    """Busca dados gerais de filmes pelo título, sem exigir cidade ou cinema.

    Retorna uma lista JSON de correspondências com sinopse, elenco,
    classificação indicativa, avaliação e URLs de imagens quando cadastradas.
    """
    query = await resolve_movie_context(ctx, filme_query)
    if not query:
        return "Não há um filme definido nesta conversa. Pergunte qual filme o usuário quer conhecer."

    params = {"filme_query": query}
    async with httpx.AsyncClient(timeout=20.0) as client:
        response = await get_cinema_api(
            client,
            f"{API_BASE_URL.rstrip('/')}/v1/public/movie-information",
            params,
            ctx,
            "buscar_informacoes_filmes",
        )
        return response.text
