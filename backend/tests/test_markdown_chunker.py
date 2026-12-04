import unittest
from pathlib import Path

from app.rag.chunker.markdown_chunker import MarkdownChunker
from app.rag.parser.parser import Parser


class MarkdownChunkerTests(unittest.TestCase):
    def test_embedding_text_uses_supplied_file_path(self) -> None:
        file_path = Path("README.md")
        parser = Parser()
        chunker = MarkdownChunker(file_path, parser.extension_to_language_name)

        chunks = chunker.create_md_embedding_content(
            chunks=[{"content": "Repository overview"}],
            optimize=True,
            count_token=len,
        )

        self.assertIn("Language: markdown", chunks[0]["embedding_str"])


if __name__ == "__main__":
    unittest.main()
