import logging
from time import perf_counter
from urllib.parse import urlsplit

import httpx
from llama_index.core.workflow import Context


# Reuses the explicitly configured application logger, which writes to console
# and agent/logs/agent.log.
logger = logging.getLogger("agent.service.agent_service")


async def get_cinema_api(
    client: httpx.AsyncClient,
    url: str,
    params: dict[str, str],
    ctx: Context,
    tool_name: str,
) -> httpx.Response:
    """Faz GET à API do cinema, correlacionando e medindo a ida e a volta HTTP."""
    request_id = await ctx.store.get("request_id", default="sem_id")
    route = urlsplit(url).path
    started_at = perf_counter()
    logger.info(
        "Chamada HTTP à API do cinema iniciada id_requisicao=%s ferramenta=%s rota=%s",
        request_id,
        tool_name,
        route,
    )

    try:
        response = await client.get(
            url,
            params=params,
            headers={"x-request-id": request_id},
        )
    except Exception as error:
        logger.warning(
            "Chamada HTTP à API do cinema falhou id_requisicao=%s ferramenta=%s rota=%s duracao_http_ms=%s erro=%s",
            request_id,
            tool_name,
            route,
            round((perf_counter() - started_at) * 1000),
            type(error).__name__,
        )
        raise

    logger.info(
        "Resposta HTTP da API do cinema id_requisicao=%s ferramenta=%s rota=%s status=%s duracao_http_ms=%s",
        request_id,
        tool_name,
        route,
        response.status_code,
        round((perf_counter() - started_at) * 1000),
    )
    response.raise_for_status()
    return response


async def post_cinema_api(
    client: httpx.AsyncClient,
    url: str,
    json_body: dict,
    ctx: Context,
    tool_name: str,
) -> httpx.Response:
    request_id = await ctx.store.get("request_id", default="sem_id")
    route = urlsplit(url).path
    started_at = perf_counter()
    logger.info(
        "Chamada HTTP à API do cinema iniciada id_requisicao=%s ferramenta=%s metodo=POST rota=%s",
        request_id,
        tool_name,
        route,
    )
    try:
        response = await client.post(
            url,
            json=json_body,
            headers={"x-request-id": request_id},
        )
    except Exception as error:
        logger.warning(
            "Chamada HTTP à API do cinema falhou id_requisicao=%s ferramenta=%s metodo=POST rota=%s duracao_http_ms=%s erro=%s",
            request_id,
            tool_name,
            route,
            round((perf_counter() - started_at) * 1000),
            type(error).__name__,
        )
        raise

    logger.info(
        "Resposta HTTP da API do cinema id_requisicao=%s ferramenta=%s metodo=POST rota=%s status=%s duracao_http_ms=%s",
        request_id,
        tool_name,
        route,
        response.status_code,
        round((perf_counter() - started_at) * 1000),
    )
    response.raise_for_status()
    return response


async def delete_cinema_api(
    client: httpx.AsyncClient,
    url: str,
    json_body: dict,
    ctx: Context,
    tool_name: str,
) -> httpx.Response:
    request_id = await ctx.store.get("request_id", default="sem_id")
    route = urlsplit(url).path
    started_at = perf_counter()
    logger.info(
        "Chamada HTTP à API do cinema iniciada id_requisicao=%s ferramenta=%s metodo=DELETE rota=%s",
        request_id,
        tool_name,
        route,
    )
    try:
        response = await client.request(
            "DELETE",
            url,
            json=json_body,
            headers={"x-request-id": request_id},
        )
    except Exception as error:
        logger.warning(
            "Chamada HTTP à API do cinema falhou id_requisicao=%s ferramenta=%s metodo=DELETE rota=%s duracao_http_ms=%s erro=%s",
            request_id,
            tool_name,
            route,
            round((perf_counter() - started_at) * 1000),
            type(error).__name__,
        )
        raise

    logger.info(
        "Resposta HTTP da API do cinema id_requisicao=%s ferramenta=%s metodo=DELETE rota=%s status=%s duracao_http_ms=%s",
        request_id,
        tool_name,
        route,
        response.status_code,
        round((perf_counter() - started_at) * 1000),
    )
    response.raise_for_status()
    return response
