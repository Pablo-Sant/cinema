import os
from pathlib import Path

from dotenv import load_dotenv
from llama_index.llms.anthropic import Anthropic


load_dotenv(Path(__file__).resolve().parents[1] / ".env")

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")
if not ANTHROPIC_API_KEY:
    raise RuntimeError(
        "ANTHROPIC_API_KEY não foi definida. Configure a chave no ambiente ou em agent/.env."
    )

ANTHROPIC_MODEL = os.getenv("ANTHROPIC_MODEL", "claude-haiku-5-5")
ANTHROPIC_TIMEOUT_SECONDS = float(os.getenv("ANTHROPIC_TIMEOUT_SECONDS", "60"))
ANTHROPIC_MAX_RETRIES = int(os.getenv("ANTHROPIC_MAX_RETRIES", "2"))
# Respostas com várias sessões podem incluir tabelas maiores que o limite padrão de 512 tokens.
ANTHROPIC_MAX_TOKENS = int(os.getenv("ANTHROPIC_MAX_TOKENS", "2048"))

# A integração LlamaIndex remove temperatura para Haiku 5.5, conforme exigido pelo modelo.
llm = Anthropic(
    model=ANTHROPIC_MODEL,
    api_key=ANTHROPIC_API_KEY,
    max_tokens=ANTHROPIC_MAX_TOKENS,
    timeout=ANTHROPIC_TIMEOUT_SECONDS,
    max_retries=ANTHROPIC_MAX_RETRIES,
)
