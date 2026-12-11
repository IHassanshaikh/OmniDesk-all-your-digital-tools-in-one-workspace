<div align="center">

<img src="src/app/icon.svg" alt="OmniDesk logo" width="72" height="72" />

# OmniDesk

**All your digital tools in one workspace.**<br/>
Convert files, edit PDFs, read invoices, write drafts, and describe multi-step jobs in plain language.

**[Try the live demo](https://omni-desk-ten.vercel.app)**

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![Gemini](https://img.shields.io/badge/Google-Gemini-4285F4?logo=googlegemini&logoColor=white)
![Tests](https://img.shields.io/badge/tests-68%20passing-16A34A)

<br/>

<img src="docs/screenshots/home.png" alt="OmniDesk home page with the tool sidebar, search and popular tools" width="900" />

</div>

---

## Why OmniDesk

- **Your files stay on your device.** Image, PDF, spreadsheet and OCR tools run in the browser. Nothing is uploaded.
- **Every tool works.** There are no buttons that only look finished. What is not built is listed [below](#not-built).
- **AI that plans, code that does the work.** In the AI Workspace you describe a job, check the steps, then run them. Gemini never runs code and never does the arithmetic. Invoice totals are plain, tested code.
- **Careful with your data.** AI features need an explicit tick-box agreement first, say what is sent, and show extracted data for correction before it is used.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/ai-workspace-plan.png" alt="AI Workspace showing a three-step plan: convert, compress, create ZIP" /></td>
    <td width="50%"><img src="docs/screenshots/ai-workspace-results.png" alt="AI Workspace after the run, showing size savings and the ZIP download" /></td>
  </tr>
  <tr>
    <td align="center"><b>AI Workspace</b>: check the plan before anything runs</td>
    <td align="center"><b>Results</b>: size savings and one download</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/invoice-generator.png" alt="Invoice generator with a live preview" /></td>
    <td width="50%"><img src="docs/screenshots/pdf-organize.png" alt="PDF page organiser with page previews" /></td>
  </tr>
  <tr>
    <td align="center"><b>Invoice generator</b>: live preview, PDF download</td>
    <td align="center"><b>PDF organiser</b>: reorder, rotate, delete pages</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/image-compress.png" alt="Image compressor showing how much space each file saved" /></td>
    <td width="50%"><img src="docs/screenshots/tools.png" alt="All tools page grouped by category" /></td>
  </tr>
  <tr>
    <td align="center"><b>Image compressor</b>: see what you saved</td>
    <td align="center"><b>All tools</b>: grouped by category</td>
  </tr>
</table>

<div align="center">
<img src="docs/screenshots/home-mobile.png" alt="OmniDesk on a phone" width="260" />
<br/><sub>Works on phones too</sub>
</div>

## What you can do

| Area | Tools |
|---|---|
| **Images** | Convert (PNG, JPG, WEBP; AVIF, BMP, GIF and SVG as input), compress, resize, rotate and flip |
| **PDF** | Merge, split, extract pages, organise pages (reorder, rotate, delete), rotate, PDF to images, images to PDF, PDF text |
| **Spreadsheets** | Excel to CSV, CSV to Excel, Excel to JSON, JSON to Excel |
| **OCR** | Photos and scanned PDFs to text (English) |
| **Business** | Invoice, quotation, estimate, proforma, purchase order and receipt generator, with PDF download |
| **AI** | Invoice and receipt reader with editable fields, email writer, document summariser with Word download, grammar and rewrite |
| **AI Workspace** | Plan a task in plain language, review the steps, run them. Three ready-made workflows run without the planner |
| **Utilities** | JSON formatter, Base64, word counter, case converter, QR code |

### Ready-made workflows

1. **Images to WEBP, compressed, in a ZIP**
2. **Invoice to Excel with a payment reminder**: read the invoice, check the fields, build the spreadsheet, draft the email
3. **Summarise a document into Word**

## How it works

A tool is an **operation** (`src/lib/ops/catalog.ts`): an id, the file types it takes and gives, validated options, and a `run` function. Tool pages and the AI Workspace call the same operations, so anything you can click you can also automate.

```mermaid
flowchart LR
    A[You describe the job] --> B[Gemini proposes steps]
    B --> C{Validator}
    C -->|unknown operation, bad option,<br/>wrong file type| X[Rejected]
    C -->|valid| D[You review the plan]
    D --> E[Operations run in your browser]
    E --> F[Download results]
```

- **File processing runs in the browser** with Canvas, pdf-lib, PDF.js, ExcelJS, Tesseract.js and JSZip.
- **The server only talks to Gemini** (`src/app/api/ai/*`). Requests are same-origin only, size-limited and rate-limited. Models are `gemini-3.5-flash-lite` first and `gemini-3.8-flash` as fallback. A stalled request is retried once, an overloaded one gets a second round, and a quota error is reported straight away.
- **Plans are validated before they run** (`src/lib/workflow/validate.ts`): known operations only, options checked against a schema, file types matched, at most 8 steps.
- **Money maths uses whole minor units** (cents), never floating point.

```
src/lib/ops/        engines and the operation catalog
src/lib/workflow/   plan validation, runner, ready-made plans
src/lib/ai/         Gemini access (server only), schemas, rate limit
src/lib/invoice/    invoice maths and PDF drawing
src/components/     tool runner, uploader, results, workspace
src/app/            pages and API routes
samples/            made-up files for trying things out
```

## Run it

```bash
npm install
cp .env.example .env.local     # on Windows: copy .env.example .env.local
npm run dev                    # http://localhost:3000
```

Create a key in [Google AI Studio](https://aistudio.google.com/apikey) and set it in `.env.local`:

```env
GEMINI_API_KEY=your-key
# optional
GEMINI_MODEL_FAST=gemini-3.5-flash-lite
GEMINI_MODEL_SMART=gemini-3.8-flash
```

The file tools work without a key. Only the AI features need it. Never put the key in a `NEXT_PUBLIC_` variable.

| Command | What it does |
|---|---|
| `npm test` | 68 unit tests: invoice maths, plan validation, PDF and spreadsheet logic, CSV safety |
| `npm run lint` · `npm run typecheck` | Static checks |
| `npm run build` | Production build |
| `npm run samples` | Re-creates the made-up files in `samples/` |

Try the AI features with the files in [`samples/`](samples). They are invented, so nothing private is sent to Gemini.

## Quality checks

Checked in a real browser against a production build:

- Every tool and category page loads, and unknown pages return a proper 404.
- Bad input gets a clear message: empty, corrupt, wrong-type, oversized and over-limit files, impossible page ranges, invalid JSON and Base64.
- Edge cases covered by tests or manual runs: transparent PNG to JPG, SVG with a script, 24-megapixel photos, 30-page PDFs with cancel, spreadsheets with formulas, dates and duplicate headers, CSV formula injection, leading zeros, and duplicate file names in ZIPs.
- The AI flows ran end to end on the real Gemini API with made-up documents, including a document that tries to give the model instructions.
- Security headers, same-origin checks, request-size limits and rate limiting on the API routes; the key never reaches the browser.
- Accessibility: every page has one heading level 1, labelled controls, named buttons and links, visible keyboard focus, and text contrast of at least 4.5:1. Errors are announced as alerts.
- Phones: no sideways scrolling on any page at 375 px and 320 px, a menu drawer that closes on Escape, and tap targets of at least 32 px for links and buttons.
- AI failure modes were tested with a stand-in Gemini server: overloaded (503), quota (429), stalled responses, and an unavailable model.

## Limits to know about

- **Gemini free tier:** quotas are small and not published per model in Google's docs. Check yours in [AI Studio](https://aistudio.google.com/rate-limit). On the free tier Google may use submitted content to improve its products, so use made-up documents for demos.
- **Rate limiting** is in memory per server instance. It protects a demo, not a busy public site, which needs a shared store.
- **AI uploads** are capped at 4 MB (images are shrunk first) because of Vercel's 4.5 MB request limit.
- **Text recognition** downloads its engine and English language data from jsDelivr on first use.
- **Invoice PDFs** use a Latin, Greek and Cyrillic font. Other scripts print as `?` and you are warned.

## Not built

Office to PDF and PDF to Word (they need LibreOffice), PDF compression, PDF passwords and editing, background removal, accounts and history. The reasoning is in [PLAN.md](PLAN.md).

## Deploying to Vercel

Import the repository, set `GEMINI_API_KEY` (and optionally the two model variables) in the project settings, and deploy. `npm install` runs `scripts/copy-assets.mjs`, which copies the PDF.js fonts into `public/pdfjs/`.

## License

MIT. See [LICENSE](LICENSE).
