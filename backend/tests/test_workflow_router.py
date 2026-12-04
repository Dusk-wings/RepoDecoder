import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

from app.api.router.workflow_router import WorkSpaceInput, start_workflow
from app.schemas.user import UserDetails


class WorkflowRouterTests(unittest.IsolatedAsyncioTestCase):
    async def test_new_authenticated_repo_dispatches_ingestion_once(self) -> None:
        user = UserDetails(
            user_id=uuid4(),
            is_anonymous=False,
            email="user@example.com",
            user_name="user",
        )
        workflow = SimpleNamespace(
            associate_existing_repo=AsyncMock(return_value=None),
            start_ingest_service=AsyncMock(
                return_value={
                    "success": True,
                    "status": 204,
                    "message": "INGEST PIPELINE TRIGGERED SUCCESSFULLY",
                }
            ),
        )

        await start_workflow(
            user=user,
            body=WorkSpaceInput(github_url="https://github.com/acme/project"),
            workflow=workflow,
        )

        workflow.start_ingest_service.assert_awaited_once_with(
            github_url="https://github.com/acme/project",
            user_id=user.user_id,
        )

    async def test_existing_authenticated_repo_dispatches_reingestion_once(self) -> None:
        user = UserDetails(
            user_id=uuid4(),
            is_anonymous=False,
            email="user@example.com",
            user_name="user",
        )
        workflow = SimpleNamespace(
            associate_existing_repo=AsyncMock(
                return_value={
                    "success": True,
                    "status": 200,
                    "message": "REPOSITORY ALREADY ASSOCIATED",
                }
            ),
            start_ingest_service=AsyncMock(
                return_value={
                    "success": True,
                    "status": 204,
                    "message": "INGEST PIPELINE TRIGGERED SUCCESSFULLY",
                }
            ),
        )

        await start_workflow(
            user=user,
            body=WorkSpaceInput(github_url="https://github.com/acme/project"),
            workflow=workflow,
        )

        workflow.start_ingest_service.assert_awaited_once_with(
            github_url="https://github.com/acme/project",
            user_id=user.user_id,
        )
