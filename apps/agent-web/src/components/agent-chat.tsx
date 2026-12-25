"use client";

import {
  ArrowUp,
  Check,
  CircleHelp,
  Clapperboard,
  Clock3,
  Film,
  MapPin,
  Plus,
  Sparkles,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
};

type AgentContext = {
  city: string | null;
  state: string | null;
  cinema_query: string | null;
  movie_query: string | null;
  session_options: Record<string, unknown>[];
  selected_session: Record<string, unknown> | null;
  pending_reservation: Record<string, unknown> | null;
  active_reservation: Record<string, unknown> | null;
};

type SavedConversation = {
  conversationId: string;
  context: AgentContext;
};

const CONVERSATION_STORAGE_KEY = "frame24-agent-conversation";

const emptyContext: AgentContext = {
  city: null,
  state: null,
  cinema_query: null,
  movie_query: null,
  session_options: [],
  selected_session: null,
  pending_reservation: null,
  active_reservation: null,
};

const suggestions = [
  {
    icon: Film,
    label: "Filmes em cartaz",
    prompt: "Quais filmes estão em cartaz em Salvador, BA?",
  },
  {
    icon: Clock3,
    label: "Sessões de um filme",
    prompt: "Quais sessões de Duna estão disponíveis em Feira de Santana, BA?",
  },
  {
    icon: MapPin,
    label: "Cinemas na cidade",
    prompt: "Quais cinemas existem em Feira de Santana, BA?",
  },
];

export function AgentChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState("");
  const [agentContext, setAgentContext] = useState<AgentContext>(emptyContext);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isSending]);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(CONVERSATION_STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as Partial<SavedConversation>;
      if (typeof parsed.conversationId === "string") {
        setConversationId(parsed.conversationId);
      }
      if (parsed.context && typeof parsed.context === "object") {
        setAgentContext({ ...emptyContext, ...parsed.context });
      }
    } catch {
      sessionStorage.removeItem(CONVERSATION_STORAGE_KEY);
    }
  }, []);

  function startNewConversation() {
    const nextConversationId = crypto.randomUUID();
    setConversationId(nextConversationId);
    setAgentContext(emptyContext);
    sessionStorage.setItem(
      CONVERSATION_STORAGE_KEY,
      JSON.stringify({ conversationId: nextConversationId, context: emptyContext }),
    );
    setMessages([]);
    setDraft("");
    setError(null);
    textareaRef.current?.focus();
  }

  async function sendMessage(value: string) {
    const message = value.trim();
    if (!message || isSending) return;

    let activeConversationId = conversationId;
    let activeContext = agentContext;
    if (!activeConversationId) {
      try {
        const saved = sessionStorage.getItem(CONVERSATION_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<SavedConversation>;
          if (typeof parsed.conversationId === "string") {
            activeConversationId = parsed.conversationId;
            activeContext = { ...emptyContext, ...parsed.context };
          }
        }
      } catch {
        sessionStorage.removeItem(CONVERSATION_STORAGE_KEY);
      }
      if (!activeConversationId) activeConversationId = crypto.randomUUID();
      setConversationId(activeConversationId);
      setAgentContext(activeContext);
    }
    sessionStorage.setItem(
      CONVERSATION_STORAGE_KEY,
      JSON.stringify({ conversationId: activeConversationId, context: activeContext }),
    );

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: message,
    };

    setMessages((current) => [...current, userMessage]);
    setDraft("");
    setError(null);
    setIsSending(true);

    if (textareaRef.current) textareaRef.current.style.height = "auto";

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message,
          conversation_id: activeConversationId,
          context: activeContext,
        }),
      });
      const payload = (await response.json()) as {
        response?: unknown;
        error?: unknown;
        conversation_id?: unknown;
        context?: unknown;
      };

      if (!response.ok || typeof payload.response !== "string") {
        throw new Error(
          typeof payload.response === "string"
            ? payload.response
            : "O agente não conseguiu responder agora. Tente novamente.",
        );
      }

      const nextConversationId =
        typeof payload.conversation_id === "string"
          ? payload.conversation_id
          : activeConversationId;
      const nextContext =
        typeof payload.context === "object" && payload.context !== null
          ? ({ ...emptyContext, ...payload.context } as AgentContext)
          : activeContext;
      setConversationId(nextConversationId);
      setAgentContext(nextContext);
      sessionStorage.setItem(
        CONVERSATION_STORAGE_KEY,
        JSON.stringify({ conversationId: nextConversationId, context: nextContext }),
      );

      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: payload.response as string,
        },
      ]);
    } catch (cause) {
      const messageText =
        cause instanceof Error
          ? cause.message
          : "Não foi possível enviar sua mensagem agora.";
      setError(messageText);
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(draft);
    }
  }

  return (
    <main className="agent-page">
      <div className="agent-frame">
        <section className="chat-workspace" aria-label="Conversa com o assistente de cinema">
          <header className="chat-topbar">
            <div className="chat-agent-identity">
              <span className="assistant-avatar"><Sparkles size={19} /></span>
              <div>
                <strong>Assistente de cinema</strong>
                <span><i aria-hidden="true" /> Filmes, cinemas e sessões</span>
              </div>
            </div>
            <button
              className="new-conversation"
              type="button"
              onClick={startNewConversation}
              aria-label="Começar uma nova conversa"
            >
              <Plus size={19} strokeWidth={2.2} />
              <span>Nova conversa</span>
            </button>
          </header>

          <div className="conversation" aria-live="polite" aria-busy={isSending}>
            {messages.length === 0 ? (
              <div className="welcome-state">
                <div className="welcome-orb"><Clapperboard size={28} strokeWidth={1.7} /></div>
                <span className="eyebrow welcome-eyebrow">SEU GUIA DE CINEMA</span>
                <h2>Seu próximo filme começa aqui.</h2>
                <p>
                  Descubra o que está em cartaz, compare sessões e encontre cinemas na sua cidade.
                </p>

                <div className="welcome-suggestions">
                  {suggestions.map(({ icon: Icon, label, prompt }) => (
                    <button
                      className="prompt-card"
                      key={label}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                    >
                      <span className="prompt-icon"><Icon size={18} /></span>
                      <span>{prompt}</span>
                      <span className="prompt-arrow" aria-hidden="true">↗</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="message-list">
                {messages.map((message) => (
                  <article
                    className={`message-row message-row-${message.role}`}
                    key={message.id}
                  >
                    {message.role === "assistant" ? (
                      <span className="message-avatar" aria-hidden="true"><Sparkles size={15} /></span>
                    ) : null}
                    <div className={`message-bubble message-bubble-${message.role}`}>
                      {message.role === "assistant" ? (
                        <div className="markdown-content">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              img: ({ src, alt }) => (
                                <img
                                  src={src}
                                  alt={alt ?? "Imagem do filme"}
                                  onLoad={() =>
                                    bottomRef.current?.scrollIntoView({
                                      behavior: "smooth",
                                      block: "end",
                                    })
                                  }
                                />
                              ),
                            }}
                          >
                            {message.content}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <p>{message.content}</p>
                      )}
                    </div>
                    {message.role === "user" ? (
                      <span className="message-check" aria-label="Mensagem enviada"><Check size={13} /></span>
                    ) : null}
                  </article>
                ))}

                {isSending ? (
                  <div className="message-row message-row-assistant" role="status" aria-label="Agente está respondendo">
                    <span className="message-avatar" aria-hidden="true"><Sparkles size={15} /></span>
                    <div className="message-bubble message-bubble-assistant typing-bubble">
                      <span /><span /><span />
                    </div>
                  </div>
                ) : null}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          <div className="composer-area">
            {error ? (
              <div className="composer-error" role="alert">
                <CircleHelp size={16} />
                <span>{error}</span>
                <button type="button" onClick={() => setError(null)} aria-label="Fechar aviso">×</button>
              </div>
            ) : null}
            <form className="composer" onSubmit={handleSubmit}>
              <label className="visually-hidden" htmlFor="message-input">Sua mensagem</label>
              <textarea
                id="message-input"
                ref={textareaRef}
                value={draft}
                onChange={(event) => {
                  setDraft(event.currentTarget.value.slice(0, 2000));
                  event.currentTarget.style.height = "auto";
                  event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 144)}px`;
                }}
                onKeyDown={handleComposerKeyDown}
                placeholder="Escreva sua pergunta..."
                rows={1}
                maxLength={2000}
                disabled={isSending}
              />
              <button
                className="send-button"
                type="submit"
                aria-label="Enviar mensagem"
                disabled={!draft.trim() || isSending}
              >
                <ArrowUp size={19} strokeWidth={2.4} />
              </button>
            </form>
            <div className="composer-meta">
              <span>Enter para enviar · Shift + Enter para pular linha</span>
              <span>{draft.length}/2000</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
