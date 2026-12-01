#!/usr/bin/env python3
"""Prepare the private import for Zion's four-page bylaws overview PDF."""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path

from pypdf import PdfReader

FOOTER = "Zion outSchool | Explanatory summary | December 1, 2026"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--school-version", required=True)
    args = parser.parse_args()
    if not re.fullmatch(r"school-v7-[0-9a-f]{16}", args.school_version):
        raise ValueError("Provide the matching full School bylaws version.")
    if args.output.resolve().is_relative_to(Path(__file__).resolve().parent.parent):
        raise ValueError("Write the private import outside the repository.")
    reader = PdfReader(args.pdf)
    if len(reader.pages) != 4:
        raise ValueError("Expected the four-page explanatory summary.")

    rows = []
    for number, page in enumerate(reader.pages, 1):
        text = (page.extract_text() or "").splitlines()
        if text[:2] != [FOOTER, str(number)] or len(text) < 3 or not text[2].strip():
            raise ValueError(f"Unexpected heading or running footer on page {number}.")
        title = text[2]
        body = "\n".join(text[2:]).strip()
        if not 1 <= len(body) <= 8000:
            raise ValueError(f"Invalid extracted text length on page {number}.")
        rows.append({"ordinal": number, "title": title, "body": body, "node": f"summary-{number}"})

    digest = hashlib.sha256(args.pdf.read_bytes()).hexdigest()
    version = "school-tldr-" + digest[:16]
    data = json.dumps(rows, ensure_ascii=False)
    delimiter = "$brief_" + digest[:16] + "$"
    if delimiter in data:
        raise ValueError("Unexpected delimiter in PDF text.")
    fd = os.open(args.output, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as file:
        file.write(f"""begin;
insert into public.board_source_versions
(id,scope,title,version_label,source_status,source_sha256,document_key,source_kind,pdf_path,pdf_sha256)
values ('{version}','school','Bylaws in brief (TLDR)','December 1, 2026 · PDF pages 1–4','explanatory',
        '{digest}','school-bylaws-tldr','explanation','school-bylaws-tldr/{digest}.pdf','{digest}')
on conflict (id) do nothing;
insert into public.board_source_passages
(version_id,ordinal,section_id,heading,page,first_line,body,node_id,content_kind)
select '{version}',ordinal,node,title,ordinal,1,body,node,'explanation'
from jsonb_to_recordset({delimiter}{data}{delimiter}::jsonb) as p(ordinal integer,title text,body text,node text)
on conflict (version_id,ordinal) do nothing;
insert into public.board_source_nodes (version_id,node_id,kind,title,first_ordinal)
select '{version}',section_id,'section',heading,ordinal
from public.board_source_passages where version_id='{version}'
on conflict (version_id,node_id) do nothing;
insert into public.board_source_dependencies (version_id,dependency_key,label,note,linked_version_id)
values
    ('{args.school_version}','tldr','Bylaws in brief (TLDR)',
     'Explanatory summary. Use the source provisions for exact rules, and verify the separate Articles and Network materials before relying on their reported terms.',
     '{version}'),
    ('{version}','school-bylaws','School bylaws · full source',
     'Read the School source for the full wording, prerequisites, and exceptions.',
     '{args.school_version}'),
    ('{version}','articles','Coordinated Articles and Schedule A',
     'Referenced by the TLDR. The underlying reading copies and verified filing status are unavailable here.',null),
    ('{version}','network','Separate Network bylaws',
     'Referenced by the TLDR. The separate text and evidence of Network activation are unavailable here.',null)
on conflict (version_id,dependency_key) do update
set label=excluded.label,note=excluded.note,linked_version_id=excluded.linked_version_id;
update public.board_source_dependencies
set label='Other explanatory materials',
    note='The decision brief, diagrams and roadmap are unavailable. Explanations are navigation aids and carry no operative authority.'
where version_id='{args.school_version}' and dependency_key='explanations';
commit;
""")
    print(f"Verified all four pages, {version}. Original PDF SHA-256: {digest}.")
    print(f"Private PDF path: school-bylaws-tldr/{digest}.pdf")


if __name__ == "__main__":
    main()
