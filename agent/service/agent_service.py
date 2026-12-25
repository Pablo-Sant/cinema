import logging
import json
from time import monotonic
from urllib.error import HTTPError
from uuid import uuid4

import httpx
from llama_index.core.agent.workflow import ToolCall, ToolCallResult
from llama_index.core.agent.workflow.workflow_events import AgentStream
from llama_index.core.workflow import Context

from agent.core.agent_config import agent
from agent.core.llm_pricing import estimate_anthropic_cost_usd
from agent.schemas.agent_schema import AgentContext


logger = logging.getLogger(__name__)
SAFE_TOOL_ARGUMENTS = {
    "city",
    "state",
    "cinema_query",
    "filme_query",
    "filme",
    "date",
    "cinema_id",
    "movie_id",
    "showtime_id",
    "sessao_numero",
    "assentos",
    "confirmar",
}


def _safe_tool_arguments(arguments: dict) -> str:
    safe_arguments = {
        key: value
        for key, value in arguments.items()
        if key in SAFE_TOOL_ARGUMENTS
    }
    return json.dumps(safe_arguments, ensure_ascii=False, default=str)


def _log_text(value: str, limit: int) -> str:
    """Mantém pergunta/resposta pesquisáveis sem permitir linhas de log gigantes."""
    text = value if len(value) <= limit else f"{value[:limit]}… [texto truncado]"
    return json.dumps(text, ensure_ascii=False)


def _extract_token_usage(raw) -> dict[str, int | str | None] | None:
    """Normaliza o uso de tokens retornado pela Anthropic ou pelo Groq."""
    if raw is None:
        return None
    if hasattr(raw, "model_dump"):
        raw = raw.model_dump(exclude_none=True)
    if not isinstance(raw, dict):
        return None

    event_type = raw.get("type")
    provider_request_id = raw.get("id")
    usage = raw.get("usage")
    provider = "Anthropic" if event_type in {"message", "message_delta"} else None
    if not isinstance(usage, dict):
        groq_details = raw.get("x_groq")
        if isinstance(groq_details, dict):
            usage = groq_details.get("usage")
            provider_request_id = provider_request_id or groq_details.get("id")
            provider = "Groq"
    elif provider is None and (
        "prompt_tokens" in usage or "completion_tokens" in usage
    ):
        provider = "Groq"

    # No streaming da Anthropic, os dados finais chegam em message_delta.
    # Ignora eventos de conteúdo e message_start para contar cada chamada uma vez.
    if event_type and event_type not in {"message", "message_delta"} and provider != "Groq":
        return None
    if hasattr(usage, "model_dump"):
        usage = usage.model_dump(exclude_none=True)
    if not isinstance(usage, dict):
        return None

    uncached_input_tokens = usage.get("input_tokens", usage.get("prompt_tokens"))
    output_tokens = usage.get("completion_tokens", usage.get("output_tokens"))
    cache_creation_details = usage.get("cache_creation") or {}
    if hasattr(cache_creation_details, "model_dump"):
        cache_creation_details = cache_creation_details.model_dump(exclude_none=True)
    if not isinstance(cache_creation_details, dict):
        cache_creation_details = {}
    cache_creation_tokens = usage.get("cache_creation_input_tokens", 0)
    cache_read_tokens = usage.get("cache_read_input_tokens", 0)
    cache_write_5m_tokens = usage.get(
        "cache_creation_5m_input_tokens",
        cache_creation_details.get("ephemeral_5m_input_tokens", 0),
    )
    cache_write_1h_tokens = usage.get(
        "cache_creation_1h_input_tokens",
        cache_creation_details.get("ephemeral_1h_input_tokens", 0),
    )
    total_tokens = usage.get("total_tokens")
    if not isinstance(uncached_input_tokens, int) or not isinstance(output_tokens, int):
        return None
    if not isinstance(cache_creation_tokens, int):
        cache_creation_tokens = 0
    if not isinstance(cache_read_tokens, int):
        cache_read_tokens = 0
    if not isinstance(cache_write_5m_tokens, int):
        cache_write_5m_tokens = 0
    if not isinstance(cache_write_1h_tokens, int):
        cache_write_1h_tokens = 0
    if cache_creation_tokens and not (cache_write_5m_tokens or cache_write_1h_tokens):
        # O Anthropic SDK antigo pode expor apenas o agregado. O cache padrão dura 5 min.
        cache_write_5m_tokens = cache_creation_tokens
    input_tokens = uncached_input_tokens + cache_creation_tokens + cache_read_tokens
    if not isinstance(total_tokens, int):
        total_tokens = input_tokens + output_tokens
    return {
        "input_tokens": input_tokens,
        "uncached_input_tokens": uncached_input_tokens,
        "cache_creation_input_tokens": cache_creation_tokens,
        "cache_write_5m_tokens": cache_write_5m_tokens,
        "cache_write_1h_tokens": cache_write_1h_tokens,
        "cache_read_input_tokens": cache_read_tokens,
        "output_tokens": output_tokens,
        "total_tokens": total_tokens,
        "provider_request_id": provider_request_id,
        "provider": provider,
    }


def _format_usd_cost(value: float | None) -> str:
    return f"{value:.7f}" if value is not None else "indisponivel"


def _tool_error_details(tool_output) -> str:
    exception = tool_output.exception
    if exception is None:
        return (tool_output.content or "Erro sem detalhes")[:1200]

    details = f"{type(exception).__name__}: {exception or 'sem mensagem'}"
    request = getattr(exception, "request", None)
    if request is not None:
        url = request.url
        # Registra somente host, porta e caminho; a query pode conter dados do usuário.
        target = f"{url.scheme}://{url.host}"
        if url.port is not None:
            target += f":{url.port}"
        target += url.path
        details += f"; destino={request.method} {target}"

    if isinstance(exception, httpx.ConnectError):
        details += (
            "; causa=conexão recusada ou servidor inacessível. "
            "Confira FRAME24_API_URL, a porta publicada da API e se o serviço está ativo"
        )
        cause = exception.__cause__
        if cause is not None:
            details += f"; detalhe_conexao={type(cause).__name__}: {cause}"
    elif isinstance(exception, httpx.TimeoutException):
        details += "; causa=tempo limite ao aguardar a API do cinema"
    elif isinstance(exception, httpx.NetworkError):
        details += "; causa=falha de rede ao acessar a API do cinema"

    if isinstance(exception, HTTPError):
        try:
            response_body = exception.read().decode("utf-8", errors="replace")
        except Exception:
            response_body = ""
        if response_body:
            details += f"; resposta_http={response_body[:800]}"
    else:
        response = getattr(exception, "response", None)
        if response is not None:
            status_code = getattr(response, "status_code", None)
            response_body = getattr(response, "text", "")
            if status_code is not None:
                details += f"; status_http={status_code}"
            if response_body:
                details += f"; resposta_http={response_body[:800]}"
    return details[:1600]


class AgentService:
    @staticmethod
    async def enviar_mensagem(
        mensagem: str,
        conversation_id: str | None = None,
        app_context: AgentContext | None = None,
    ):
        request_id = uuid4().hex[:12]
        active_conversation_id = conversation_id or str(uuid4())
        started_at = monotonic()
        tool_started_at: dict[str, float] = {}
        active_tool_ids: set[str] = set()
        pending_llm_started_at: float | None = None
        tool_calls = 0
        tool_names: list[str] = []
        llm_calls_with_usage = 0
        total_input_tokens = 0
        total_output_tokens = 0
        total_llm_tokens = 0
        # A quantidade de chamadas distingue custo acumulado zero de uso ausente.
        total_estimated_cost_usd: float | None = 0.0
        seen_provider_request_ids: set[str] = set()
        context = app_context or AgentContext()
        location = context.model_dump()
        workflow_context = Context(agent)
        await workflow_context.store.set("request_id", request_id)
        await workflow_context.store.set("current_city", location["city"])
        await workflow_context.store.set("current_state", location["state"])
        await workflow_context.store.set("current_cinema", location["cinema_query"])
        await workflow_context.store.set("current_movie", location["movie_query"])
        await workflow_context.store.set(
            "session_options", location["session_options"]
        )
        await workflow_context.store.set(
            "selected_session", location["selected_session"]
        )
        await workflow_context.store.set(
            "pending_reservation",
            location["pending_reservation"],
        )
        await workflow_context.store.set(
            "active_reservation",
            location["active_reservation"],
        )
        await workflow_context.store.set("conversation_id", active_conversation_id)
        await workflow_context.store.set("last_user_message", mensagem)
        await workflow_context.store.set("state", {"localizacao_atual": location})

        logger.info(
            "Requisição do agente iniciada id_requisicao=%s id_conversa=%s contexto=%s",
            request_id,
            active_conversation_id,
            json.dumps(location, ensure_ascii=False),
        )
        logger.info(
            "Pergunta do usuário id_requisicao=%s id_conversa=%s pergunta=%s",
            request_id,
            active_conversation_id,
            _log_text(mensagem, 1500),
        )
        context_lines = []
        session_options = location.get("session_options") or []
        if session_options:
            options_text = []
            for option in session_options:
                if not isinstance(option, dict):
                    continue
                cinema = option.get("cinema") or {}
                room = option.get("room") or {}
                options_text.append(
                    f"{option.get('option')}: {option.get('date')} {option.get('time')}, "
                    f"{option.get('format')}, {option.get('audio') or option.get('language')}, "
                    f"{cinema.get('name', '')}, sala {room.get('name', '')}"
                )
            if options_text:
                context_lines.append(
                    "Lista numerada de sessões mais recente: "
                    + " | ".join(options_text)
                )
        selected_session = location.get("selected_session")
        if selected_session:
            context_lines.append(
                "Sessão atualmente selecionada para a consulta de assentos: "
                f"opção {selected_session['option']}, "
                f"{selected_session['session_label']}. "
                + (
                    "O mapa de assentos dessa sessão já foi consultado. Se a mensagem atual trouxer apenas códigos de assento, use essa sessão sem perguntar de novo."
                    if selected_session["seats_checked"]
                    else ""
                )
            )
        pending_reservation = location.get("pending_reservation")
        if pending_reservation:
            context_lines.append(
                "Existe uma reserva pendente de confirmação para "
                f"a sessão {pending_reservation['option']} e os assentos "
                f"{', '.join(pending_reservation['seat_codes'])}. "
                "Só efetive se a mensagem atual confirmar claramente."
            )
        active_reservation = location.get("active_reservation")
        if active_reservation:
            context_lines.append(
                "Existe uma reserva temporária ativa para "
                f"os assentos {', '.join(active_reservation['seat_codes'])} "
                f"na sessão {active_reservation['session_label']}."
            )
        agent_message = (
            "Contexto de seleção desta conversa (use quando a mensagem atual for continuação):\n"
            + "\n".join(context_lines)
            + f"\n\nMensagem atual do usuário: {mensagem}"
            if context_lines
            else mensagem
        )
        pending_llm_started_at = monotonic()
        handler = agent.run(user_msg=agent_message, ctx=workflow_context)

        try:
            async for event in handler.stream_events():
                if isinstance(event, ToolCall):
                    tool_calls += 1
                    active_tool_ids.add(event.tool_id)
                    tool_names.append(event.tool_name)
                    tool_started_at[event.tool_id] = monotonic()
                    logger.info(
                        "Ferramenta chamada id=%s nome=%s argumentos=%s",
                        request_id,
                        event.tool_name,
                        _safe_tool_arguments(event.tool_kwargs),
                    )
                elif isinstance(event, ToolCallResult):
                    active_tool_ids.discard(event.tool_id)
                    tool_started = tool_started_at.pop(event.tool_id, None)
                    tool_duration_ms = (
                        round((monotonic() - tool_started) * 1000)
                        if tool_started is not None
                        else None
                    )
                    failed = event.tool_output.is_error
                    log_method = logger.warning if failed else logger.info
                    log_method(
                        "Ferramenta %s id=%s nome=%s duracao_ms=%s%s",
                        "falhou" if failed else "concluiu",
                        request_id,
                        event.tool_name,
                        tool_duration_ms,
                        f" erro={_tool_error_details(event.tool_output)}"
                        if failed
                        else "",
                    )
                    if not active_tool_ids and pending_llm_started_at is None:
                        pending_llm_started_at = monotonic()
                elif isinstance(event, AgentStream):
                    usage = _extract_token_usage(event.raw)
                    if usage is not None:
                        provider_request_id = usage.get("provider_request_id")
                        if (
                            isinstance(provider_request_id, str)
                            and provider_request_id in seen_provider_request_ids
                        ):
                            continue
                        if isinstance(provider_request_id, str):
                            seen_provider_request_ids.add(provider_request_id)
                        llm_latency_ms = (
                            round((monotonic() - pending_llm_started_at) * 1000)
                            if pending_llm_started_at is not None
                            else None
                        )
                        pending_llm_started_at = None
                        model_name = getattr(agent.llm, "model", "desconhecido")
                        call_cost = estimate_anthropic_cost_usd(
                            model=model_name,
                            uncached_input_tokens=usage["uncached_input_tokens"],
                            output_tokens=usage["output_tokens"],
                            cache_write_5m_tokens=usage["cache_write_5m_tokens"],
                            cache_write_1h_tokens=usage["cache_write_1h_tokens"],
                            cache_read_tokens=usage["cache_read_input_tokens"],
                        )
                        if call_cost is None:
                            total_estimated_cost_usd = None
                        elif total_estimated_cost_usd is not None:
                            total_estimated_cost_usd += call_cost["total_cost_usd"]
                        llm_calls_with_usage += 1
                        total_input_tokens += usage["input_tokens"]
                        total_output_tokens += usage["output_tokens"]
                        total_llm_tokens += usage["total_tokens"]
                        logger.info(
                            "LLM chamada id=%s numero=%s fase=%s provedor=%s modelo=%s latencia_llm_ms=%s tokens_entrada=%s tokens_saida=%s custo_estimado_usd=%s%s",
                            request_id,
                            llm_calls_with_usage,
                            "decisao_inicial" if llm_calls_with_usage == 1 else "apos_ferramenta",
                            usage.get("provider") or type(agent.llm).__name__,
                            model_name,
                            llm_latency_ms if llm_latency_ms is not None else "indisponivel",
                            usage["input_tokens"],
                            usage["output_tokens"],
                            _format_usd_cost(call_cost["total_cost_usd"] if call_cost else None),
                            (
                                f" cache_leitura_tokens={usage['cache_read_input_tokens']}"
                                if usage["cache_read_input_tokens"]
                                else ""
                            ),
                        )

            response = await handler
        except Exception:
            logger.exception(
                "Falha na requisição do agente id_requisicao=%s id_conversa=%s duracao_ms=%s chamadas_ferramentas=%s",
                request_id,
                active_conversation_id,
                round((monotonic() - started_at) * 1000),
                tool_calls,
            )
            logger.warning(
            "Resumo da falha id=%s ferramentas=%s tokens_entrada=%s tokens_saida=%s custo_estimado_usd=%s",
                request_id,
                ",".join(tool_names) or "nenhuma",
                total_input_tokens if llm_calls_with_usage else "indisponivel",
                total_output_tokens if llm_calls_with_usage else "indisponivel",
                _format_usd_cost(
                    total_estimated_cost_usd if llm_calls_with_usage else None
                ),
            )
            raise

        texto = response.response.content or ""
        updated_context = AgentContext(
            city=await workflow_context.store.get("current_city", default=None),
            state=await workflow_context.store.get("current_state", default=None),
            cinema_query=await workflow_context.store.get(
                "current_cinema", default=None
            ),
            movie_query=await workflow_context.store.get("current_movie", default=None),
            session_options=await workflow_context.store.get(
                "session_options", default=[]
            ),
            selected_session=await workflow_context.store.get(
                "selected_session", default=None
            ),
            pending_reservation=await workflow_context.store.get(
                "pending_reservation", default=None
            ),
            active_reservation=await workflow_context.store.get(
                "active_reservation", default=None
            ),
        )
        logger.info(
            "Resposta do agente id_requisicao=%s id_conversa=%s resposta=%s",
            request_id,
            active_conversation_id,
            _log_text(texto, 2500),
        )
        logger.info(
            "Requisição concluída id=%s duracao_ms=%s ferramentas=%s chamadas_ferramentas=%s contexto=%s tokens=%s (entrada=%s saida=%s) custo_estimado_usd=%s",
            request_id,
            round((monotonic() - started_at) * 1000),
            ",".join(tool_names) or "nenhuma",
            tool_calls,
            json.dumps(updated_context.model_dump(), ensure_ascii=False),
            total_llm_tokens if llm_calls_with_usage else "indisponivel",
            total_input_tokens if llm_calls_with_usage else "indisponivel",
            total_output_tokens if llm_calls_with_usage else "indisponivel",
            _format_usd_cost(
                total_estimated_cost_usd if llm_calls_with_usage else None
            ),
        )
        return {
            "response": texto,
            "conversation_id": active_conversation_id,
            "context": updated_context,
        }
