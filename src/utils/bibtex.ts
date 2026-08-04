import { ResolvedMetadata } from '../types';

/**
 * Sanitizes a string for BibTeX keys (e.g. Smith2021Title).
 */
export function generateBibtexKey(metadata: ResolvedMetadata): string {
  const firstAuthorFamily = metadata.authors.length > 0 
    ? metadata.authors[0].family.replace(/[^a-zA-Z]/g, '')
    : 'Unknown';
  
  const year = metadata.year ? metadata.year.toString() : 'n.d.';
  
  // First word of title excluding common articles
  const cleanTitle = metadata.title
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(word => !['a', 'an', 'the', 'on', 'in', 'of', 'for', 'and'].includes(word.toLowerCase()))[0] || 'Article';
    
  return `${firstAuthorFamily.toLowerCase()}${year}${cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1).toLowerCase()}`;
}

/**
 * Formats authors for BibTeX: "Family, Given and Family, Given"
 */
export function formatBibtexAuthors(authors: ResolvedMetadata['authors']): string {
  if (!authors || authors.length === 0) return 'Unknown Author';
  
  return authors.map(author => {
    if (author.family && author.given) {
      return `${author.family}, ${author.given}`;
    }
    return author.family || author.name || 'Unknown';
  }).join(' and ');
}

/**
 * Generates a clean @article BibTeX string.
 */
export function generateBibtex(metadata: ResolvedMetadata): string {
  const key = generateBibtexKey(metadata);
  const authorsStr = formatBibtexAuthors(metadata.authors);
  
  const fields: string[] = [
    `  title = {${metadata.title}}`,
    `  author = {${authorsStr}}`,
  ];

  if (metadata.journal) {
    fields.push(`  journal = {${metadata.journal}}`);
  }
  if (metadata.year) {
    fields.push(`  year = {${metadata.year}}`);
  }
  if (metadata.volume) {
    fields.push(`  volume = {${metadata.volume}}`);
  }
  if (metadata.issue) {
    fields.push(`  number = {${metadata.issue}}`);
  }
  if (metadata.pages) {
    fields.push(`  pages = {${metadata.pages}}`);
  }
  if (metadata.doi) {
    fields.push(`  doi = {${metadata.doi}}`);
    fields.push(`  url = {https://doi.org/${metadata.doi}}`);
  }
  if (metadata.publisher) {
    fields.push(`  publisher = {${metadata.publisher}}`);
  }

  return `@article{${key},\n${fields.join(',\n')}\n}`;
}
