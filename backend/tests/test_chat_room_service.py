import unittest
from unittest.mock import AsyncMock, Mock
from uuid import uuid4

from sqlalchemy.dialects.postgresql import dialect

from app.services.chat_room_service import ChatRoomService


class ChatRoomServiceTests(unittest.IsolatedAsyncioTestCase):
    async def test_room_listing_queries_exclude_deleted_repo_associations(self) -> None:
        db = AsyncMock()
        result = Mock()
        result.mappings.return_value.all.return_value = []
        db.execute.return_value = result
        service = ChatRoomService(db)
        user_id = uuid4()
        repo_id = uuid4()

        listing_calls = (
            (service.load_pinned_chat_room, (user_id, repo_id)),
            (service.load_all_chat_room_repo, (user_id, repo_id)),
            (service.load_all_chat_room, (user_id,)),
        )

        for list_rooms, args in listing_calls:
            with self.subTest(method=list_rooms.__name__):
                db.execute.reset_mock()
                await list_rooms(*args)
                statement = db.execute.await_args.args[0]
                sql = str(statement.compile(dialect=dialect()))
                self.assertIn("user_repo.is_deleted IS false", sql)
                self.assertIn("chat.deleted IS false", sql)


if __name__ == "__main__":
    unittest.main()
