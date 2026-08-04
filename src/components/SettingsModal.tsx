import React, { useState } from 'react';
import { X, Mail, Cloud, Save, Info, ExternalLink } from 'lucide-react';
import { Settings as SettingsType } from '../types';

interface SettingsModalProps {
  settings: SettingsType;
  isOpen: boolean;
  onClose: () => void;
  onSave: (newSettings: SettingsType) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  isOpen,
  onClose,
  onSave,
}) => {
  const [email, setEmail] = useState(settings.email);
  const [googleClientId, setGoogleClientId] = useState(settings.googleClientId);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      email: email.trim() || 'researcher@refindex.app',
      googleClientId: googleClientId.trim(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white border border-[#E5E0D8] rounded-2xl max-w-lg w-full p-6 shadow-xl relative space-y-5">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-serif-academic font-semibold text-xl text-slate-900">
            Application Settings
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* 1. Contact Email */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Mail className="w-4 h-4 text-amber-700" />
              <span>CrossRef & Unpaywall Contact Email</span>
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="researcher@refindex.app"
              required
              className="w-full text-xs font-mono-academic p-2.5 bg-[#FAF9F6] border border-[#E0DACE] rounded-lg text-slate-800 focus:ring-2 focus:ring-[#2C3E35] focus:outline-none"
            />
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Unpaywall usage policy requires an email address in API calls. CrossRef uses this to place requests in their "polite pool" with faster response times.
            </p>
          </div>

          {/* 2. Google OAuth Client ID */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Cloud className="w-4 h-4 text-sky-600" />
              <span>Google OAuth Client ID (for Google Drive Export)</span>
            </label>
            <input
              type="text"
              value={googleClientId}
              onChange={(e) => setGoogleClientId(e.target.value)}
              placeholder="e.g., 123456789-abc.apps.googleusercontent.com"
              className="w-full text-xs font-mono-academic p-2.5 bg-[#FAF9F6] border border-[#E0DACE] rounded-lg text-slate-800 focus:ring-2 focus:ring-[#2C3E35] focus:outline-none"
            />
            <div className="p-3 bg-amber-50/80 border border-amber-200/80 rounded-lg text-[11px] text-amber-900 leading-relaxed space-y-1">
              <div className="font-semibold flex items-center gap-1">
                <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>How to get a Google OAuth Client ID:</span>
              </div>
              <ol className="list-decimal list-inside space-y-0.5 text-slate-700">
                <li>Go to <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer" className="underline font-semibold text-amber-800">Google Cloud Console Credentials</a>.</li>
                <li>Create an "OAuth 2.0 Client ID" with application type "Web application".</li>
                <li>Add this app's origin (<code className="font-mono-academic text-[10px] bg-amber-100/80 px-1 py-0.5 rounded">{window.location.origin}</code>) to "Authorized JavaScript origins".</li>
                <li>Paste the generated Client ID above.</li>
              </ol>
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#2C3E35] hover:bg-[#1E2E27] text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer shadow-xs"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Settings</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
