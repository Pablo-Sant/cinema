from typing import Any

from llama_index.core.workflow import Context


async def resolve_session_choice(
    ctx: Context,
    option: int | None,
) -> tuple[dict[str, Any] | None, str | None]:
    options = await ctx.store.get("session_options", default=[])
    if not isinstance(options, list) or not options:
        return None, "Ainda não há uma lista de sessões nesta conversa. Busque os horários primeiro."

    if option is None:
        selected_session = await ctx.store.get("selected_session", default=None)
        if isinstance(selected_session, dict) and selected_session.get("showtime_id"):
            selected = next(
                (
                    item
                    for item in options
                    if isinstance(item, dict)
                    and item.get("showtime_id") == selected_session["showtime_id"]
                ),
                selected_session,
            )
        elif len(options) == 1:
            selected = options[0]
        else:
            return None, "Peça à pessoa que escolha uma das sessões numeradas que você mostrou mais recentemente."
    else:
        selected = next(
            (
                item
                for item in options
                if isinstance(item, dict) and item.get("option") == option
            ),
            None,
        )

    if not isinstance(selected, dict) or not selected.get("showtime_id"):
        available = ", ".join(
            str(item.get("option"))
            for item in options
            if isinstance(item, dict) and item.get("option") is not None
        )
        return None, f"Essa opção não está na lista mais recente. Opções disponíveis: {available or 'nenhuma'}."

    return selected, None


def session_label(session: dict[str, Any]) -> str:
    details = [
        str(session.get("date") or "data não informada"),
        str(session.get("time") or "horário não informado"),
        str(session.get("format") or "formato não informado"),
        str(session.get("audio") or session.get("language") or "áudio não informado"),
    ]
    room = session.get("room")
    cinema = session.get("cinema")
    if isinstance(room, dict) and room.get("name"):
        details.append(f"Sala {room['name']}")
    if isinstance(cinema, dict) and cinema.get("name"):
        details.append(str(cinema["name"]))
    return " · ".join(details)
