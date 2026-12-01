"""Read-only text-layer extraction for private class PDFs.

Usage:
  python scripts/extract_private_pdf.py <input.pdf> <output.txt>

Writes page-tagged plain text for downstream private-only processing. Requires
`pypdf`. The bundled PDF CLI is preferred, but it aborts on some scanned books;
this is a fallback for private material only. Never commit the output.
"""
import argparse
from pathlib import Path

from pypdf import PdfReader


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="private PDF to read")
    parser.add_argument("output", type=Path, help="page-tagged text output")
    args = parser.parse_args()

    reader = PdfReader(str(args.input))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8") as handle:
        for number, page in enumerate(reader.pages, 1):
            text = page.extract_text() or ""
            handle.write(f"\n===== PAGE {number} chars={len(text)} =====\n{text}\n")
    print(f"wrote {len(reader.pages)} pages to {args.output}")


if __name__ == "__main__":
    main()
