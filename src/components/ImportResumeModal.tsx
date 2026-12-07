import React, { useState } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import { CVData } from '../types/cv';
import { parseDocxResumeFile, parseResumeJSON, parseResumePlainText } from '../lib/importer';

interface ImportResumeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (cv: CVData, mode: 'new-profile' | 'replace-active', suggestedName?: string) => void;
}

export const ImportResumeModal: React.FC<ImportResumeModalProps> = ({
  isOpen,
  onClose,
  onImport,
}) => {
  const [tab, setTab] = useState<'file' | 'paste'>('file');
  const [pastedText, setPastedText] = useState('');
  const [parsedPreview, setParsedPreview] = useState<{ cv: CVData; name?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setLoading(true);
    try {
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith('.docx')) {
        const cv = await parseDocxResumeFile(file);
        setParsedPreview({ cv, name: file.name.replace(/\.docx$/i, '') });
      } else if (lowerName.endsWith('.json')) {
        const text = await file.text();
        const result = parseResumeJSON(text);
        setParsedPreview({ cv: result.cv, name: result.suggestedProfileName });
      } else if (lowerName.endsWith('.txt') || lowerName.endsWith('.md')) {
        const text = await file.text();
        const cv = parseResumePlainText(text);
        setParsedPreview({ cv, name: file.name.replace(/\.(txt|md)$/i, '') });
      } else {
        setError('Unsupported file type. Upload a Word (.docx), JSON (.json), or text (.txt / .md) resume.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse resume file.');
    } finally {
      setLoading(false);
    }
  };

  const handleParsePasted = () => {
    setError(null);
    if (pastedText.trim().length < 25) {
      setError('Paste at least a few lines of your resume text or JSON first.');
      return;
    }
    try {
      if (pastedText.trim().startsWith('{')) {
        const result = parseResumeJSON(pastedText);
        setParsedPreview({ cv: result.cv, name: result.suggestedProfileName });
      } else {
        const cv = parseResumePlainText(pastedText);
        setParsedPreview({ cv, name: cv.personal.headline || cv.personal.fullName });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not parse pasted text.');
    }
  };

  const finalize = (mode: 'new-profile' | 'replace-active') => {
    if (!parsedPreview) return;
    onImport(parsedPreview.cv, mode, parsedPreview.name);
    setParsedPreview(null);
    setPastedText('');
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B18]/40 p-4">
      <div className="w-full max-w-2xl rounded-xl border border-[#E5E2DA] bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFECE6]">
          <div>
            <h2 className="font-display text-base font-semibold text-[#262420]">
              Quick Resume Importer
            </h2>
            <p className="text-xs text-[#6E6A63] mt-0.5">
              Import locally from Word (.docx), JSON Resume, Rest CV JSON, or pasted text.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#6E6A63] hover:text-[#262420] rounded-lg hover:bg-[#F3F1EC]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F3F1EC]">
            <button
              type="button"
              onClick={() => {
                setTab('file');
                setError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'file' ? 'bg-white text-[#262420] shadow-xs' : 'text-[#6E6A63] hover:text-[#262420]'
              }`}
            >
              Upload DOCX / JSON / TXT
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('paste');
                setError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'paste' ? 'bg-white text-[#262420] shadow-xs' : 'text-[#6E6A63] hover:text-[#262420]'
              }`}
            >
              Paste Raw Resume Text
            </button>
          </div>

          {tab === 'file' ? (
            <label className="flex flex-col items-center justify-center border border-dashed border-[#CFC9BC] rounded-lg p-8 bg-[#FAF9F6] hover:bg-[#F4F2EC] cursor-pointer transition-colors text-center">
              <Upload className="w-6 h-6 text-[#1F513F] mb-2" />
              <span className="text-sm font-medium text-[#262420]">
                {loading ? 'Parsing resume file locally...' : 'Choose a .docx, .json, or .txt resume file'}
              </span>
              <span className="text-xs text-[#6E6A63] mt-1">
                100% client-side parsing — your file never leaves your browser
              </span>
              <input
                type="file"
                accept=".docx,.json,.txt,.md"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
            </label>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={7}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste your existing resume text (or JSON Resume) here..."
                className="w-full rounded-lg border border-[#DDD8CE] bg-white p-3 text-sm text-[#262420] placeholder:text-[#9A958B] focus:border-[#1F513F] focus:outline-none focus:ring-2 focus:ring-[#1F513F]/15"
              />
              <button
                type="button"
                onClick={handleParsePasted}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1F513F] hover:bg-[#173E30] rounded-lg transition-colors"
              >
                <FileText className="w-3.5 h-3.5" /> Parse Pasted Resume
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-[#E7C2BC] bg-[#FDF4F3] px-4 py-3 text-xs text-[#9C2F21]">
              {error}
            </div>
          )}

          {parsedPreview && (
            <div className="rounded-lg border border-[#D8E5DF] bg-[#F4F9F6] p-4 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-sm font-semibold text-[#1F513F]">
                  Ready to import: {parsedPreview.cv.personal.fullName || 'Unnamed Candidate'}
                </div>
                <div className="text-xs text-[#5E5A53] font-mono-tabular">
                  {parsedPreview.cv.experience.length} roles · {parsedPreview.cv.projects.length} projects ·{' '}
                  {parsedPreview.cv.skills.reduce((a, g) => a + g.items.length, 0)} skills ·{' '}
                  {parsedPreview.cv.education.length} education
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => finalize('new-profile')}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#1F513F] hover:bg-[#173E30] rounded-lg transition-colors"
                >
                  Import as New Profile
                </button>
                <button
                  type="button"
                  onClick={() => finalize('replace-active')}
                  className="px-4 py-2 text-xs font-medium text-[#262420] bg-white border border-[#D4CFC3] hover:bg-[#F6F5F1] rounded-lg transition-colors"
                >
                  Overwrite Active Profile
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
