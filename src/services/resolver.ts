import { ResolvedMetadata, UnpaywallInfo, ReferenceStatus, ResolvedReference } from '../types';
import { generateBibtex } from '../utils/bibtex';

const DEFAULT_EMAIL = 'researcher@refindex.app';

/**
 * Strips HTML formatting tags from titles returned by CrossRef.
 */
function cleanTitle(titleStr: string): string {
  if (!titleStr) return 'Untitled Article';
  return titleStr.replace(/<[^>]*>/g, '').trim();
}

/**
 * Looks up metadata on CrossRef API.
 */
export async function lookupCrossRef(
  rawText: string,
  explicitDoi?: string,
  userEmail: string = DEFAULT_EMAIL
): Promise<ResolvedMetadata | null> {
  const headers = {
    'User-Agent': `ReferenceIndex/1.0 (mailto:${userEmail})`,
    'Accept': 'application/json',
  };

  try {
    let url: string;
    if (explicitDoi) {
      // Direct DOI lookup
      const cleanDoi = explicitDoi.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '');
      url = `https://api.crossref.org/works/${encodeURIComponent(cleanDoi)}`;
    } else {
      // Fuzzy search
      const cleanQuery = rawText.replace(/[\n\r]+/g, ' ').trim();
      url = `https://api.crossref.org/works?query=${encodeURIComponent(cleanQuery)}&rows=1`;
    }

    const response = await fetch(url, { headers });
    if (!response.ok) {
      if (explicitDoi && response.status === 404) {
        // Fallback to query if explicit DOI returned 404
        const cleanQuery = rawText.replace(/[\n\r]+/g, ' ').trim();
        const fallbackUrl = `https://api.crossref.org/works?query=${encodeURIComponent(cleanQuery)}&rows=1`;
        const fbResponse = await fetch(fallbackUrl, { headers });
        if (!fbResponse.ok) return null;
        const fbData = await fbResponse.json();
        if (!fbData.message?.items?.[0]) return null;
        return parseCrossRefItem(fbData.message.items[0]);
      }
      return null;
    }

    const data = await response.json();
    let item = null;

    if (explicitDoi && data.message) {
      item = data.message;
    } else if (data.message?.items?.[0]) {
      item = data.message.items[0];
    }

    if (!item || !item.DOI) return null;

    return parseCrossRefItem(item);
  } catch (err) {
    console.error('CrossRef Lookup Error:', err);
    return null;
  }
}

function parseCrossRefItem(item: any): ResolvedMetadata {
  const title = item.title && item.title.length > 0 ? cleanTitle(item.title[0]) : 'Untitled';
  
  const authors = Array.isArray(item.author)
    ? item.author.map((a: any) => ({
        given: a.given || '',
        family: a.family || a.name || 'Unknown',
        name: a.name || `${a.given || ''} ${a.family || ''}`.trim(),
      }))
    : [];

  let year: number | null = null;
  if (item['published-print']?.['date-parts']?.[0]?.[0]) {
    year = item['published-print']['date-parts'][0][0];
  } else if (item['published-online']?.['date-parts']?.[0]?.[0]) {
    year = item['published-online']['date-parts'][0][0];
  } else if (item['created']?.['date-parts']?.[0]?.[0]) {
    year = item['created']['date-parts'][0][0];
  }

  const journal = item['container-title'] && item['container-title'].length > 0 
    ? item['container-title'][0] 
    : item.publisher || 'Academic Publication';

  return {
    doi: item.DOI,
    title,
    authors,
    year,
    journal,
    publisher: item.publisher || '',
    volume: item.volume || '',
    issue: item.issue || '',
    pages: item.page || '',
    url: item.URL || `https://doi.org/${item.DOI}`,
    score: item.score || 0,
  };
}

/**
 * Looks up Open Access status on Unpaywall API.
 */
export async function lookupUnpaywall(
  doi: string,
  userEmail: string = DEFAULT_EMAIL
): Promise<UnpaywallInfo | null> {
  const email = userEmail || DEFAULT_EMAIL;
  const cleanDoi = doi.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '');
  const url = `https://api.unpaywall.org/v2/${encodeURIComponent(cleanDoi)}?email=${encodeURIComponent(email)}`;

  let isOA = false;
  let oaStatus: UnpaywallInfo['oaStatus'] = 'closed';
  let pdfUrl: string | null = null;
  let landingUrl: string | null = `https://doi.org/${cleanDoi}`;
  let hostType: UnpaywallInfo['hostType'] = null;
  let license: string | null = null;

  const candidateUrls: string[] = [];

  try {
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
      }
    });

    if (response.ok) {
      const data = await response.json();
      isOA = Boolean(data.is_oa);
      oaStatus = (data.oa_status || (isOA ? 'gold' : 'closed')) as UnpaywallInfo['oaStatus'];

      if (data.best_oa_location) {
        pdfUrl = data.best_oa_location.url_for_pdf || null;
        landingUrl = data.best_oa_location.url_for_landing_page || data.best_oa_location.url || landingUrl;
        hostType = data.best_oa_location.host_type || null;
        license = data.best_oa_location.license || null;
        if (data.best_oa_location.url_for_pdf) {
          candidateUrls.push(data.best_oa_location.url_for_pdf);
        }
      }

      if (Array.isArray(data.oa_locations)) {
        for (const loc of data.oa_locations) {
          if (loc.url_for_pdf) {
            if (!pdfUrl) pdfUrl = loc.url_for_pdf;
            if (!landingUrl) landingUrl = loc.url_for_landing_page || loc.url;
            if (!hostType) hostType = loc.host_type;
            if (!license) license = loc.license;
            candidateUrls.push(loc.url_for_pdf);
          }
        }
      }
    }
  } catch (err) {
    console.error('Unpaywall Lookup Error:', err);
  }

  // Fallback 1: Direct arXiv DOI pattern (e.g., 10.48550/arXiv.1706.03762 or 1706.03762)
  const arxivMatch = cleanDoi.match(/(?:10\.48550\/arxiv\.|arxiv\.)(\d{4}\.\d{4,5})/i);
  if (arxivMatch) {
    const arxivId = arxivMatch[1];
    const exportArxivUrl = `https://export.arxiv.org/pdf/${arxivId}.pdf`;
    const stdArxivUrl = `https://arxiv.org/pdf/${arxivId}.pdf`;
    
    if (!pdfUrl) pdfUrl = exportArxivUrl;
    candidateUrls.unshift(exportArxivUrl, stdArxivUrl);
    isOA = true;
    oaStatus = 'green';
    hostType = 'repository';
  } else if (cleanDoi.startsWith('10.1101/')) { // bioRxiv / medRxiv
    const biorxivUrl = `https://www.biorxiv.org/content/${cleanDoi}.full.pdf`;
    if (!pdfUrl) pdfUrl = biorxivUrl;
    candidateUrls.push(biorxivUrl);
    isOA = true;
    oaStatus = 'green';
    hostType = 'repository';
  }

  // Fallback 2: Semantic Scholar OpenAccess API
  if (cleanDoi) {
    try {
      const s2Url = `https://api.semanticscholar.org/graph/v1/paper/DOI:${encodeURIComponent(cleanDoi)}?fields=openAccessPdf,url`;
      const s2Resp = await fetch(s2Url, { headers: { 'Accept': 'application/json' } });
      if (s2Resp.ok) {
        const s2Data = await s2Resp.json();
        if (s2Data.openAccessPdf?.url) {
          if (!pdfUrl) pdfUrl = s2Data.openAccessPdf.url;
          candidateUrls.push(s2Data.openAccessPdf.url);
          isOA = true;
          if (oaStatus === 'closed') oaStatus = 'gold';
          if (!hostType) hostType = 'repository';
        }
      }
    } catch (e) {
      // Ignore S2 error
    }
  }

  // Fallback 3: PMC pattern match
  const pmcMatch = cleanDoi.match(/PMC\d+/i);
  if (pmcMatch) {
    const pmcId = pmcMatch[0].toUpperCase();
    const europePmcUrl = `https://europepmc.org/backend/ptpmcrender.fcgi?accid=${pmcId}&blobtype=pdf`;
    candidateUrls.unshift(europePmcUrl);
    if (!pdfUrl) pdfUrl = europePmcUrl;
  }

  // Include landing URL as fallback for HTML citation_pdf_url parsing
  if (landingUrl && !candidateUrls.includes(landingUrl)) {
    candidateUrls.push(landingUrl);
  }

  // Normalize PDF URLs (http -> https) & deduplicate
  const uniqueCandidateUrls: string[] = [];
  for (let u of candidateUrls) {
    if (!u) continue;
    if (u.startsWith('http://')) u = 'https://' + u.slice(7);
    if (u.includes('arxiv.org/abs/')) {
      u = u.replace('arxiv.org/abs/', 'arxiv.org/pdf/');
      if (!u.endsWith('.pdf')) u += '.pdf';
    }
    if (!uniqueCandidateUrls.includes(u)) {
      uniqueCandidateUrls.push(u);
    }
  }

  if (pdfUrl && pdfUrl.startsWith('http://')) {
    pdfUrl = 'https://' + pdfUrl.slice(7);
  }

  return {
    isOA: isOA || Boolean(pdfUrl) || uniqueCandidateUrls.length > 0,
    oaStatus: (pdfUrl || uniqueCandidateUrls.length > 0) ? oaStatus : 'closed',
    pdfUrl: pdfUrl || uniqueCandidateUrls[0] || null,
    landingUrl: landingUrl || `https://doi.org/${cleanDoi}`,
    hostType,
    license,
    allPdfUrls: uniqueCandidateUrls,
  };
}

/**
 * Resolves a single reference item through CrossRef + Unpaywall pipeline.
 */
export async function resolveSingleReference(
  id: string,
  rawText: string,
  extractedDoi?: string,
  userEmail: string = DEFAULT_EMAIL
): Promise<ResolvedReference> {
  const metadata = await lookupCrossRef(rawText, extractedDoi, userEmail);

  if (!metadata) {
    return {
      id,
      rawText,
      extractedDoi: extractedDoi || null,
      status: 'unresolved',
      statusMessage: 'Could not match reference metadata in CrossRef database.',
      metadata: null,
      oaInfo: null,
      bibtex: null,
      selected: false,
    };
  }

  const oaInfo = await lookupUnpaywall(metadata.doi, userEmail);
  let status: ReferenceStatus = 'unresolved';
  let statusMessage = '';

  if (oaInfo?.isOA && oaInfo.pdfUrl) {
    status = 'oa_found';
    statusMessage = `Open Access PDF available (${oaInfo.oaStatus.toUpperCase()} OA via ${oaInfo.hostType || 'publisher'}).`;
  } else if (oaInfo?.isOA) {
    status = 'doi_resolved_no_pdf';
    statusMessage = `Open Access landing page found, but no direct PDF link available.`;
  } else {
    status = 'paywalled';
    statusMessage = `Paywalled content (DOI resolved: ${metadata.doi}). Access via institutional proxy.`;
  }

  const bibtex = generateBibtex(metadata);

  return {
    id,
    rawText,
    extractedDoi: extractedDoi || metadata.doi,
    status,
    statusMessage,
    metadata,
    oaInfo,
    bibtex,
    selected: true, // Default selected for export
  };
}
