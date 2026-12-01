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


def classify_reader_guides(pdf, pages):
    import pdfplumber

    guides = {}
    with pdfplumber.open(pdf) as source:
        for number in range(4, 34):
            page = source.pages[number - 1]
            backgrounds = [
                box for box in page.rects
                if box["width"] > page.width * 0.75
                and box.get("non_stroking_color") == (0.945098, 0.960784, 0.94902)
            ]
            body = [
                line for line in page.extract_text_lines(return_chars=False)
                if not (line["top"] > page.height * 0.93 and line["text"] == f"School Bylaws {number}")
            ]
            expected = [" ".join(line.split()) for line in pages[number] if line.strip()]
            if [" ".join(line["text"].split()) for line in body] != expected:
                raise ValueError(f"PDF typography could not be mapped to the extracted lines on page {number}.")
            guides[number] = {
                index for index, line in enumerate(body, 1)
                if any(box["top"] <= line["top"] and line["bottom"] <= box["bottom"] for box in backgrounds)
            }
    return guides


def full_document(package, pdf):
    pages = verify_pdf(pdf, read_excerpts(package))
    guides = classify_reader_guides(pdf, pages)
    passages, nodes, headings = [], {}, []
    node, parent, part, title, node_kind = "cover", None, None, "Cover", "front_matter"

    for page, source in pages.items():
        lines, first, content_kind = [], 1, None

        def flush():
            if not lines:
                return
            body = "\n".join(lines)
            ordinal = len(passages) + 1
            if len(body) > 8000:
                raise ValueError(f"Source passage exceeds limit on page {page}.")
            nodes.setdefault(node, dict(node_id=node, parent_id=parent, part_id=part, kind=node_kind,
                                        title=title, first_ordinal=ordinal))
            passages.append(dict(section_id=node, node_id=node, part_id=part, heading=title, page=page,
                                 first_line=first, content_kind=content_kind, body=body, ordinal=ordinal))
            lines.clear()

        if page in (2, 3):
            node, parent, part, title, node_kind = "contents", None, None, "Table of Contents", "printed_toc"
        elif page == 4:
            node, parent, part, title, node_kind = "opening-notes", None, None, "Opening notes", "front_matter"

        line_number = 0
        for raw in source:
            if not raw.strip():
                if page not in (2, 3):
                    flush()
                continue
            line_number += 1
            kind = "operative"
            if page == 1:
                if raw == "Guiding scripture":
                    flush()
                    node, parent, part, title, node_kind = "scripture", "cover", None, "Guiding scripture", "scripture"
                elif raw == "School corporation" and node == "scripture":
                    flush()
                    node, parent, part, title, node_kind = "cover", None, None, "Cover", "front_matter"
                kind = node_kind
            elif page in (2, 3):
                kind = "printed_toc"
            elif match := PART.match(raw):
                flush()
                part = node = f"part-{match[1].lower()}"
                parent, title, node_kind, kind = None, raw, "part", "heading"
                headings.append((raw, page))
            elif match := SECTION.match(raw):
                flush()
                node = match[1]
                parent = node.rsplit(".", 1)[0] if "." in node else part
                title, node_kind, kind = raw, "section", "heading"
                if parent not in nodes or not part or not node.startswith(part[-1].upper()):
                    raise ValueError(f"Orphan or out-of-part section on PDF page {page}.")
                headings.append((raw, page))
            elif raw == "Adoption record":
                flush()
                node, parent, part, title, node_kind, kind = "adoption-record", None, None, raw, "adoption_form", "heading"
                headings.append((raw, page))
            elif node == "adoption-record":
                kind = "adoption_form"
            elif line_number in guides.get(page, set()):
                kind = "reader_guide"
            elif node in ("opening-notes", "part-a", "part-b", "part-d"):
                kind = "front_matter"
            if kind != content_kind or kind == "heading":
                flush()
                content_kind = kind
            if not lines:
                first = line_number
            lines.append(raw)
            if kind == "heading":
                flush()
        flush()

    printed = []
    for page in (2, 3):
        lines = [line for line in pages[page] if line.strip()]
        for title_line, following in zip(lines, lines[1:]):
            if (PART.match(title_line) or SECTION.match(title_line) or title_line == "Adoption record") and following.isdecimal():
                printed.append((title_line, int(following)))
    if printed != headings:
        raise ValueError("The printed TOC does not match the actual body headings and PDF page numbers.")
    if [node for node in nodes if node.startswith("part-")] != ["part-a", "part-b", "part-d"]:
        raise ValueError("School bylaws must contain Parts A, B, and D in order.")
    for page, source in pages.items():
        reconstructed = "\n".join(row["body"] for row in passages if row["page"] == page)
        if reconstructed.split() != " ".join(source).split():
            raise ValueError(f"Readable body changed the text or sequence on PDF page {page}.")
    return passages, list(nodes.values()), len(headings)


def write_fidelity_import(package, output, pdf):
    if output.resolve().is_relative_to(Path(__file__).resolve().parent.parent):
        raise ValueError("Write the private SQL outside the public repository.")
    passages, nodes, heading_count = full_document(package, pdf)
    pdf_digest = hashlib.sha256(pdf.read_bytes()).hexdigest()
    payload = json.dumps(passages, ensure_ascii=False, separators=(",", ":"))
    hierarchy = json.dumps(nodes, ensure_ascii=False, separators=(",", ":"))
    digest = hashlib.sha256((pdf_digest + payload + hierarchy).encode()).hexdigest()
    version = "school-v7-" + digest[:16]
    delimiter = "$board_" + digest[:16] + "$"
    if delimiter in payload or delimiter in hierarchy:
        raise ValueError("Unexpected delimiter in source.")
    fd = os.open(output, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as file:
        file.write(f"""begin;
insert into public.board_source_versions (id,scope,title,version_label,source_status,source_sha256,document_key,source_kind,pdf_path,pdf_sha256)
values ('{version}', 'school', 'Zion outSchool School Bylaws', 'Saved version 7 · November 13, 2026 · PDF pages 1–33',
        'proposal_review', '{digest}', 'school-bylaws', 'school_bylaws', 'school-bylaws/{pdf_digest}.pdf', '{pdf_digest}')
on conflict (id) do nothing;
insert into public.board_source_passages (version_id,ordinal,section_id,heading,page,first_line,body,node_id,part_id,content_kind)
select '{version}',ordinal,section_id,heading,page,first_line,body,node_id,part_id,content_kind
from jsonb_to_recordset({delimiter}{payload}{delimiter}::jsonb)
as p(ordinal integer,section_id text,heading text,page integer,first_line integer,body text,node_id text,part_id text,content_kind text)
on conflict (version_id,ordinal) do nothing;
insert into public.board_source_nodes (version_id,node_id,parent_id,part_id,kind,title,first_ordinal)
select '{version}',node_id,parent_id,part_id,kind,title,first_ordinal
from jsonb_to_recordset({delimiter}{hierarchy}{delimiter}::jsonb)
as n(node_id text,parent_id text,part_id text,kind text,title text,first_ordinal integer)
on conflict (version_id,node_id) do nothing;
insert into public.board_source_dependencies (version_id,dependency_key,label,note) values
    ('{version}','articles','Coordinated Articles of Incorporation','The School bylaws refer to the Articles, including their doctrinal foundation and Schedule A. Their text and filing status are unavailable in this release.'),
    ('{version}','network','Separate Network bylaws (Part C)','Part C is a distinct instrument. Its text, status, and any Network activation evidence are unavailable in this release.'),
    ('{version}','explanations','Explanatory materials','The related decision brief, diagrams, roadmap and TLDR are unavailable. Explanations are navigation aids and carry no operative authority.')
on conflict (version_id,dependency_key) do nothing;
commit;
""")
    print(f"Verified {len(passages)} passages, {heading_count} printed headings, and 33 source pages. Version {version}.")
    print(f"Original PDF SHA-256: {pdf_digest}.")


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
    if args.pdf:
        write_fidelity_import(args.package, args.output, args.pdf)
    else:
        write_import(args.package, args.output)
