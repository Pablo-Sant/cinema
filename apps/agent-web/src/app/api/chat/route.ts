import { NextResponse } from "next/server";

export const runtime = "nodejs";

const MAX_MESSAGE_LENGTH = 2000;

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "INVALID_JSON", response: "Não consegui ler a mensagem." },
      { status: 400 },
    );
  }

  const message =
    typeof body === "object" && body !== null && "message" in body
      ? (body as { message?: unknown }).message
      : undefined;
  const requestObject =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};
  const conversationId = requestObject.conversation_id;
  const incomingContext = requestObject.context;

  if (
    incomingContext !== undefined &&
    (typeof incomingContext !== "object" || incomingContext === null || Array.isArray(incomingContext))
  ) {
    return NextResponse.json(
      { error: "INVALID_CONTEXT", response: "O contexto da conversa está inválido." },
      { status: 400 },
    );
  }

  const contextObject =
    typeof incomingContext === "object" && incomingContext !== null
      ? (incomingContext as Record<string, unknown>)
      : {};
  const context = {
    city: typeof contextObject.city === "string" ? contextObject.city : null,
    state: typeof contextObject.state === "string" ? contextObject.state : null,
    cinema_query:
      typeof contextObject.cinema_query === "string"
        ? contextObject.cinema_query
        : null,
    movie_query:
      typeof contextObject.movie_query === "string"
        ? contextObject.movie_query
        : null,
    session_options: Array.isArray(contextObject.session_options)
      ? contextObject.session_options.slice(0, 100)
      : [],
    selected_session:
      typeof contextObject.selected_session === "object" &&
      contextObject.selected_session !== null
        ? contextObject.selected_session
        : null,
    pending_reservation:
      typeof contextObject.pending_reservation === "object" &&
      contextObject.pending_reservation !== null
        ? contextObject.pending_reservation
        : null,
    active_reservation:
      typeof contextObject.active_reservation === "object" &&
      contextObject.active_reservation !== null
        ? contextObject.active_reservation
        : null,
  };

  if (typeof message !== "string" || !message.trim()) {
    return NextResponse.json(
      { error: "MESSAGE_REQUIRED", response: "Escreva uma mensagem para continuar." },
      { status: 400 },
    );
  }

  if (message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      {
        error: "MESSAGE_TOO_LONG",
        response: `A mensagem deve ter até ${MAX_MESSAGE_LENGTH} caracteres.`,
      },
      { status: 413 },
    );
  }

  const agentApiUrl = (process.env.AGENT_API_URL ?? "http://localhost:8000").replace(
    /\/+$/,
    "",
  );

  try {
    const upstream = await fetch(`${agentApiUrl}/api/v1/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: message.trim(),
        ...(typeof conversationId === "string"
          ? { conversation_id: conversationId }
          : {}),
        context,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(120_000),
    });

    const payload: unknown = await upstream.json().catch(() => null);

    if (!upstream.ok) {
      const response =
        typeof payload === "object" && payload !== null && "detail" in payload
          ? String((payload as { detail: unknown }).detail)
          : "O agente não conseguiu responder agora. Tente novamente em instantes.";

      return NextResponse.json(
        { error: "AGENT_REQUEST_FAILED", response },
        { status: upstream.status },
      );
    }

    if (
      typeof payload !== "object" ||
      payload === null ||
      typeof (payload as { response?: unknown }).response !== "string"
    ) {
      return NextResponse.json(
        {
          error: "INVALID_AGENT_RESPONSE",
          response: "Recebi uma resposta inválida do agente. Tente novamente.",
        },
        { status: 502 },
      );
    }

    const agentResponse = payload as {
      response: string;
      conversation_id?: unknown;
      context?: unknown;
    };
    return NextResponse.json({
      response: agentResponse.response,
      conversation_id: agentResponse.conversation_id,
      context: agentResponse.context,
    });
  } catch (error) {
    console.error("Não foi possível conectar à API do agente.", error);

    return NextResponse.json(
      {
        error: "AGENT_UNAVAILABLE",
        response: "Não consegui conectar ao agente agora. Confira se o serviço está iniciado e tente novamente.",
      },
      { status: 503 },
    );
  }
}
