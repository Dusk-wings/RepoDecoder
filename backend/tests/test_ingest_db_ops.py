import unittest
from unittest.mock import AsyncMock, patch
from uuid import uuid4

from sqlalchemy.dialects.postgresql import dialect

from app.services.ingest.ingest_db_ops import IngestDbOps


class IngestDbOpsTests(unittest.IsolatedAsyncioTestCase):
    async def test_save_deps_updates_existing_repo_file_details(self) -> None:
        repo_id = uuid4()
        file_id = uuid4()
        details = {"project": {"name": "backend"}}
        db = AsyncMock()
        db.scalar.return_value = file_id
        session = AsyncMock()
        session.__aenter__.return_value = db

        ops = IngestDbOps()
        ops.repo_id = repo_id

        with patch(
            "app.services.ingest.ingest_db_ops.AsyncSessionLocal",
            return_value=session,
        ):
            await ops._save_deps(
                file_id=file_id,
                language="python",
                deps=[],
                details=details,
            )

        query = db.execute.await_args_list[0].args[0]
        compiled_query = str(query.compile(dialect=dialect()))
        self.assertIn(
            "ON CONFLICT (repo_id, file_id) DO UPDATE SET details",
            compiled_query,
        )
        db.commit.assert_awaited_once()


if __name__ == "__main__":
    unittest.main()
