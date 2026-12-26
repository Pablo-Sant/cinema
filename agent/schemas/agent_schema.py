from typing import Any

from pydantic import BaseModel, Field


class PendingSeatReservation(BaseModel):
    option: int
    showtime_id: str
    session_label: str
    seat_codes: list[str]
    created_at: str
    request_id: str
    total_price: float | None = None


class ActiveSeatReservation(BaseModel):
    showtime_id: str
    session_label: str
    seat_codes: list[str]
    reservation_uuid: str
    expires_at: str


class SelectedSession(BaseModel):
    option: int
    showtime_id: str
    session_label: str
    seats_checked: bool = False


class AgentContext(BaseModel):
    city: str | None = Field(default=None, max_length=120)
    state: str | None = Field(default=None, min_length=2, max_length=2)
    cinema_query: str | None = Field(default=None, max_length=160)
    movie_query: str | None = Field(default=None, max_length=200)
    session_options: list[dict[str, Any]] = Field(default_factory=list, max_length=100)
    selected_session: SelectedSession | None = None
    pending_reservation: PendingSeatReservation | None = None
    active_reservation: ActiveSeatReservation | None = None


class AgentInput(BaseModel):
    message: str
    conversation_id: str | None = Field(default=None, min_length=1, max_length=120)
    context: AgentContext = Field(default_factory=AgentContext)


class AgentResponse(BaseModel):
    response: str
    conversation_id: str
    context: AgentContext
