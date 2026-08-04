export interface ParsedItem {
  id: string;
  rawText: string;
  indexNumber?: number;
  extractedDoi?: string;
}

/**
 * Extracts DOI from a raw reference string if present.
 */
export function extractDoiFromText(text: string): string | undefined {
  if (!text) return undefined;
  
  // Clean URL prefixes if present
  const doiRegex = /(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*|DOI:\s*)?(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)/i;
  const match = text.match(doiRegex);
  
  if (match && match[1]) {
    // Remove trailing punctuation like period, comma, bracket if captured accidentally
    return match[1].replace(/[.,;)\]]+$/, '');
  }
  return undefined;
}

/**
 * Parses raw messy reference text into individual reference items.
 */
export function parseRawReferences(input: string): ParsedItem[] {
  if (!input || !input.trim()) return [];

  const trimmedInput = input.trim();

  // Pattern 1: Numbered list (e.g. 1. or [1] or 1) or (1))
  // We match numbers at the beginning of lines
  const numberedRegex = /(?:^|\n)(?:\s*)(?:\[?(\d+)\]?[\.\)]|\((\d+)\))\s+/g;
  const numberedMatches = Array.from(trimmedInput.matchAll(numberedRegex));

  if (numberedMatches.length > 1) {
    const items: ParsedItem[] = [];
    for (let i = 0; i < numberedMatches.length; i++) {
      const match = numberedMatches[i];
      const startIndex = match.index! + match[0].length;
      const endIndex = i + 1 < numberedMatches.length ? numberedMatches[i + 1].index! : trimmedInput.length;
      
      const num = parseInt(match[1] || match[2] || `${i + 1}`, 10);
      const text = trimmedInput.substring(startIndex, endIndex).trim().replace(/\s+/g, ' ');
      
      if (text) {
        items.push({
          id: `ref-${Date.now()}-${i + 1}`,
          rawText: text,
          indexNumber: num,
          extractedDoi: extractDoiFromText(text),
        });
      }
    }
    if (items.length > 0) return items;
  }

  // Pattern 2: Blank line separated blocks
  const blocks = trimmedInput.split(/\n\s*\n+/).map(b => b.trim().replace(/\s+/g, ' ')).filter(Boolean);
  if (blocks.length > 1) {
    return blocks.map((text, idx) => ({
      id: `ref-${Date.now()}-${idx + 1}`,
      rawText: text,
      indexNumber: idx + 1,
      extractedDoi: extractDoiFromText(text),
    }));
  }

  // Pattern 3: Line by line
  const lines = trimmedInput.split(/\n+/).map(l => l.trim().replace(/\s+/g, ' ')).filter(l => l.length > 10);
  return lines.map((text, idx) => ({
    id: `ref-${Date.now()}-${idx + 1}`,
    rawText: text,
    indexNumber: idx + 1,
    extractedDoi: extractDoiFromText(text),
  }));
}
