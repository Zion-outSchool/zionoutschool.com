import { unzipSync } from "npm:fflate@0.8.2";
import { XMLParser } from "npm:fast-xml-parser@5.12.0";
import { extractText, getDocumentProxy } from "npm:unpdf@1.6.2";

export const attachmentCountLimit = 10;
export const attachmentByteLimit = 3 * 1024 * 1024;
export const attachmentTextLimit = 32_000;

function docxText(bytes: Uint8Array) {
  const path = "word/document.xml";
  const archive = unzipSync(bytes, {
    filter: (entry) => entry.name === path && entry.originalSize <= 2 * 1024 * 1024,
  });
  if (!archive[path]) throw new Error("Missing Word document text");
  const xml = new TextDecoder().decode(archive[path]);
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("Unsupported Word XML");
  const parser = new XMLParser({ preserveOrder: true, trimValues: false, parseTagValue: false });
  type XmlNode = Record<string, XmlNode[] | string>;
  const lines: string[] = [];
  let line = "";
  function walk(nodes: XmlNode[], depth: number) {
    if (depth > 100) throw new Error("Word XML is nested too deeply");
    for (const node of nodes) {
      for (const [key, value] of Object.entries(node)) {
        if (key === "w:t" && Array.isArray(value)) {
          line += value.map((item) => item["#text"] ?? "").join("");
        } else if (key === "w:tab" || key === "w:br") {
          line += " ";
        } else if (Array.isArray(value)) {
          walk(value, depth + 1);
          if (key === "w:p") {
            lines.push(line);
            line = "";
          }
        }
      }
    }
  }
  walk(parser.parse(xml), 0);
  return lines.join("\n");
}

export async function readAttachment(name: string, base64: string, remainingBytes: number, remainingText: number) {
  if (!/\.(pdf|docx|txt|md|html|css|js)$/i.test(name) || base64.length > attachmentByteLimit * 4 / 3 + 4) {
    throw new Error("Choose a PDF, DOCX, or text file under 3 MB.");
  }
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  if (bytes.length > remainingBytes) throw new Error("Attachments exceed the upload limit.");
  let text;
  if (/\.pdf$/i.test(name)) {
    const pdf = await getDocumentProxy(bytes, { isEvalSupported: false, stopAtErrors: true });
    try {
      if (pdf.numPages > 40) throw new Error("The PDF has too many pages.");
      const { text: pages } = await extractText(pdf, { mergePages: false });
      text = pages.map((page, index) => `[Page ${index + 1}]\n${page}`).join("\n\n");
      if (!pages.some((page) => page.trim())) throw new Error("The PDF requires OCR.");
    } finally {
      await pdf.destroy();
    }
  } else if (/\.docx$/i.test(name)) {
    text = docxText(bytes);
  } else {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }
  text = text.trim();
  if (!text || text.includes("\0") || text.length > remainingText) {
    throw new Error("Unsupported document text size");
  }
  return { text, byteLength: bytes.length };
}
