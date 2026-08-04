import React, { useState } from 'react';
import { Download, Cloud, CheckCircle2, AlertCircle, FileArchive, Settings, FileText } from 'lucide-react';
import { ResolvedReference, Settings as SettingsType } from '../types';
import { generateZipBlob, generatePdfsOnlyZipBlob, formatBytes, ZipProgressInfo } from '../services/exporter';

interface ExportSectionProps {
  references: ResolvedReference[];
  settings: SettingsType;
  onOpenSettings: () => void;
}

declare global {
  interface Window {
    google?: any;
  }
}

export const ExportSection: React.FC<ExportSectionProps> = ({
  references,
  settings,
  onOpenSettings,
}) => {
  const [includePdfs, setIncludePdfs] = useState(true);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [isExportingPdfsZip, setIsExportingPdfsZip] = useState(false);
  const [isUploadingDrive, setIsUploadingDrive] = useState(false);
  const [driveSuccessUrl, setDriveSuccessUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [zipProgress, setZipProgress] = useState<ZipProgressInfo | null>(null);

  const selectedReferences = references.filter(r => r.selected);
  const oaCount = selectedReferences.filter(r => (r.status === 'oa_found' || Boolean(r.oaInfo?.pdfUrl)) && r.oaInfo?.pdfUrl).length;

  if (references.length === 0) return null;

  // Dedicated PDF-only ZIP download handler
  const handleDownloadPdfsZip = async () => {
    const oaRefs = selectedReferences.filter(r => (r.status === 'oa_found' || Boolean(r.oaInfo?.pdfUrl)) && r.oaInfo?.pdfUrl);
    if (oaRefs.length === 0) {
      setErrorMessage('No Open Access PDFs found in selected references to zip.');
      return;
    }

    setIsExportingPdfsZip(true);
    setZipProgress({
      current: 0,
      total: oaRefs.length,
      title: 'Connecting to PDF repositories...',
      downloadedBytes: 0,
      totalBytes: null,
      status: 'fetching',
    });
    setErrorMessage(null);

    try {
      const blob = await generatePdfsOnlyZipBlob(selectedReferences, (info) => {
        setZipProgress(info);
      });

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `all_open_access_pdfs_${Date.now()}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      console.error('PDF ZIP export error:', err);
      setErrorMessage(err.message || 'Failed to generate PDF ZIP file.');
    } finally {
      setIsExportingPdfsZip(false);
      setZipProgress(null);
    }
  };

  // 1. Download ZIP directly from backend or fallback to client JSZip
  const handleDownloadZip = async () => {
    if (selectedReferences.length === 0) {
      setErrorMessage('Please select at least one reference to export.');
      return;
    }

    setIsExportingZip(true);
    setErrorMessage(null);

    const oaRefs = selectedReferences.filter(r => (r.status === 'oa_found' || Boolean(r.oaInfo?.pdfUrl)) && r.oaInfo?.pdfUrl);
    if (includePdfs && oaRefs.length > 0) {
      setZipProgress({
        current: 0,
        total: oaRefs.length,
        title: 'Preparing bundle export...',
        downloadedBytes: 0,
        totalBytes: null,
        status: 'fetching',
      });
    }

    try {
      let blob: Blob | null = null;

      try {
        const response = await fetch('/api/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            references: selectedReferences,
            includePdfFolder: includePdfs,
          }),
        });

        if (response.ok) {
          blob = await response.blob();
        }
      } catch (e) {
        console.warn('Server export endpoint failed, using client-side zip generator:', e);
      }

      if (!blob) {
        blob = await generateZipBlob(selectedReferences, includePdfs, (info) => {
          setZipProgress(info);
        });
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reference_index_export_${Date.now()}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      console.error('Download error:', err);
      setErrorMessage(err.message || 'Failed to generate export zip.');
    } finally {
      setIsExportingZip(false);
      setZipProgress(null);
    }
  };

  // 2. Upload generated ZIP to Google Drive via Client-Side Google Identity Services
  const handleUploadToGoogleDrive = async () => {
    if (selectedReferences.length === 0) {
      setErrorMessage('Please select at least one reference to upload.');
      return;
    }

    if (!settings.googleClientId) {
      setErrorMessage('Please configure your Google OAuth Client ID in Settings first.');
      onOpenSettings();
      return;
    }

    if (!window.google?.accounts?.oauth2) {
      setErrorMessage('Google Identity Services library is loading. Please retry in a moment.');
      return;
    }

    setIsUploadingDrive(true);
    setErrorMessage(null);
    setDriveSuccessUrl(null);

    try {
      // Step A: First fetch the ZIP blob from Express backend or client JSZip
      let zipBlob: Blob | null = null;
      try {
        const response = await fetch('/api/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            references: selectedReferences,
            includePdfFolder: includePdfs,
          }),
        });

        if (response.ok) {
          zipBlob = await response.blob();
        }
      } catch (e) {
        console.warn('Server export endpoint failed, generating zip client-side for Drive:', e);
      }

      if (!zipBlob) {
        zipBlob = await generateZipBlob(selectedReferences, includePdfs);
      }

      // Step B: Use GIS token client to request drive.file access token directly in browser
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: settings.googleClientId,
        scope: 'https://www.googleapis.com/auth/drive.file',
        callback: async (tokenResponse: any) => {
          if (tokenResponse.error) {
            console.error('Google Auth Error:', tokenResponse);
            setErrorMessage(`Google OAuth failed: ${tokenResponse.error_description || tokenResponse.error}`);
            setIsUploadingDrive(false);
            return;
          }

          const accessToken = tokenResponse.access_token;

          try {
            // Step C: Upload file via Google Drive Multipart Upload API
            const fileName = `Reference_Index_Bundle_${new Date().toISOString().slice(0,10)}.zip`;
            const metadata = {
              name: fileName,
              mimeType: 'application/zip',
              description: 'Exported academic citations and Open Access PDFs from Reference Index',
            };

            const formData = new FormData();
            formData.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
            formData.append('file', zipBlob, fileName);

            const driveResp = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${accessToken}`,
              },
              body: formData,
            });

            if (!driveResp.ok) {
              const errData = await driveResp.json().catch(() => ({}));
              throw new Error(errData.error?.message || `Google Drive upload failed (${driveResp.status})`);
            }

            const driveFile = await driveResp.json();
            const fileUrl = `https://drive.google.com/file/d/${driveFile.id}/view`;
            setDriveSuccessUrl(fileUrl);
          } catch (uploadErr: any) {
            console.error('Drive Upload Error:', uploadErr);
            setErrorMessage(uploadErr.message || 'Error uploading file to Google Drive.');
          } finally {
            setIsUploadingDrive(false);
          }
        },
      });

      client.requestAccessToken();
    } catch (err: any) {
      console.error('Drive Upload init error:', err);
      setErrorMessage(err.message || 'Failed to prepare zip for Google Drive upload.');
      setIsUploadingDrive(false);
    }
  };

  return (
    <div className="bg-[#2C3E35] text-white rounded-2xl p-6 shadow-lg border border-[#1E2E27] space-y-5 my-8">
      
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FileArchive className="w-5 h-5 text-amber-300" />
            <h3 className="font-serif-academic text-xl font-semibold text-amber-100">
              Export Academic Bundle
            </h3>
          </div>
          <p className="text-xs text-slate-300">
            Package <strong className="text-amber-200">{selectedReferences.length} selected references</strong> into a structured citation ZIP with BibTeX, CSV metadata, and Open Access PDFs.
          </p>
        </div>

        {/* Checkbox for PDF folder inclusion */}
        <label className="inline-flex items-center gap-2 text-xs text-slate-200 bg-black/20 px-3 py-2 rounded-lg border border-white/10 cursor-pointer select-none shrink-0">
          <input
            type="checkbox"
            checked={includePdfs}
            onChange={(e) => setIncludePdfs(e.target.checked)}
            className="w-4 h-4 text-amber-500 rounded border-slate-600 focus:ring-amber-500 cursor-pointer"
          />
          <span>Include <strong className="text-emerald-300">{oaCount} Open Access PDFs</strong> in <code className="font-mono-academic text-amber-300">pdfs/</code> directory</span>
        </label>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="p-3 bg-rose-950/80 border border-rose-500/50 rounded-lg text-rose-200 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-rose-300 hover:text-white font-bold ml-2 text-sm"
          >
            ✕
          </button>
        </div>
      )}

      {/* Success Banner for Google Drive */}
      {driveSuccessUrl && (
        <div className="p-4 bg-emerald-950/80 border border-emerald-500/50 rounded-lg text-emerald-200 text-xs space-y-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span className="font-semibold text-emerald-100">Successfully uploaded ZIP bundle to your Google Drive!</span>
          </div>
          <div>
            <a
              href={driveSuccessUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white font-semibold rounded-md transition-colors"
            >
              <span>View Bundle in Google Drive</span>
              <Cloud className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* Real-time PDF Download & Zipping Progress Bar */}
      {zipProgress && (
        <div className="p-3.5 bg-emerald-950/90 border border-emerald-500/50 rounded-xl text-emerald-100 text-xs space-y-2.5 shadow-lg transition-all animate-fadeIn">
          <div className="flex items-center justify-between font-semibold gap-2">
            <span className="flex items-center gap-2 truncate">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <span className="truncate font-medium text-emerald-100">
                {zipProgress.status === 'compressing'
                  ? 'Compressing downloaded PDFs into ZIP archive...'
                  : zipProgress.current > 0
                  ? `[${zipProgress.current}/${zipProgress.total}] Downloading "${zipProgress.title}"`
                  : zipProgress.title}
              </span>
            </span>
            <span className="font-mono text-xs font-bold text-emerald-300 shrink-0">
              {zipProgress.status === 'compressing'
                ? '99%'
                : zipProgress.total > 0
                ? `${Math.round(((zipProgress.current - 1 + (zipProgress.totalBytes ? zipProgress.downloadedBytes / zipProgress.totalBytes : 0.5)) / zipProgress.total) * 100)}%`
                : '0%'}
            </span>
          </div>

          <div className="w-full bg-emerald-900/80 rounded-full h-2.5 overflow-hidden border border-emerald-700/60 p-0.5">
            <div
              className="bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-300 h-1.5 rounded-full transition-all duration-300 ease-out shadow-xs"
              style={{
                width:
                  zipProgress.status === 'compressing'
                    ? '98%'
                    : zipProgress.total > 0
                    ? `${Math.min(
                        100,
                        Math.max(
                          4,
                          Math.round(
                            ((zipProgress.current - 1 + (zipProgress.totalBytes ? zipProgress.downloadedBytes / zipProgress.totalBytes : 0.5)) /
                              zipProgress.total) *
                              100
                          )
                        )
                      )}%`
                    : '4%',
              }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-emerald-300/80 font-mono">
            <span>
              {zipProgress.downloadedBytes > 0
                ? `Fetched ${formatBytes(zipProgress.downloadedBytes)}${
                    zipProgress.totalBytes ? ` / ${formatBytes(zipProgress.totalBytes)}` : ''
                  }`
                : 'Downloading file buffer...'}
            </span>
            <span>
              {zipProgress.current > 0 ? `PDF ${zipProgress.current} of ${zipProgress.total}` : ''}
            </span>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
        
        {/* Zip contents overview list */}
        <div className="text-[11px] font-mono-academic text-amber-200/80 space-y-0.5">
          <div>📄 <strong className="text-white">metadata.csv</strong> (Title, Authors, DOI, OA Status)</div>
          <div>📚 <strong className="text-white">references.bib</strong> (BibTeX citations)</div>
          <div>📝 <strong className="text-white">not-downloaded.txt</strong> (Paywalled/missing DOI guide)</div>
          {includePdfs && <div>📁 <strong className="text-white">pdfs/</strong> ({oaCount} fetched OA research papers)</div>}
        </div>

        {/* Action Triggers */}
        <div className="flex flex-wrap items-center gap-3">
          
          {/* Download All PDFs ZIP */}
          <button
            onClick={handleDownloadPdfsZip}
            disabled={isExportingPdfsZip || oaCount === 0}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer shadow-md ${
              isExportingPdfsZip || oaCount === 0
                ? 'bg-emerald-950/60 text-emerald-700/60 border border-emerald-900/50 cursor-not-allowed'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white active:scale-[0.99] border border-emerald-400/30'
            }`}
            title="Create a zip archive containing ONLY the Open Access PDF files"
          >
            {isExportingPdfsZip ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Zipping {oaCount} PDFs...</span>
              </>
            ) : (
              <>
                <FileText className="w-4 h-4 text-emerald-200" />
                <span>Download All PDFs ({oaCount}) ZIP</span>
              </>
            )}
          </button>

          {/* Download Full Bundle Zip */}
          <button
            onClick={handleDownloadZip}
            disabled={isExportingZip || selectedReferences.length === 0}
            className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer shadow-md ${
              isExportingZip || selectedReferences.length === 0
                ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-900 active:scale-[0.99]'
            }`}
          >
            {isExportingZip ? (
              <>
                <div className="w-4 h-4 border-2 border-slate-900/30 border-t-slate-900 rounded-full animate-spin" />
                <span>Creating Full Bundle...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download Full Bundle ZIP</span>
              </>
            )}
          </button>

          {/* Upload to Google Drive */}
          <button
            onClick={handleUploadToGoogleDrive}
            disabled={isUploadingDrive || selectedReferences.length === 0}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer border shadow-md ${
              isUploadingDrive || selectedReferences.length === 0
                ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                : 'bg-white/10 hover:bg-white/20 border-white/20 text-white active:scale-[0.99]'
            }`}
            title="Upload directly to your Google Drive account"
          >
            {isUploadingDrive ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Uploading to Drive...</span>
              </>
            ) : (
              <>
                <Cloud className="w-4 h-4 text-sky-300" />
                <span>Upload to Google Drive</span>
              </>
            )}
          </button>

          {!settings.googleClientId && (
            <button
              onClick={onOpenSettings}
              className="text-[11px] text-amber-300 hover:underline flex items-center gap-1"
              title="Set Google OAuth Client ID to enable Drive upload"
            >
              <Settings className="w-3 h-3" />
              <span>Set Drive Client ID</span>
            </button>
          )}

        </div>

      </div>

    </div>
  );
};
