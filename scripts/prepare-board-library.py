#!/usr/bin/env python3
"""Prepare a private import and a manifest for the supplied Board Guide PDFs."""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path

from pypdf import PdfReader


SOURCES = [
    ("01_Articles_Before_Amendments_Reading_Copy.pdf", "articles-baseline",
     "Articles before amendments", "Current filed baseline · supplied reading copy", "articles", "conformed_reference"),
    ("02_Articles_After_First_Amendment_Highlighted.pdf", "articles-first-amendment",
     "Articles after the first amendment", "Conditional reading copy · highlighted", "articles", "conformed_reference"),
    ("03_Articles_After_Second_Amendment_Highlighted.pdf", "articles-working",
     "Articles after the second amendment", "Final working copy · conditional reading copy · highlighted",
     "articles", "conformed_reference"),
    ("Articles_Amendments_Change_Guide.pdf", "articles-change-guide", "Articles amendments change guide",
     "December 1, 2026", "explanation", "explanatory"),
    ("02_School_Policy_Manual.pdf", "school-policy-manual", "School Policy Manual",
     "November 15, 2026 compilation", "policy", "draft"),
    ("Nondiscrimination_Policy.pdf", "nondiscrimination-policy", "Nondiscrimination Policy",
     "Proposed for Board adoption · December 2, 2026", "policy", "proposal_review"),
    ("Zion_Governance_One_School.pdf", "school-governance-diagram", "One School governance diagram",
     "December 1, 2026", "explanation", "explanatory"),
    ("Zion_Governance_Future_Network.pdf", "network-governance-diagram", "Future Network governance diagram",
     "December 1, 2026 · conditional future structure", "explanation", "explanatory"),
    ("Zion_School_Bylaws_Board_Decision_Brief.pdf", "school-board-decision-brief", "School Bylaws Board Decision Brief",
     "December 1, 2026", "explanation", "explanatory"),
    ("Zion_School_to_Network_Roadmap.pdf", "school-network-roadmap", "School-to-Network roadmap",
     "December 1, 2026 · planning chart", "explanation", "explanatory"),
]


def literal(value):
    return "'" + value.replace("'", "''") + "'"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--school-version", required=True)
    args = parser.parse_args()
    if not re.fullmatch(r"school-v7-[a-f0-9]{16}", args.school_version):
        parser.error("Provide the current full School bylaws version.")
    if args.folder.resolve().is_relative_to(Path(__file__).resolve().parent.parent):
        parser.error("Prepare private materials outside the repository.")

    registration = ["begin;", "set local standard_conforming_strings = on;"]
    manifest = []
    for name, key, title, label, kind, status in SOURCES:
        path = args.folder / name
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        version = key + "-" + digest[:16]
        storage = key + "/" + digest + ".pdf"
        pages = []
        for number, page in enumerate(PdfReader(path).pages, 1):
            body = (page.extract_text() or "").strip()
            if not 1 <= len(body) <= 8000 or "\x00" in body:
                raise ValueError(f"Page {number} of {name} needs extraction review.")
            pages.append({"ordinal": number, "node": f"page-{number}", "title": f"Page {number}", "body": body})

        manifest.append({"file": name, "storage": storage, "key": key, "version": version,
                         "sha256": digest, "pages": len(pages)})
        values = ", ".join(map(literal, (version, "school", title, label, status, digest, key, kind, storage, digest)))
        body_kind = "explanation" if kind == "explanation" else "reference_text"
        registration.append(f"""
insert into public.board_source_versions
(id,scope,title,version_label,source_status,source_sha256,document_key,source_kind,pdf_path,pdf_sha256)
values ({values}) on conflict (id) do nothing;
insert into public.board_source_passages (version_id,ordinal,section_id,heading,page,first_line,body,node_id,content_kind)
select {literal(version)},ordinal,node,title,ordinal,1,body,node,{literal(body_kind)}
from jsonb_to_recordset({literal(json.dumps(pages, ensure_ascii=False))}::jsonb)
as p(ordinal integer, node text, title text, body text)
on conflict (version_id,ordinal) do nothing;
insert into public.board_source_nodes (version_id,node_id,kind,title,first_ordinal)
select version_id,section_id,'section',heading,ordinal from public.board_source_passages
where version_id={literal(version)}
on conflict (version_id,node_id) do nothing;""")
    versions = {row["key"]: row["version"] for row in manifest}
    dependencies = [
        ("articles", "Coordinated Articles · working reading copy",
         "Includes the doctrinal foundation and Schedule A in the working copy. Confirm applicable filed text and effective amendments separately.",
         versions["articles-working"]),
        ("explanations", "School Bylaws Board Decision Brief",
         "The brief, diagrams and roadmap are in Governance guides. Use these explanations to locate the underlying provisions.",
         versions["school-board-decision-brief"]),
    ]
    for key, label, note, linked in dependencies:
        values = ", ".join(map(literal, (args.school_version, key, label, note, linked)))
        registration.append(f"""
insert into public.board_source_dependencies (version_id, dependency_key, label, note, linked_version_id)
values ({values})
on conflict (version_id,dependency_key) do update
set label=excluded.label, note=excluded.note, linked_version_id=excluded.linked_version_id;""")
    registration.append("commit;\n")
    for name, content in (("library.sql", "\n".join(registration)), ("manifest.json", json.dumps(manifest, indent=2))):
        fd = os.open(args.folder / name, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as file:
            file.write(content)
    print(f"Prepared {len(manifest)} exact PDFs and {sum(row['pages'] for row in manifest)} readable pages.")


if __name__ == "__main__":
    main()
