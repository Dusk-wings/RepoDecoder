import json
import tempfile
import unittest
from pathlib import Path
from uuid import uuid4

from app.rag.parser.notebook_parser import NoteBookParser


class NotebookParserTests(unittest.IsolatedAsyncioTestCase):
    async def test_parses_markdown_cells_from_notebook_source(self) -> None:
        notebook = {
            "cells": [
                {
                    "cell_type": "markdown",
                    "source": ["# Notebook title\n", "Notebook content"],
                    "metadata": {},
                }
            ],
            "metadata": {},
            "nbformat": 4,
            "nbformat_minor": 5,
        }

        with tempfile.TemporaryDirectory() as directory:
            file_path = Path(directory) / "notebook.ipynb"
            file_path.write_text(json.dumps(notebook), encoding="utf-8")

            parsed = await NoteBookParser().parser(
                file_path=file_path,
                file_id=uuid4(),
                repo_id=uuid4(),
            )

        self.assertTrue(parsed["markdown"])
        self.assertTrue(all(isinstance(chunk, dict) for chunk in parsed["markdown"]))


if __name__ == "__main__":
    unittest.main()
