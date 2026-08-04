import JSZip from 'jszip';
import { Response } from 'express';
import { ResolvedReference } from '../types';

/**
 * Sanitizes a string for clean file names inside the zip archive.
 */
function sanitizeFilename(str: string): string {
  return str
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .substring(0, 60);
}

/**
 * Converts a string value to a safe CSV field.
 */
function escapeCsv(field: string | number | null | undefined): string {
  if (field === null || field === undefined) return '""';
  const str = String(field).replace(/"/g, '""');
  return `"${str}"`;
}

/**
 * Builds metadata.csv string.
 */
export function buildCsv(references: ResolvedReference[]): string {
  const headers = [
    'Index',
    'Title',
    'Authors',
    'Year',
    'Journal',
    'Publisher',
    'DOI',
    'OA_Status',
    'PDF_Downloaded',
    'PDF_URL',
    'Raw_Citation'
  ];

  const rows = references.map((ref, idx) => {
    const meta = ref.metadata;
    const oa = ref.oaInfo;
    const authorsList = meta && Array.isArray(meta.authors) ? meta.authors : [];
    const authors = authorsList.map(a => a?.name || `${a?.given || ''} ${a?.family || ''}`.trim()).filter(Boolean).join('; ');
    const isPdfDownloaded = ref.status === 'oa_found' && Boolean(oa?.pdfUrl);

    return [
      escapeCsv(idx + 1),
      escapeCsv(meta?.title || 'Unresolved'),
      escapeCsv(authors),
      escapeCsv(meta?.year || ''),
      escapeCsv(meta?.journal || ''),
      escapeCsv(meta?.publisher || ''),
      escapeCsv(meta?.doi || ref.extractedDoi || ''),
      escapeCsv(oa?.oaStatus || 'closed'),
      escapeCsv(isPdfDownloaded ? 'YES' : 'NO'),
      escapeCsv(oa?.pdfUrl || oa?.landingUrl || meta?.url || ''),
      escapeCsv(ref.rawText),
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

/**
 * Builds combined references.bib string.
 */
export function buildBibtexBundle(references: ResolvedReference[]): string {
  const bibEntries = references
    .filter(ref => Boolean(ref.bibtex))
    .map(ref => ref.bibtex);

  return bibEntries.join('\n\n');
}

/**
 * Builds not-downloaded.txt explaining why certain PDFs were not included.
 */
export function buildNotDownloadedReport(references: ResolvedReference[]): string {
  const notDownloaded = references.filter(ref => ref.status !== 'oa_found' || !ref.oaInfo?.pdfUrl);

  let content = `REFERENCE INDEX - NOT DOWNLOADED REPORT\n`;
  content += `Generated on: ${new Date().toISOString()}\n`;
  content += `Total references selected: ${references.length}\n`;
  content += `PDFs missing/not downloaded: ${notDownloaded.length}\n`;
  content += `\n======================================================================\n`;
  content += `POLICY & INSTITUTIONAL ACCESS INSTRUCTIONS:\n`;
  content += `Reference Index only downloads legally available Open Access PDFs\n`;
  content += `(Gold, Green, Hybrid, or Preprint repositories) in compliance with\n`;
  content += `publisher copyright policy. Paywalled items cannot be downloaded\n`;
  content += `automatically without authorization.\n\n`;
  content += `To retrieve paywalled items below, use your university or research\n`;
  content += `institution's library proxy (EZProxy / OpenAthens) using the provided DOIs.\n`;
  content += `======================================================================\n\n`;

  if (notDownloaded.length === 0) {
    content += `All selected references were successfully fetched as Open Access PDFs!\n`;
    return content;
  }

  notDownloaded.forEach((ref, idx) => {
    const meta = ref.metadata;
    const doi = meta?.doi || ref.extractedDoi || 'No DOI available';
    const title = meta?.title || ref.rawText;
    const authorsList = meta && Array.isArray(meta.authors) ? meta.authors : [];
    const authors = authorsList.map(a => a?.family || a?.name || 'Unknown').filter(Boolean).join(', ') || 'Unknown Author';
    const year = meta?.year || 'n.d.';

    content += `[${idx + 1}] ${title}\n`;
    content += `    Authors: ${authors} (${year})\n`;
    content += `    Status: ${ref.status.toUpperCase()} (${ref.statusMessage || 'No PDF'})\n`;
    content += `    DOI: ${doi}\n`;
    content += `    Direct Link: https://doi.org/${doi}\n`;
    content += `    ------------------------------------------------------------------\n\n`;
  });

  return content;
}

/**
 * Generates and streams the ZIP file to Express res using JSZip.
 */
export async function streamZipArchive(
  references: ResolvedReference[],
  res: Response,
  includePdfs: boolean = true
): Promise<void> {
  const zip = new JSZip();

  // 1. Add metadata.csv
  const csvContent = buildCsv(references);
  zip.file('metadata.csv', csvContent);

  // 2. Add references.bib
  const bibContent = buildBibtexBundle(references);
  zip.file('references.bib', bibContent);

  // 3. Add not-downloaded.txt
  const notDownloadedContent = buildNotDownloadedReport(references);
  zip.file('not-downloaded.txt', notDownloadedContent);

  // 4. Download and add OA PDFs to pdfs/
  if (includePdfs) {
    const oaRefs = references.filter(ref => ref.status === 'oa_found' && ref.oaInfo?.pdfUrl);
    const pdfFolder = zip.folder('pdfs');

    for (let i = 0; i < oaRefs.length; i++) {
      const ref = oaRefs[i];
      const pdfUrl = ref.oaInfo?.pdfUrl;
      if (!pdfUrl) continue;
      const meta = ref.metadata;

      const firstAuthor = meta?.authors?.[0]?.family ? sanitizeFilename(meta.authors[0].family) : 'Article';
      const year = meta?.year ? meta.year : '202x';
      const cleanTitleStr = meta?.title ? sanitizeFilename(meta.title) : 'paper';
      
      const fileName = `${String(i + 1).padStart(2, '0')}_${firstAuthor}_${year}_${cleanTitleStr}.pdf`;

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000); // 8s timeout per PDF

        const pdfResp = await fetch(pdfUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'application/pdf,application/octet-stream,*/*',
          },
          redirect: 'follow',
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (pdfResp.ok) {
          const arrayBuffer = await pdfResp.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);
          pdfFolder?.file(fileName, buffer);
        } else {
          console.warn(`PDF fetch non-ok for ${pdfUrl}: ${pdfResp.status}`);
        }
      } catch (err: any) {
        console.error(`Error fetching PDF for ${pdfUrl}:`, err.message || err);
      }
    }
  }

  const zipBuffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="reference_index_export.zip"');
  res.send(zipBuffer);
}

/**
 * Generates a ZIP file Blob directly in browser/client environment for Vercel / serverless deployments.
 */
export async function generateZipBlob(
  references: ResolvedReference[],
  includePdfs: boolean = true
): Promise<Blob> {
  const zip = new JSZip();

  // 1. Add metadata.csv
  const csvContent = buildCsv(references);
  zip.file('metadata.csv', csvContent);

  // 2. Add references.bib
  const bibContent = buildBibtexBundle(references);
  zip.file('references.bib', bibContent);

  // 3. Add not-downloaded.txt
  const notDownloadedContent = buildNotDownloadedReport(references);
  zip.file('not-downloaded.txt', notDownloadedContent);

  // 4. Download and add OA PDFs to pdfs/
  if (includePdfs) {
    const oaRefs = references.filter(ref => ref.status === 'oa_found' && ref.oaInfo?.pdfUrl);
    const pdfFolder = zip.folder('pdfs');

    for (let i = 0; i < oaRefs.length; i++) {
      const ref = oaRefs[i];
      const pdfUrl = ref.oaInfo?.pdfUrl;
      if (!pdfUrl) continue;
      const meta = ref.metadata;

      const firstAuthor = meta?.authors?.[0]?.family ? sanitizeFilename(meta.authors[0].family) : 'Article';
      const year = meta?.year ? meta.year : '202x';
      const cleanTitleStr = meta?.title ? sanitizeFilename(meta.title) : 'paper';
      
      const fileName = `${String(i + 1).padStart(2, '0')}_${firstAuthor}_${year}_${cleanTitleStr}.pdf`;

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);

        const pdfResp = await fetch(pdfUrl, {
          headers: {
            'Accept': 'application/pdf,application/octet-stream,*/*',
          },
          redirect: 'follow',
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (pdfResp.ok) {
          const arrayBuffer = await pdfResp.arrayBuffer();
          pdfFolder?.file(fileName, arrayBuffer);
        } else {
          console.warn(`PDF fetch non-ok for ${pdfUrl}: ${pdfResp.status}`);
        }
      } catch (err: any) {
        console.error(`Error fetching PDF for ${pdfUrl}:`, err.message || err);
      }
    }
  }

  return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

