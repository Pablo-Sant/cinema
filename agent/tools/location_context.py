from typing import Optional

from llama_index.core.workflow import Context


def _clean(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


def _normalized(value: Optional[str]) -> Optional[str]:
    return value.casefold() if value else None


async def resolve_location_context(
    ctx: Context,
    city: Optional[str] = None,
    state: Optional[str] = None,
    cinema_query: Optional[str] = None,
    *,
    use_saved_cinema: bool = True,
) -> dict[str, Optional[str]]:
    """Resolve explicit location filters against the context of this chat."""
    saved_city = _clean(await ctx.store.get("current_city", default=None))
    saved_state = _clean(await ctx.store.get("current_state", default=None))
    saved_cinema = _clean(await ctx.store.get("current_cinema", default=None))

    requested_city = _clean(city)
    requested_state = _clean(state)
    requested_cinema = _clean(cinema_query)

    city_changed = bool(
        requested_city
        and _normalized(requested_city) != _normalized(saved_city)
    )
    state_changed = bool(
        requested_state
        and _normalized(requested_state) != _normalized(saved_state)
    )
    cinema_changed = bool(
        requested_cinema
        and _normalized(requested_cinema) != _normalized(saved_cinema)
    )

    if requested_city:
        await ctx.store.set("current_city", requested_city)
        saved_city = requested_city

    if requested_state:
        await ctx.store.set("current_state", requested_state.upper())
        saved_state = requested_state.upper()

    if city_changed and not requested_state:
        saved_state = None
        await ctx.store.set("current_state", None)

    if city_changed or state_changed:
        saved_cinema = None
        await ctx.store.set("current_cinema", None)

    if requested_cinema:
        await ctx.store.set("current_cinema", requested_cinema)
        saved_cinema = requested_cinema

    if city_changed or state_changed or cinema_changed:
        await ctx.store.set("session_options", [])
        await ctx.store.set("selected_session", None)
        await ctx.store.set("pending_reservation", None)

    return {
        "city": requested_city or saved_city,
        "state": requested_state.upper() if requested_state else saved_state,
        "cinema_query": requested_cinema
        or (saved_cinema if use_saved_cinema else None),
    }
