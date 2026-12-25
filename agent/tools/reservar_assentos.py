import os
import re
import unicodedata
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

import httpx
from llama_index.core.workflow import Context

from agent.tools.session_selection import resolve_session_choice, session_label
from agent.tools.timed_http import (
    delete_cinema_api,
    get_cinema_api,
    post_cinema_api,
)


API_BASE_URL = os.getenv("FRAME24_API_URL", "http://localhost:4000")


def _normalize(value: str) -> str:
    normalized = "".join(
        char
        for char in unicodedata.normalize("NFD", value.casefold())
        if unicodedata.category(char) != "Mn"
    )
    return " ".join(re.findall(r"[a-z0-9]+", normalized))


def _is_explicit_confirmation(message: str) -> bool:
    """Recognize a clear affirmative confirmation despite punctuation/wording variants."""
    normalized = _normalize(message)
    if not normalized:
        return False
    words = set(normalized.split())
    if "nao" in words or words & {"cancela", "cancelar", "desisto"}:
        return False

    exact_confirmations = {
        "sim",
        "confirmo",
        "confirmado",
        "confirmada",
        "autorizo",
        "pode",
        "ok",
    }
    if normalized in exact_confirmations:
        return True

    affirmative = bool(words & {"sim", "confirmo", "confirmar", "confirmado", "confirmada", "autorizo"})
    reservation_action = bool(words & {"reservar", "reserva", "confirmo", "confirmar", "confirmado", "confirmada"})
    permission = "pode" in words and bool(words & {"reservar", "reserva", "confirmar", "fazer", "seguir"})
    return permission or (affirmative and reservation_action)


def _price(value: object) -> float:
    try:
        return float(value or 0)
    except (TypeError, ValueError):
        return 0.0


async def preparar_reserva_assentos(
    ctx: Context,
    assentos: list[str],
    sessao_numero: int | None = None,
) -> str:
    """Valida assentos e usa a sessão escolhida no contexto quando omitida."""
    if not assentos:
        return "Peça à pessoa os códigos dos assentos, como A1 e A2."
    seat_codes = [seat.strip().upper() for seat in assentos]
    if len(set(seat_codes)) != len(seat_codes):
        return "Há assentos repetidos na seleção. Peça uma lista sem duplicatas."

    session, error = await resolve_session_choice(ctx, sessao_numero)
    if error:
        return error
    active = await ctx.store.get("active_reservation", default=None)
    if isinstance(active, dict):
        return (
            f"Esta conversa já tem uma reserva temporária ativa para os assentos "
            f"{', '.join(active.get('seat_codes', []))}. Pergunte se a pessoa quer "
            "liberar essa reserva antes de preparar outra."
        )

    url = f"{API_BASE_URL.rstrip('/')}/v1/public/showtimes/{session['showtime_id']}/seats"
    async with httpx.AsyncClient(timeout=20.0) as client:
        response = await get_cinema_api(
            client, url, {}, ctx, "preparar_reserva_assentos"
        )
    payload = response.json()
    seats = payload.get("seats", []) if isinstance(payload, dict) else []
    seat_by_code = {
        str(seat.get("seat_code", "")).upper(): seat
        for seat in seats
        if isinstance(seat, dict)
    }
    selected = [seat_by_code.get(code) for code in seat_codes]
    if any(seat is None for seat in selected):
        missing = [code for code, seat in zip(seat_codes, selected) if seat is None]
        return f"Não encontrei estes assentos nessa sala: {', '.join(missing)}. Consulte o mapa atualizado."

    unavailable = [
        code
        for code, seat in zip(seat_codes, selected)
        if _normalize(str(seat.get("status", "")))
        not in {"disponivel", "livre", "available"}
        or seat.get("reserved")
    ]
    if unavailable:
        return f"Estes assentos não estão mais disponíveis: {', '.join(unavailable)}. Consulte os assentos atualizados."

    base_price = _price(payload.get("base_ticket_price")) if isinstance(payload, dict) else 0.0
    total_price = sum(
        base_price + _price(seat.get("additional_value")) for seat in selected
    )
    pending = {
        "option": session.get("option", sessao_numero),
        "showtime_id": session["showtime_id"],
        "session_label": session_label(session),
        "seat_codes": seat_codes,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "request_id": await ctx.store.get("request_id", default=""),
        "total_price": round(total_price, 2),
    }
    await ctx.store.set("pending_reservation", pending)

    seat_summary = ", ".join(seat_codes)
    price_summary = (
        f" Valor base estimado dos ingressos: R$ {total_price:.2f}, sem considerar meia-entrada ou eventuais taxas."
        if total_price > 0
        else ""
    )
    return (
        f"Resumo do pedido: assentos **{seat_summary}** na **sessão {pending['option']}** "
        f"({session_label(session)}).{price_summary} "
        "Para bloquear esses lugares por 15 minutos, confirme explicitamente. Vou verificar a disponibilidade novamente antes de reservar."
    )


async def confirmar_reserva_assentos(ctx: Context) -> str:
    """Efetiva a reserva somente após confirmação clara na mensagem atual."""
    pending = await ctx.store.get("pending_reservation", default=None)
    if not isinstance(pending, dict):
        return "Não há uma reserva pendente de confirmação nesta conversa."

    current_request_id = await ctx.store.get("request_id", default="")
    if pending.get("request_id") == current_request_id:
        return "Mostre primeiro o resumo da sessão, assentos e valor. Aguarde uma confirmação em uma mensagem seguinte antes de efetivar a reserva."

    last_message = str(await ctx.store.get("last_user_message", default=""))
    if not _is_explicit_confirmation(last_message):
        return "Ainda não recebi uma confirmação explícita para os assentos selecionados. Pergunte se a pessoa confirma a reserva."

    conversation_id = await ctx.store.get("conversation_id", default=None)
    if not isinstance(conversation_id, str):
        return "Não consegui identificar esta conversa para concluir a reserva."

    url = (
        f"{API_BASE_URL.rstrip('/')}/v1/public/showtimes/"
        f"{pending['showtime_id']}/reservations"
    )
    body = {
        "conversation_id": conversation_id,
        "seat_codes": pending["seat_codes"],
        "confirmed": True,
    }
    async with httpx.AsyncClient(timeout=20.0) as client:
        response = await post_cinema_api(
            client, url, body, ctx, "confirmar_reserva_assentos"
        )
    reservation = response.json()
    active = {
        "showtime_id": reservation["showtime_id"],
        "session_label": pending["session_label"],
        "seat_codes": reservation["seat_codes"],
        "reservation_uuid": reservation["reservation_uuid"],
        "expires_at": reservation["expires_at"],
    }
    await ctx.store.set("active_reservation", active)
    await ctx.store.set("pending_reservation", None)
    expires_local = datetime.fromisoformat(
        str(active["expires_at"]).replace("Z", "+00:00")
    ).astimezone(ZoneInfo("America/Bahia"))
    return (
        f"Reserva confirmada para os assentos **{', '.join(active['seat_codes'])}** "
        f"na **sessão {pending['option']}** ({pending['session_label']}). "
        f"Ela fica ativa até **{expires_local:%d/%m às %H:%M}**. "
        "Isso reserva os lugares, mas ainda não conclui a compra dos ingressos."
    )


async def cancelar_reserva_assentos(ctx: Context) -> str:
    """Cancela a seleção pendente ou libera uma reserva temporária desta conversa."""
    pending = await ctx.store.get("pending_reservation", default=None)
    active = await ctx.store.get("active_reservation", default=None)
    if isinstance(pending, dict):
        await ctx.store.set("pending_reservation", None)
        return "A seleção pendente foi cancelada. Nenhum assento chegou a ser bloqueado."
    if not isinstance(active, dict):
        return "Não há reserva ativa nesta conversa para cancelar."

    conversation_id = await ctx.store.get("conversation_id", default=None)
    if not isinstance(conversation_id, str):
        return "Não consegui identificar esta conversa para liberar a reserva."
    url = (
        f"{API_BASE_URL.rstrip('/')}/v1/public/showtimes/"
        f"{active['showtime_id']}/reservations"
    )
    async with httpx.AsyncClient(timeout=20.0) as client:
        response = await delete_cinema_api(
            client,
            url,
            {"conversation_id": conversation_id},
            ctx,
            "cancelar_reserva_assentos",
        )
    result = response.json()
    await ctx.store.set("active_reservation", None)
    await ctx.store.set("pending_reservation", None)
    if isinstance(result, dict) and result.get("released"):
        return "A reserva temporária foi liberada."
    return "Essa reserva já expirou ou não está mais ativa."
