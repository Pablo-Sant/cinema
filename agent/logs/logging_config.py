import logging
import os
from logging.handlers import RotatingFileHandler
from pathlib import Path


AGENT_SERVICE_LOGGER = "agent.service.agent_service"
LOG_FORMAT = "%(asctime)s %(levelname)s %(message)s"
LOG_DIRECTORY = Path(__file__).resolve().parent
LOG_FILE = LOG_DIRECTORY / "agent.log"
_CONSOLE_HANDLER_MARKER = "_frame24_agent_console_handler"
_FILE_HANDLER_MARKER = "_frame24_agent_file_handler"


class RequestSeparatorFormatter(logging.Formatter):
    """Insere duas linhas em branco antes do início de cada requisição."""

    def format(self, record: logging.LogRecord) -> str:
        formatted = super().format(record)
        if record.getMessage().startswith("Requisição do agente iniciada"):
            return f"\n\n{formatted}"
        return formatted


def configure_logging() -> None:
    """Escreve os logs do agente no console e em arquivo rotativo."""
    level_name = os.getenv("AGENT_LOG_LEVEL", "INFO").upper()
    level = getattr(logging, level_name, logging.INFO)

    logger = logging.getLogger(AGENT_SERVICE_LOGGER)
    logger.setLevel(level)
    logger.propagate = False

    if not any(
        getattr(handler, _CONSOLE_HANDLER_MARKER, False)
        for handler in logger.handlers
    ):
        console_handler = logging.StreamHandler()
        console_handler.setLevel(level)
        console_handler.setFormatter(RequestSeparatorFormatter(LOG_FORMAT))
        setattr(console_handler, _CONSOLE_HANDLER_MARKER, True)
        logger.addHandler(console_handler)

    if not any(
        getattr(handler, _FILE_HANDLER_MARKER, False)
        for handler in logger.handlers
    ):
        LOG_DIRECTORY.mkdir(parents=True, exist_ok=True)
        file_handler = RotatingFileHandler(
            LOG_FILE,
            maxBytes=5 * 1024 * 1024,
            backupCount=3,
            encoding="utf-8",
        )
        file_handler.setLevel(level)
        file_handler.setFormatter(RequestSeparatorFormatter(LOG_FORMAT))
        setattr(file_handler, _FILE_HANDLER_MARKER, True)
        logger.addHandler(file_handler)

    logger.info("Logging do agente configurado arquivo=%s", LOG_FILE)
