import React, { useRef, useState } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import { CVData } from '../types/cv';
import {
  parseDocxResumeFile,
  parsePdfResumeFile,
  parseResumeJSON,
  parseResumePlainText,
} from '../lib/importer';
import { MAX_UPLOAD_BYTES, normalizeCVData } from '../lib/sanitize';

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
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setParsedPreview(null);
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('File exceeds the 10 MB size limit. Please upload a smaller resume file.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setLoading(true);
    try {
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
        const cv = await parsePdfResumeFile(file);
        setParsedPreview({ cv, name: file.name.replace(/\.pdf$/i, '') });
      } else if (lowerName.endsWith('.docx')) {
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
        setError(
          'Unsupported file type. Upload a PDF (.pdf), Word (.docx), JSON (.json), or text (.txt / .md) resume.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse resume file.');
    } finally {
      setLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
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
        const cv = normalizeCVData(parseResumePlainText(pastedText));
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFECE6] dark:border-[#302E29]">
          <div>
            <h2 className="font-display text-base font-semibold text-[#262420] dark:text-[#EFECE6]">
              Quick Resume Importer
            </h2>
            <p className="text-xs text-[#6E6A63] dark:text-[#A8A399] mt-0.5">
              Import locally from PDF (.pdf), Word (.docx), JSON Resume, Rest CV JSON, or pasted text.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#6E6A63] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6] rounded-lg hover:bg-[#F3F1EC] dark:hover:bg-[#282622]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F3F1EC] dark:bg-[#282622]">
            <button
              type="button"
              onClick={() => {
                setTab('file');
                setError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'file'
                  ? 'bg-white dark:bg-[#1F1E1B] text-[#262420] dark:text-[#EFECE6] shadow-xs'
                  : 'text-[#6E6A63] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6]'
              }`}
            >
              Upload PDF / DOCX / JSON / TXT
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('paste');
                setError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'paste'
                  ? 'bg-white dark:bg-[#1F1E1B] text-[#262420] dark:text-[#EFECE6] shadow-xs'
                  : 'text-[#6E6A63] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6]'
              }`}
            >
              Paste Raw Resume Text
            </button>
          </div>

          {tab === 'file' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                handleFileChange(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex flex-col items-center justify-center border border-dashed rounded-lg p-8 cursor-pointer transition-colors text-center ${
                isDragging
                  ? 'border-[#1F513F] dark:border-[#3B8F70] bg-[#EBF2EE]/60 dark:bg-[#1C2E27]/60'
                  : 'border-[#CFC9BC] dark:border-[#413E37] bg-[#FAF9F6] dark:bg-[#191815] hover:bg-[#F4F2EC] dark:hover:bg-[#23211D]'
              }`}
            >
              <Upload className="w-6 h-6 text-[#1F513F] dark:text-[#3B8F70] mb-2" />
              <span className="text-sm font-medium text-[#262420] dark:text-[#EFECE6]">
                {loading
                  ? 'Extracting resume data locally...'
                  : 'Click to browse or drop a .pdf, .docx, .json, or .txt resume'}
              </span>
              <span className="text-xs text-[#6E6A63] dark:text-[#A8A399] mt-1">
                100% client-side PDF & Word parsing — your file never leaves your device
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf,.docx,.json,.txt,.md"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={7}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste your existing resume text (or JSON Resume) here..."
                className="w-full rounded-lg border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] p-3 text-sm text-[#262420] dark:text-[#EFECE6] placeholder:text-[#9A958B] dark:placeholder:text-[#7A756C] focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none focus:ring-2 focus:ring-[#1F513F]/15"
              />
              <button
                type="button"
                onClick={handleParsePasted}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1F513F] hover:bg-[#173E30] dark:bg-[#2D7359] dark:hover:bg-[#3B8F70] rounded-lg transition-colors"
              >
                <FileText className="w-3.5 h-3.5" /> Parse Pasted Resume
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-[#E7C2BC] dark:border-[#6B332C] bg-[#FDF4F3] dark:bg-[#2E1C1A] px-4 py-3 text-xs text-[#9C2F21] dark:text-[#F2A399]">
              {error}
            </div>
          )}

          {parsedPreview && (
            <div className="rounded-lg border border-[#D8E5DF] dark:border-[#2C4A3E] bg-[#F4F9F6] dark:bg-[#182721] p-4 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-sm font-semibold text-[#1F513F] dark:text-[#6CC4A1]">
                  Ready to import: {parsedPreview.cv.personal.fullName || 'Unnamed Candidate'}
                </div>
                <div className="text-xs text-[#5E5A53] dark:text-[#A8A399] font-mono-tabular">
                  {parsedPreview.cv.experience.length} roles · {parsedPreview.cv.projects.length} projects ·{' '}
                  {parsedPreview.cv.skills.reduce((a, g) => a + g.items.length, 0)} skills ·{' '}
                  {parsedPreview.cv.education.length} education
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => finalize('new-profile')}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#1F513F] hover:bg-[#173E30] dark:bg-[#2D7359] dark:hover:bg-[#3B8F70] rounded-lg transition-colors"
                >
                  Import as New Profile
                </button>
                <button
                  type="button"
                  onClick={() => finalize('replace-active')}
                  className="px-4 py-2 text-xs font-medium text-[#262420] dark:text-[#EFECE6] bg-white dark:bg-[#282622] border border-[#D4CFC3] dark:border-[#413E37] hover:bg-[#F6F5F1] dark:hover:bg-[#302E29] rounded-lg transition-colors"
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
