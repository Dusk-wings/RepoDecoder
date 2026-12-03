from fastapi import (
    APIRouter,
    Depends,
    Request,
    HTTPException,
    status,
    Path,
    Body,
    BackgroundTasks,
)
from fastapi.responses import StreamingResponse
import logging

from typing import Annotated
from sqlalchemy.ext.asyncio import AsyncSession
import uuid
import json
import asyncio

from app.schemas.user import UserDetails
from app.schemas.chat import EditChat, StartChat, EditStatus, ConversationResponse
from app.schemas.response import StandardResponse


from app.api.deps import get_current_user
from app.core.db import get_database
from app.errors.http_error import HTTPError

from app.services.chat_service import ChatService
from app.services.chat_room_service import ChatRoomService

router = APIRouter(prefix="/chat", tags=["Chat"])
logger = logging.getLogger(__name__)

UserDepends = Annotated[UserDetails, Depends(get_current_user)]
DbDepends = Annotated[AsyncSession, Depends(get_database)]


def get_chat_service(request: Request, db: DbDepends):
    return ChatService(
        db=db,
        bucket_client=request.app.state.bucket_client,
        generator=request.app.state.generator,
        embedder=request.app.state.embedder,
        retriver=request.app.state.retriver,
        redis=request.app.state.redis_client,
        tokenizer=request.app.state.encoder,
    )


def get_chat_room_service(db: DbDepends):
    return ChatRoomService(db=db)


async def watch_disconnect(request: Request, cancel_event: asyncio.Event):
    while not await request.is_disconnected():
        await asyncio.sleep(0.1)

    cancel_event.set()


async def generate_response(
    chat_service: ChatService,
    room_service: ChatRoomService | None,
    user: UserDepends,
    repo_id: uuid.UUID | None,
    chat_id: uuid.UUID | None,
    query: str,
    cancel_event: asyncio.Event,
    request: Request,
    background_task: BackgroundTasks | None = None,
    is_anonymous: bool = False,
    conversation_id: uuid.UUID | None = None,
):
    if not repo_id and not chat_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="THE REQUEST IS NOT DEFIEND AS EITHER NEW OR OLD CHAT",
        )

    if repo_id is not None:
        if chat_id:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="FOR A NEW CHAT, CHAT-ID CAN'T EXIST",
            )

        if not room_service:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="INTERNAL SERVER ERROR",
            )

        try:
            room_data = await room_service.create_chat_room(
                user_id=user.user_id,
                repo_id=repo_id,
                is_anonymous=user.is_anonymous,
                first_msg=query,
            )
        except HTTPError as e:
            yield json.dumps(
                {
                    "type": "error",
                    "status": "unexpected_error",
                    "status_code": e.status,
                    "content": e.message.lower().capitalize(),
                }
            ) + "\n"
            return
        except Exception:
            logger.exception("Unable to create chat room for streamed completion")
            yield json.dumps(
                {
                    "type": "error",
                    "status": "unexpected_error",
                    "status_code": 500,
                    "content": "An unexpected streaming error occurred.",
                }
            ) + "\n"
            return

        if room_data["success"] == True:
            data = room_data["data"]
            chat_id = data.get("chat_id", None)

            creation_response = {
                "type": "metadata",
                "status": "success",
                "status_code": 200,
                "content": data or None,
            }

            yield json.dumps(creation_response, ensure_ascii=False, default=str) + "\n"

        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="INTERNAL SERVER ERROR",
            )

    is_new_chat = repo_id is not None

    if not chat_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="CHAT-ID IS REQUIRED",
        )

    watcher = asyncio.create_task(
        watch_disconnect(request=request, cancel_event=cancel_event)
    )
    if is_new_chat and room_service is not None and background_task:
        try:
            print("STARTING BACKGROUND JOB")
            background_task.add_task(
                room_service.rewrite_chat_title,
                user_id=user.user_id,
                chat_id=chat_id,
                first_message=query,
            )
        except Exception:
            logger.exception("Unable to update the newly created chat title")

    try:
        async for chunk in chat_service.chat(
            query=query,
            chat_id=chat_id,
            user_id=user.user_id,
            stop_event=cancel_event,
            conversation_id=conversation_id,
            is_anonymous=is_anonymous,
            user_name=user.user_name,
        ):

            yield json.dumps(chunk, ensure_ascii=False, default=str) + "\n"
    except HTTPError as e:
        logger.warning(
            "Chat request failed with HTTP status %s: %s", e.status, e.message
        )
        yield json.dumps(
            {
                "type": "error",
                "status": "rate_limited" if e.status == 429 else "error",
                "status_code": e.status,
                "content": e.message,
            },
            ensure_ascii=False,
        ) + "\n"
    except Exception:
        logger.exception("Unexpected error while streaming chat completion")
        yield json.dumps(
            {
                "type": "error",
                "status": "unexpected_error",
                "status_code": 500,
                "content": "An unexpected streaming error occurred.",
            }
        ) + "\n"
    finally:
        watcher.cancel()
        await asyncio.gather(watcher, return_exceptions=True)


@router.post("/completion")
async def start_chat(
    user: UserDepends,
    chat_service: Annotated[ChatService, Depends(get_chat_service)],
    room_service: Annotated[ChatRoomService, Depends(get_chat_room_service)],
    body: StartChat,
    request: Request,
    background_tasks: BackgroundTasks,
):

    cancel_event = asyncio.Event()

    return StreamingResponse(
        generate_response(
            chat_service=chat_service,
            room_service=room_service,
            user=user,
            repo_id=body.repo_id,
            chat_id=body.chat_id,
            query=body.query,
            cancel_event=cancel_event,
            request=request,
            is_anonymous=user.is_anonymous,
            background_task=background_tasks,
        ),
        media_type="application/x-ndjson",
    )


@router.put("/update-completion")
async def edit_chat(
    body: EditChat,
    user: UserDepends,
    chat_service: Annotated[ChatService, Depends(get_chat_service)],
    request: Request,
):
    cancel_event = asyncio.Event()

    return StreamingResponse(
        generate_response(
            chat_service=chat_service,
            room_service=None,
            user=user,
            repo_id=None,
            chat_id=body.chat_id,
            query=body.query,
            cancel_event=cancel_event,
            request=request,
            conversation_id=body.conversation_id,
            is_anonymous=user.is_anonymous,
        ),
        media_type="application/x-ndjson",
    )


@router.get(
    "/load/{chat_id}/{page}",
    # response_model=StandardResponse[
    #     list[ConversationResponse] | ConversationResponse
    # ],
)
async def load_chats(
    user: UserDepends,
    chat_id: Annotated[
        uuid.UUID, Path(title="Chat ID for which the conversations needed to be loaded")
    ],
    page: Annotated[int, Path(title="Page Number to load", min=1)],
    service: Annotated[ChatService, Depends(get_chat_service)],
):
    LIMIT = 10
    OFFSET = (page - 1) * LIMIT

    result = await service.load_conversation(
        user_id=user.user_id, chat_id=chat_id, limit=LIMIT, offset=OFFSET
    )

    if result["success"]:
        return {
            "data": result["data"],
            "status": result["status"],
            "message": result["message"],
        }
    else:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="INTERNAL SERVER ERROR",
        )


@router.put("/update-status", response_model=StandardResponse[None])
async def update_likelyness(
    user: UserDepends,
    data: EditStatus,
    service: Annotated[ChatService, Depends(get_chat_service)],
):
    result = await service.update_chat_status(
        user_id=user.user_id,
        conversation_id=data.conversation_id,
        chat_id=data.chat_id,
        status=data.status,
    )

    if result["success"]:
        return {
            "data": None,
            "status": result["status"],
            "message": result["message"],
        }
    else:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="INTERNAL SERVER ERROR",
        )
