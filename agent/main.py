from pathlib import Path
import os

from dotenv import load_dotenv
from fastapi import FastAPI
from agent.logs import configure_logging

# Carrega o .env de agent/ antes de importar o router,
# pois essa importação inicializa o agente e o LLM.
load_dotenv(Path(__file__).resolve().parent / ".env")
configure_logging()

from agent.api.routes.agent_route import router as agent_router


app = FastAPI(
    title="Frame24 Agent API",
    version="1.0.0",
    description="API do agente de atendimento do Frame24",
)

app.include_router(agent_router, prefix="/api/v1", tags=["Agent"])


@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "agent.main:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", "8001")),
        reload=True,
    )
