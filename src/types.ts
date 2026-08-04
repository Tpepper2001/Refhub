export interface Author {
  given?: string;
  family: string;
  name?: string;
}

export interface ResolvedMetadata {
  doi: string;
  title: string;
  authors: Author[];
  year: number | null;
  journal: string;
  publisher?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  url: string;
  score?: number;
}

export interface UnpaywallInfo {
  isOA: boolean;
  oaStatus: 'gold' | 'green' | 'hybrid' | 'bronze' | 'closed' | 'unknown';
  pdfUrl: string | null;
  landingUrl: string | null;
  hostType: 'publisher' | 'repository' | 'unknown' | null;
  license: string | null;
  allPdfUrls?: string[];
}

export type ReferenceStatus = 'oa_found' | 'doi_resolved_no_pdf' | 'paywalled' | 'unresolved' | 'resolving' | 'error';

export interface ResolvedReference {
  id: string;
  rawText: string;
  extractedDoi: string | null;
  status: ReferenceStatus;
  statusMessage?: string;
  metadata: ResolvedMetadata | null;
  oaInfo: UnpaywallInfo | null;
  bibtex: string | null;
  selected: boolean;
}

export interface ParseRequest {
  rawText: string;
}

export interface ParseResponse {
  items: {
    id: string;
    rawText: string;
    indexNumber?: number;
    extractedDoi?: string;
  }[];
}

export interface ResolveSingleRequest {
  id: string;
  rawText: string;
  extractedDoi?: string;
  userEmail?: string;
}

export interface Settings {
  email: string;
  googleClientId: string;
}

export interface ExportRequest {
  references: ResolvedReference[];
  includePdfFolder: boolean;
}
