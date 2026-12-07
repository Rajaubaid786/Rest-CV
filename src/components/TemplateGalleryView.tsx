import React, { useMemo, useState } from 'react';
import { Check, Code2, Copy, Search } from 'lucide-react';
import { CVData, TemplateCategory } from '../types/cv';
import { CV_TEMPLATES, TEMPLATE_CONTRIBUTION_SNIPPET } from '../templates/registry';
import { CVPreviewRenderer } from '../templates/CVPreviewRenderer';

interface TemplateGalleryViewProps {
  previewCV: CVData;
  activeTemplateId: string;
  onSelectTemplate: (templateId: string) => void;
}

const CATEGORIES: Array<'All' | TemplateCategory> = [
  'All',
  'International',
  'Academic',
  'Minimal',
  'Executive',
  'Technical',
  'Creative',
];

export const TemplateGalleryView: React.FC<TemplateGalleryViewProps> = ({
  previewCV,
  activeTemplateId,
  onSelectTemplate,
}) => {
  const [category, setCategory] = useState<'All' | TemplateCategory>('All');
  const [search, setSearch] = useState('');
  const [showContribute, setShowContribute] = useState(false);
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CV_TEMPLATES.filter((t) => {
      if (category !== 'All' && t.category !== category) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.bestFor.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(TEMPLATE_CONTRIBUTION_SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#E5E2DA] dark:border-[#302E29]">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#262420] dark:text-[#EFECE6]">
            Template Library
          </h1>
          <p className="text-sm text-[#6E6A63] dark:text-[#A8A399] mt-1">
            {CV_TEMPLATES.length} curated open-source templates rendered live with your current profile data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8B867D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Europass, LaTeX, Academic..."
              className="pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#1F1E1B] border border-[#DDD8CE] dark:border-[#3A3731] rounded-lg text-[#262420] dark:text-[#EFECE6] placeholder:text-[#9A958B] dark:placeholder:text-[#7A756C] focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none w-64"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowContribute((v) => !v)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#262420] dark:text-[#EFECE6] bg-white dark:bg-[#1F1E1B] border border-[#D8D4CA] dark:border-[#3A3731] hover:bg-[#F3F1EC] dark:hover:bg-[#282622] rounded-lg transition-colors whitespace-nowrap"
          >
            <Code2 className="w-3.5 h-3.5 text-[#1F513F] dark:text-[#6CC4A1]" />
            {showContribute ? 'Hide GitHub Guide' : 'Contribute a Template'}
          </button>
        </div>
      </div>

      {/* Open-Source GitHub Contribution Blueprint */}
      {showContribute && (
        <div className="rounded-xl border border-[#DCE5E0] dark:border-[#2C4A3E] bg-white dark:bg-[#1F1E1B] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#262420] dark:text-[#EFECE6]">
                Open-Source Template Plugin Spec (GitHub Community)
              </h2>
              <p className="text-xs text-[#6E6A63] dark:text-[#A8A399] mt-0.5">
                Rest CV registers templates declaratively so community contributors can add regional or discipline-specific CV formats in a single pull request.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopySnippet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1F513F] dark:text-[#6CC4A1] bg-[#EBF2EE] dark:bg-[#1C2E27] hover:bg-[#DFECE5] rounded-md transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Template Spec'}
            </button>
          </div>
          <pre className="rounded-lg bg-[#1C1B18] text-[#EAE7DF] p-4 text-xs font-mono-tabular overflow-x-auto leading-relaxed border border-[#302E29]">
            {TEMPLATE_CONTRIBUTION_SNIPPET}
          </pre>
        </div>
      )}

      {/* Segmented Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => {
          const count =
            cat === 'All' ? CV_TEMPLATES.length : CV_TEMPLATES.filter((t) => t.category === cat).length;
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#1F513F] dark:bg-[#2D7359] text-white'
                  : 'bg-white dark:bg-[#1F1E1B] border border-[#E5E2DA] dark:border-[#302E29] text-[#5E5A53] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6] hover:bg-[#F3F1EC] dark:hover:bg-[#282622]'
              }`}
            >
              {cat} <span className="font-mono-tabular opacity-80">({count})</span>
            </button>
          );
        })}
      </div>

      {/* 22-Template Live Preview Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B] p-12 text-center">
          <p className="text-sm text-[#6E6A63] dark:text-[#A8A399]">No templates match “{search}”.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategory('All');
            }}
            className="mt-3 px-4 py-2 text-xs font-medium text-[#1F513F] dark:text-[#6CC4A1] bg-[#EBF2EE] dark:bg-[#1C2E27] rounded-lg"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((tpl) => {
            const isSelected = tpl.id === activeTemplateId;
            return (
              <div
                key={tpl.id}
                className={`rounded-xl border bg-white dark:bg-[#1F1E1B] overflow-hidden flex flex-col transition-all ${
                  isSelected
                    ? 'border-[#1F513F] dark:border-[#3B8F70] ring-2 ring-[#1F513F]/15 dark:ring-[#3B8F70]/25'
                    : 'border-[#E5E2DA] dark:border-[#302E29] hover:border-[#C8C2B6] dark:hover:border-[#47433B]'
                }`}
              >
                {/* Live Scaled Document Thumbnail */}
                <div className="relative h-[290px] bg-[#EFECE6] dark:bg-[#12110F] overflow-hidden border-b border-[#E5E2DA] dark:border-[#302E29] flex justify-center pt-4">
                  <div
                    className="origin-top shadow-sm pointer-events-none select-none"
                    style={{
                      transform: 'scale(0.36)',
                      width: tpl.paperDefault === 'a4' ? '794px' : '816px',
                    }}
                  >
                    <CVPreviewRenderer
                      cv={previewCV}
                      templateId={tpl.id}
                      paperSize={tpl.paperDefault}
                      accentColor={tpl.accentDefault}
                      thumbnail
                    />
                  </div>
                </div>

                {/* Clean Unboxed Metadata & Action */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold text-[#262420] dark:text-[#EFECE6]">
                        {tpl.name}
                      </h3>
                      <span className="text-xs font-mono-tabular text-[#1F513F] dark:text-[#6CC4A1] font-medium whitespace-nowrap">
                        {tpl.atsRating}
                      </span>
                    </div>
                    <div className="text-xs text-[#7A756C] dark:text-[#8E897F] mt-1">
                      {tpl.category} · {tpl.paperDefault.toUpperCase()} · {tpl.author}
                    </div>
                    <p className="text-xs text-[#5E5A53] dark:text-[#A8A399] mt-2 leading-relaxed">
                      {tpl.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#F0EDE6] dark:border-[#2C2A25] flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#7A756C] dark:text-[#8E897F] truncate">
                      {tpl.bestFor}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectTemplate(tpl.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-[#EBF2EE] dark:bg-[#1C2E27] text-[#1F513F] dark:text-[#6CC4A1]'
                          : 'bg-[#1F513F] dark:bg-[#2D7359] text-white hover:bg-[#173E30] dark:hover:bg-[#3B8F70]'
                      }`}
                    >
                      {isSelected ? 'Active Style' : 'Use Template'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
