export interface ParsedItem {
  id: string;
  rawText: string;
  indexNumber?: number;
  extractedDoi?: string;
}

/**
 * Extracts a DOI (Digital Object Identifier) from raw reference text if present.
 */
export function extractDoiFromText(text: string): string | undefined {
  if (!text) return undefined;
  
  // Look for 10.xxxx/yyyy pattern in text or URLs
  const doiRegex = /\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)/i;
  const match = text.match(doiRegex);
  
  if (match && match[1]) {
    // Strip trailing punctuation like period, comma, trailing parentheses or brackets
    let cleaned = match[1].trim();
    cleaned = cleaned.replace(/[.,;)\]"':]+$/, '');
    return cleaned || undefined;
  }
  return undefined;
}

/**
 * Parses raw unformatted reference text into clean individual reference items.
 * Handles numbered lists, bullet points, blank-line blocks, line-by-line citations,
 * and single copy-pasted citations robustly without crashing or dropping items.
 */
export function parseRawReferences(input: string): ParsedItem[] {
  if (!input || typeof input !== 'string' || !input.trim()) {
    return [];
  }

  // Normalize newlines and whitespace
  const normalized = input
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();

  if (!normalized) return [];

  const now = Date.now();

  // 1. Check for Numbered List anchors (e.g. "1.", "[1]", "(1)", "1)", "1-", "Ref 1:")
  // We locate line beginnings or start of text matching a number prefix
  const numberedItemRegex = /(?:^|\n)\s*(?:\[?(\d{1,3})\]?[\.\:\)\-]?|\((\d{1,3})\)|Ref(?:erence)?\s*\[?(\d{1,3})\]?[\:\.]?)\s+/gi;
  const matches = Array.from(normalized.matchAll(numberedItemRegex));

  if (matches.length > 0) {
    const items: ParsedItem[] = [];
    for (let i = 0; i < matches.length; i++) {
      const currentMatch = matches[i];
      const nextMatch = matches[i + 1];

      const startIndex = currentMatch.index! + currentMatch[0].length;
      const endIndex = nextMatch ? nextMatch.index! : normalized.length;

      const rawNumStr = currentMatch[1] || currentMatch[2] || currentMatch[3];
      const num = rawNumStr ? parseInt(rawNumStr, 10) : i + 1;

      const text = normalized.substring(startIndex, endIndex).trim().replace(/\s+/g, ' ');

      if (text.length > 0) {
        items.push({
          id: `ref-${now}-${i + 1}`,
          rawText: text,
          indexNumber: num,
          extractedDoi: extractDoiFromText(text),
        });
      }
    }

    if (items.length > 0) return items;
  }

  // 2. Check for Bulleted List items (e.g., "-", "*", "•", "–", "—", "▪")
  const bulletedItemRegex = /(?:^|\n)\s*[-*•–—▪►]\s+/g;
  const bulletMatches = Array.from(normalized.matchAll(bulletedItemRegex));

  if (bulletMatches.length > 0) {
    const items: ParsedItem[] = [];
    for (let i = 0; i < bulletMatches.length; i++) {
      const currentMatch = bulletMatches[i];
      const nextMatch = bulletMatches[i + 1];

      const startIndex = currentMatch.index! + currentMatch[0].length;
      const endIndex = nextMatch ? nextMatch.index! : normalized.length;

      const text = normalized.substring(startIndex, endIndex).trim().replace(/\s+/g, ' ');

      if (text.length > 0) {
        items.push({
          id: `ref-${now}-${i + 1}`,
          rawText: text,
          indexNumber: i + 1,
          extractedDoi: extractDoiFromText(text),
        });
      }
    }

    if (items.length > 0) return items;
  }

  // 3. Check for double-newline separated reference blocks
  const doubleNewlineBlocks = normalized
    .split(/\n\s*\n+/)
    .map(b => b.trim().replace(/\s+/g, ' '))
    .filter(b => b.length > 0);

  if (doubleNewlineBlocks.length > 1) {
    return doubleNewlineBlocks.map((text, idx) => ({
      id: `ref-${now}-${idx + 1}`,
      rawText: text,
      indexNumber: idx + 1,
      extractedDoi: extractDoiFromText(text),
    }));
  }

  // 4. Check for single line breaks (each line treated as a separate reference)
  const lines = normalized
    .split(/\n+/)
    .map(l => l.trim().replace(/\s+/g, ' '))
    .filter(l => l.length > 0);

  if (lines.length > 1) {
    return lines.map((text, idx) => ({
      id: `ref-${now}-${idx + 1}`,
      rawText: text,
      indexNumber: idx + 1,
      extractedDoi: extractDoiFromText(text),
    }));
  }

  // 5. Single reference item pasted into input
  const singleText = normalized.replace(/\s+/g, ' ');
  return [
    {
      id: `ref-${now}-1`,
      rawText: singleText,
      indexNumber: 1,
      extractedDoi: extractDoiFromText(singleText),
    },
  ];
}
