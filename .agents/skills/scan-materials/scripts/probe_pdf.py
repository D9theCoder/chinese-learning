#!/usr/bin/env python3
"""Inspect a textbook PDF and optionally render pages to PNG.

Reports the SHA-256, physical page count, per-page text-layer coverage and which
helper tools exist. Uses only the standard library plus the poppler command-line
tools (pdfinfo, pdftotext, pdftoppm) when they are installed.

Examples:
    probe_pdf.py /abs/book.pdf
    probe_pdf.py /abs/book.pdf --render 4-11 --dpi 300 --out /tmp/book-pages

Rendered images are private source material: keep --out outside the repository.
"""

import argparse
import hashlib
import os
import re
import shutil
import subprocess
import sys

REPO_MARKERS = ("manifest.json", "schemas")


def sha256_of(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True, check=False)


def page_count(path):
    if shutil.which("pdfinfo"):
        result = run(["pdfinfo", path])
        match = re.search(r"^Pages:\s+(\d+)", result.stdout, re.M)
        if match:
            return int(match.group(1))
    with open(path, "rb") as handle:
        data = handle.read()
    counts = [int(m) for m in re.findall(rb"/Count\s+(\d+)", data)]
    if counts:
        return max(counts)
    return len(re.findall(rb"/Type\s*/Page[^s]", data))


def text_coverage(path, pages):
    """Return {page: character count} using pdftotext; None if unavailable."""
    if not shutil.which("pdftotext"):
        return None
    coverage = {}
    for number in range(1, pages + 1):
        result = run(["pdftotext", "-f", str(number), "-l", str(number), path, "-"])
        coverage[number] = len(re.sub(r"\s+", "", result.stdout))
    return coverage


def parse_range(text, limit):
    first, _, last = text.partition("-")
    start = int(first)
    end = int(last) if last else start
    if start < 1 or end < start or end > limit:
        raise SystemExit(f"page range {text} is outside 1-{limit}")
    return start, end


def inside_repo(path):
    here = os.path.abspath(path)
    while True:
        if all(os.path.exists(os.path.join(here, marker)) for marker in REPO_MARKERS):
            return True
        parent = os.path.dirname(here)
        if parent == here:
            return False
        here = parent


def main():
    parser = argparse.ArgumentParser(description=(__doc__ or "").splitlines()[0])
    parser.add_argument("pdf")
    parser.add_argument("--render", metavar="FIRST-LAST", help="PDF page range to render, e.g. 4-11")
    parser.add_argument("--dpi", type=int, default=300)
    parser.add_argument("--out", help="directory for rendered PNG files (outside the repo)")
    parser.add_argument("--no-text-scan", action="store_true", help="skip per-page text coverage")
    args = parser.parse_args()

    if not os.path.isfile(args.pdf):
        raise SystemExit(f"not a file: {args.pdf}")
    if inside_repo(args.pdf):
        print("WARNING: the PDF sits inside a repository checkout. Keep it outside and never commit it.")

    pages = page_count(args.pdf)
    print(f"file:        {os.path.basename(args.pdf)}")
    print(f"sha256:      {sha256_of(args.pdf)}")
    print(f"pages:       {pages}")
    for tool in ("pdfinfo", "pdftotext", "pdftoppm"):
        print(f"{tool + ':':<12} {'found' if shutil.which(tool) else 'MISSING'}")

    if not args.no_text_scan:
        coverage = text_coverage(args.pdf, pages)
        if coverage is None:
            print("text layer:  unknown (pdftotext missing); assume a scan and read rendered images")
        else:
            with_text = [n for n, c in coverage.items() if c >= 40]
            empty = [n for n, c in coverage.items() if c < 40]
            print(f"text layer:  {len(with_text)}/{pages} pages have text")
            if not with_text:
                print("             no embedded text: scanned book, read rendered images only")
            elif empty:
                shown = ", ".join(str(n) for n in empty[:30])
                print(f"             pages with little or no text: {shown}{' ...' if len(empty) > 30 else ''}")
            print("             text layers still need a visual check for tone marks and tables")

    if args.render:
        if not args.out:
            raise SystemExit("--render needs --out DIR")
        if inside_repo(args.out):
            raise SystemExit("--out is inside a repository checkout; choose a private directory")
        if not shutil.which("pdftoppm"):
            raise SystemExit("pdftoppm is missing; install poppler-utils")
        if args.dpi < 200:
            print("WARNING: below 200 DPI tone marks are unreliable; prefer 300")
        start, end = parse_range(args.render, pages)
        os.makedirs(args.out, exist_ok=True)
        prefix = os.path.join(args.out, "page")
        result = run(["pdftoppm", "-r", str(args.dpi), "-png", "-f", str(start), "-l", str(end), args.pdf, prefix])
        if result.returncode != 0:
            raise SystemExit(result.stderr.strip() or "pdftoppm failed")
        files = sorted(f for f in os.listdir(args.out) if f.startswith("page") and f.endswith(".png"))
        print(f"rendered:    {start}-{end} at {args.dpi} DPI into {args.out} ({len(files)} files)")
        print("             file names end with the PDF page number; view them one at a time")


if __name__ == "__main__":
    sys.exit(main())
