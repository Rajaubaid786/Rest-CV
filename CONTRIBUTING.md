# Contributing to Rest CV

Thank you for helping make **Rest CV** the cleanest local-first, open-source CV tailoring studio for job seekers everywhere.

## Ways to Contribute

1. **Add a New CV Template** (regional standards, creative styles, industry formats)
2. **Expand the Offline ATS Lexicon** (add multi-word skills and action verbs for healthcare, finance, legal, mechanical engineering, academia, etc.)
3. **Improve Importers & Exporters** (PDF/DOCX parsing accuracy, additional export formats like LaTeX `.tex`)
4. **Report Bugs or UX Friction** via GitHub Issues

---

## How to Add a New Template (3 Steps)

Rest CV uses a declarative template registry so every new template automatically appears in the 22+ Template Library, Studio quick-switcher, Live Preview, and Vector PDF Export pipeline.

### Step 1: Register Metadata in `src/templates/registry.ts`

Add a new `LayoutEngine` union member and append a `TemplateConfig` entry to `CV_TEMPLATES`:

```ts
{
  id: 'german-lebenslauf',
  name: 'German Lebenslauf',
  category: 'International', // International | Academic | Minimal | Executive | Technical | Creative
  atsRating: 'ATS 100%',
  layoutType: 'two-column-left',
  paperDefault: 'a4',
  accentDefault: '#1F513F',
  description: 'Tabular German curriculum vitae with crisp left-column date alignment.',
  author: '@your-github-handle',
  bestFor: 'DACH region engineering, research, and corporate roles',
  engine: 'german-lebenslauf',
  fontFamily: 'sans',
  headerAlign: 'left',
}
```

### Step 2: Implement the Layout in `src/templates/CVPreviewRenderer.tsx`

Add your layout branch in `CVPreviewRenderer.tsx` respecting:
- `paperSize` (`a4` = `794px`, `letter` = `816px`)
- `forPrint` (`width: '100%'` and `minHeight: 'auto'` when printing)
- `cv.sectionOrder` and `cv.hiddenSections` (so drag-and-drop section reordering always works)
- `.cv-print-break-avoid` on individual job/project blocks so entries never split awkwardly across PDF pages

### Step 3: Verify & Open a Pull Request

```bash
npm run lint
npm run build
```

Test your template with both sample profiles in A4 and US Letter, check the Print-to-PDF preview, and include a screenshot in your Pull Request!
