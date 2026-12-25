import os


USD_PER_MILLION_TOKENS = 1_000_000
LONG_CONTEXT_THRESHOLD = int(
    os.getenv("ANTHROPIC_LONG_CONTEXT_THRESHOLD_TOKENS", "100000")
)
LONG_CONTEXT_MULTIPLIER = float(
    os.getenv("ANTHROPIC_LONG_CONTEXT_PRICE_MULTIPLIER", "5")
)

# Tarifas públicas Anthropic para Claude Haiku 5.5, em USD por milhão de tokens.
INPUT_PRICE = float(os.getenv("ANTHROPIC_INPUT_PRICE_USD_PER_MTOK", "0.10"))
OUTPUT_PRICE = float(os.getenv("ANTHROPIC_OUTPUT_PRICE_USD_PER_MTOK", "0.50"))
CACHE_WRITE_5M_PRICE = float(
    os.getenv("ANTHROPIC_CACHE_WRITE_5M_PRICE_USD_PER_MTOK", "0.125")
)
CACHE_WRITE_1H_PRICE = float(
    os.getenv("ANTHROPIC_CACHE_WRITE_1H_PRICE_USD_PER_MTOK", "0.20")
)
CACHE_READ_PRICE = float(os.getenv("ANTHROPIC_CACHE_READ_PRICE_USD_PER_MTOK", "0.01"))


def estimate_anthropic_cost_usd(
    model: str,
    uncached_input_tokens: int,
    output_tokens: int,
    cache_write_5m_tokens: int = 0,
    cache_write_1h_tokens: int = 0,
    cache_read_tokens: int = 0,
) -> dict[str, float | str] | None:
    """Estima o custo de uma chamada Haiku 5.5 usando as tarifas configuradas."""
    if model != "claude-haiku-5-5":
        return None

    total_input_tokens = (
        uncached_input_tokens
        + cache_write_5m_tokens
        + cache_write_1h_tokens
        + cache_read_tokens
    )
    multiplier = (
        LONG_CONTEXT_MULTIPLIER
        if total_input_tokens > LONG_CONTEXT_THRESHOLD
        else 1.0
    )

    def token_cost(tokens: int, rate_per_million: float) -> float:
        return tokens * rate_per_million * multiplier / USD_PER_MILLION_TOKENS

    input_cost = token_cost(uncached_input_tokens, INPUT_PRICE)
    output_cost = token_cost(output_tokens, OUTPUT_PRICE)
    cache_write_5m_cost = token_cost(cache_write_5m_tokens, CACHE_WRITE_5M_PRICE)
    cache_write_1h_cost = token_cost(cache_write_1h_tokens, CACHE_WRITE_1H_PRICE)
    cache_read_cost = token_cost(cache_read_tokens, CACHE_READ_PRICE)

    return {
        "input_cost_usd": input_cost,
        "output_cost_usd": output_cost,
        "cache_write_5m_cost_usd": cache_write_5m_cost,
        "cache_write_1h_cost_usd": cache_write_1h_cost,
        "cache_read_cost_usd": cache_read_cost,
        "total_cost_usd": (
            input_cost
            + output_cost
            + cache_write_5m_cost
            + cache_write_1h_cost
            + cache_read_cost
        ),
        "pricing_tier": "acima_100k" if multiplier != 1.0 else "ate_100k",
    }
