from typing import Optional

from llama_index.core.workflow import Context


def _clean(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


async def resolve_movie_context(
    ctx: Context,
    movie_query: Optional[str] = None,
    *,
    use_saved_movie: bool = True,
) -> Optional[str]:
    """Use and update the active film for this conversation."""
    saved_movie = _clean(await ctx.store.get("current_movie", default=None))
    requested_movie = _clean(movie_query)

    if requested_movie:
        if requested_movie.casefold() != (saved_movie or "").casefold():
            await ctx.store.set("session_options", [])
            await ctx.store.set("selected_session", None)
            await ctx.store.set("pending_reservation", None)
        await ctx.store.set("current_movie", requested_movie)
        return requested_movie

    return saved_movie if use_saved_movie else None
