from fastapi import APIRouter, HTTPException
from agent.schemas.agent_schema import AgentResponse, AgentInput
from agent.service.agent_service import AgentService
from workflows.errors import (WorkflowCancelledByUser, WorkflowRuntimeError, WorkflowTimeoutError)

router = APIRouter()


@router.post('/chat', response_model=AgentResponse, status_code=200)
async def chat_cinema(payload: AgentInput):
    
    try:
        return await AgentService.enviar_mensagem(
            payload.message,
            conversation_id=payload.conversation_id,
            app_context=payload.context,
        )
    
    except WorkflowCancelledByUser:
        raise HTTPException(detail="A solicitação foi cancelada pelo usuário", status_code=499)
    
    except WorkflowRuntimeError:
        raise HTTPException(detail='Não foi possível processar a solicitação', status_code=500)
    
    except WorkflowTimeoutError:
        raise HTTPException(detail='O agente excedeu o tempo limite', status_code=504)
    
    
