#!/usr/bin/env python3
"""Prepare a private proposal import after verifying the excerpts against the PDF."""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path
from zipfile import ZipFile

PAGE = re.compile(r"^\[SOURCE PDF PAGE (\d+)]$")
SECTION = re.compile(r"^([ABD][1-9]\d*(?:\.\d+)*)\s+\S")
PART = re.compile(r"^Part ([ABD])\s+\S")
VERSION = "Zion_School_Bylaws.pdf, saved version 7, November 13 2026."
EXPECTED = [f"Zion_Groq_Review_{i}.txt" for i in range(1, 7)]


def read_excerpts(package):
    pages = {}
    with ZipFile(package) as archive:
        names = archive.namelist()
        for part, name in enumerate(EXPECTED, 1):
            if names.count(name) != 1 or archive.getinfo(name).file_size > 64_000:
                raise ValueError(f"Missing, duplicate, or oversized excerpt {name}.")
            text = archive.read(name).decode("utf-8")
            header, marker, excerpt = text.partition("\nBEGIN SOURCE EXCERPT")
            if not marker or VERSION not in header or not excerpt.rstrip().endswith("END SOURCE EXCERPT"):
                raise ValueError(f"Unexpected source header or boundary in {name}.")
            start = 4 + (part - 1) * 5
            found = []
            page = None
            for line in excerpt.splitlines():
                if line == "END SOURCE EXCERPT":
                    break
                if match := PAGE.fullmatch(line):
                    page = int(match[1])
                    found.append(page)
                    if page in pages:
                        raise ValueError(f"Duplicate PDF page {page}.")
                    pages[page] = []
                elif page is not None:
                    pages[page].append(line)
                elif line.strip():
                    raise ValueError("Found source text with no page marker.")
            if found != list(range(start, start + 5)):
                raise ValueError(f"Unexpected page sequence in {name}.")
    return pages


def verify_pdf(pdf, excerpts):
    from pypdf import PdfReader

    reader = PdfReader(pdf)
    if len(reader.pages) != 33:
        raise ValueError("Expected the 33-page School bylaws PDF.")
    pages = {}
    for number, page in enumerate(reader.pages, 1):
        lines = (page.extract_text() or "").splitlines()
        if number > 1:
            if lines[:2] != ["School Bylaws", str(number)]:
                raise ValueError(f"Unexpected running header on PDF page {number}.")
            lines = lines[2:]
        if not lines:
            raise ValueError(f"PDF page {number} has no extractable text.")
        if number >= 4:
            # Preserve the review copy's paragraph spacing only after checking
            # every word and punctuation mark against the original PDF.
            if " ".join(" ".join(lines).split()) != " ".join(" ".join(excerpts[number]).split()):
                raise ValueError(f"The supplied excerpt differs from PDF page {number}.")
            lines = excerpts[number]
        pages[number] = lines
    return pages


def read_passages(package, pdf=None):
    excerpts = read_excerpts(package)
    pages = verify_pdf(pdf, excerpts) if pdf is not None else excerpts
    passages = []
    section, heading = "intro", "Proposal introduction"
    for page, page_lines in pages.items():
        lines = []
        first_line = 1

        def flush():
            while lines and not lines[-1].strip():
                lines.pop()
            body = "\n".join(lines)
            if body:
                if len(body) > 8000:
                    raise ValueError("A passage exceeds the supported length.")
                passages.append(dict(section_id=section, heading=heading, page=page,
                                     first_line=first_line, body=body, ordinal=len(passages) + 1))
            lines.clear()

        if page <= 3:
            section, heading = ("cover", "Cover") if page == 1 else ("contents", "Table of Contents")
        elif page == 4:
            section, heading = "intro", "Proposal introduction"
        for line_number, line in enumerate(page_lines, 1):
            if page >= 4:
                if match := PART.match(line):
                    flush()
                    section, heading = f"part-{match[1].lower()}", line
                elif match := SECTION.match(line):
                    flush()
                    section, heading = match[1], line
                elif line == "Adoption record":
                    flush()
                    section, heading = "adoption-record", line
            if not lines:
                if not line.strip():
                    continue
                first_line = line_number
            lines.append(line)
        flush()
    if not passages or passages[-1]["section_id"] != "adoption-record":
        raise ValueError("The source is incomplete.")
    if [row["section_id"] for row in passages if row["section_id"].startswith("part-")] != ["part-a", "part-b", "part-d"]:
        raise ValueError("The School document must contain Parts A, B and D in order.")
    return passages


def write_import(package, output, pdf=None):
    repo = Path(__file__).resolve().parent.parent
    if output.resolve().is_relative_to(repo):
        raise ValueError("Write the private SQL outside the public repository.")
    passages = read_passages(package, pdf)
    payload = json.dumps(passages, ensure_ascii=False, separators=(",", ":"))
    digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()
    version_id = "school-v7-" + digest[:16]
    coverage = "1–33" if pdf is not None else "4–33"
    delimiter = "$board_" + digest[:16] + "$"
    if delimiter in payload:
        raise ValueError("Unexpected delimiter in source.")
    fd = os.open(output, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as file:
        file.write(f"""begin;
insert into public.board_source_versions (id, scope, title, version_label, source_status, source_sha256)
values ('{version_id}', 'school', 'Zion outSchool School Bylaws',
        'Saved version 7 · November 13, 2026 · PDF pages {coverage}', 'proposal_review', '{digest}')
on conflict (id) do nothing;
insert into public.board_source_passages (version_id, ordinal, section_id, heading, page, first_line, body)
select '{version_id}', ordinal, section_id, heading, page, first_line, body
from jsonb_to_recordset({delimiter}{payload}{delimiter}::jsonb)
as p(ordinal integer, section_id text, heading text, page integer, first_line integer, body text)
on conflict (version_id, ordinal) do nothing;
commit;
""")
    print(f"Prepared {len(passages)} passages across PDF pages {coverage}. Version {version_id}.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--pdf", type=Path, help="Verify and include the complete original PDF, including pages 1–3")
    args = parser.parse_args()
    write_import(args.package, args.output, args.pdf)
