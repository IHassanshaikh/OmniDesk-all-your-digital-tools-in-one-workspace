# OmniDesk — Build Plan

**Goal:** a working hackathon prototype by **Wednesday 16 December 2026**, building from Friday 11 December.
**Promise:** every visible tool works. Anything not built does not appear in the UI.
**Signature feature:** AI Workspace. Upload files, describe a multi-step task, get real output files back.

---

## Status (11 December 2026)

All P0 items and the P1 utilities are built and checked in the browser, and the production build passes. The three AI Workspace workflows ran on the real Gemini API with made-up documents.

Not done yet: deployment (needs a GitHub repository and a Vercel account), the demo video, a check in Safari, and the P1 extras (crop, watermark, page numbers, more invoice templates). Two small departures from the stack list: plain Tailwind components instead of shadcn/ui, and CSS transitions instead of Framer Motion.

## 1. Changes to the original spec

| Spec said | Plan does | Why |
|---|---|---|
| Process files on the server (Sharp, API routes) | **Process in the browser.** The server only calls Gemini | Vercel rejects request bodies over 4.5 MB by default. Files stay on the user's device, and there is no temp storage to secure or clean up |
| Supabase auth, database, dashboard | **Not in v1** | The spec makes accounts optional. No dead "Sign In" buttons |
| DOCX/XLSX/PPTX to PDF, PDF to Word | **Not in v1** | Needs LibreOffice, which is not installed here and does not run on Vercel |
| PDF compress, password protect/remove | **Not in v1** | `pdf-lib` does not encrypt, and cannot recompress a PDF meaningfully without extra work |
| `xlsx` (SheetJS) | **ExcelJS + PapaParse** | The npm copy of `xlsx` is old (0.18.5) and has known security advisories |
| One page folder per tool | **One `/tools/[slug]` route driven by a registry** | Adding a tool means adding one entry |
| Pricing page | **Dropped** | There is nothing to sell yet |

## 2. Scope

### Must ship (P0)

| Area | Tools |
|---|---|
| Image | Convert (PNG, JPG, WEBP; also AVIF, BMP, SVG as input), compress, resize, rotate/flip, batch + ZIP |
| PDF | Merge, split/extract, organise pages (reorder, delete, rotate), PDF to images, images to PDF |
| Spreadsheet | XLSX to CSV, CSV to XLSX, XLSX to/from JSON |
| OCR | Image or scanned PDF to text (Tesseract.js, English) |
| Business | Invoice generator: live preview, automatic totals, currency, logo, PDF download |
| AI | Invoice extraction (editable results), email writer, summarise |
| **AI Workspace** | Three workflows (section 4) |
| Site | Homepage, all-tools page, search, sidebar/drawer, privacy, terms |

### If time allows (P1)
JSON formatter, Base64, word counter, case converter, QR code, crop, watermark, page numbers, PDF text extraction, second and third invoice templates.

### Later
Office-to-PDF, PDF to Word, PDF editor and annotations, PDF compression and passwords, background removal, enhancement, TIFF/XLS/ODS, handwriting, accounts and history.

## 3. Architecture

One idea holds it together: **a tool is a function, and both the tool pages and the AI Workspace call the same function.**

```
Operation = { id, accepts, produces, optionsSchema (Zod), usesAI, run(inputs, options, signal) }

Tool page      ──┐
                 ├──► Operation registry ──► browser engines (Canvas, pdf-lib, PDF.js,
AI Workspace   ──┘                           ExcelJS, Tesseract.js, docx, JSZip)
                                         └─► /api/ai/*  ──►  Gemini  (AI operations only)
```

```
src/
  app/            page.tsx, tools/, tools/[slug]/, ai-workspace/, privacy/, terms/
    api/ai/       plan/, extract/, write/
  components/     layout/, tool/ (uploader, options, results), workspace/, ui/
  lib/
    ops/          image.ts, pdf.ts, sheet.ts, ocr.ts, docx.ts, zip.ts
    registry.ts   every tool: slug, category, copy, operation
    workflow/     schema.ts, validate.ts, run.ts
    ai/           gemini.ts (server only), prompts.ts
samples/          real files used for testing and the demo
```

**Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind 4, shadcn/ui, Lucide, Zod, Sonner, `@google/genai`. Use the TypeScript version `create-next-app` installs, not the newest on npm.

**Design:** light theme only. Background `#F8FAFC`, cards `#FFFFFF`, primary `#2563EB`, text `#0F172A`, muted `#64748B`, border `#E2E8F0`, success `#16A34A`, warning `#D97706`, error `#DC2626`. Geist Sans. No gradients, no glass effects.

## 4. AI Workspace

1. The browser sends the request text plus file **names, types and sizes** to `/api/ai/plan`. File contents are not sent for planning.
2. Gemini returns JSON: `{ steps: [{ id, op, options, inputs }], clarification? }`.
3. The app validates it: known `op`, valid options, compatible input and output types. Anything else is rejected.
4. The user sees the steps, and is told which ones send file content to Google. Nothing runs until they confirm.
5. Steps run with per-step status, cancel and retry. Results are reviewed, then downloaded.

| Workflow | Steps |
|---|---|
| Images | convert to WEBP → compress → ZIP |
| Invoice | extract fields → user checks them → XLSX → payment reminder draft |
| Document | read PDF text → summary and dates → DOCX |

Totals and arithmetic are computed in code. Extracted values that the model could not read are marked "not found", never guessed, and totals that do not add up are flagged.

## 5. Gemini

- Default `gemini-3.5-flash-lite` (planning, writing). `gemini-3.8-flash` for extraction. Both set by environment variable, with fallback to the other on a rate-limit error.
- **Free quota is the biggest demo risk.** Third-party reports put 3.8 Flash as low as 5 requests/minute and 20/day, and Flash-Lite around 500/day. Reports conflict and Google's docs do not publish the numbers: **check [AI Studio rate limits](https://aistudio.google.com/rate-limit) with your own key on day 1.**
- A public URL shares your quota with every visitor. Add a best-effort per-IP limit and a clear "AI limit reached" message. All non-AI tools keep working.
- Google uses free-tier content to improve its products. Show a consent notice before any file content is sent, and use only made-up documents in the demo.
- AI uploads are capped at about 4 MB (images are downscaled first).
- Create the client on first use, not at import, so a missing key does not break the build.
- The key lives only in `.env.local` and Vercel settings, never with a `NEXT_PUBLIC_` prefix.

## 6. Schedule

| Day | Build | Done when |
|---|---|---|
| Fri 11 | Scaffold, design system, shell, registry, homepage, image conversion, first deploy | A converted image downloads from the live URL |
| Sat 12 | Remaining image tools, PDF tools, spreadsheet tools, ZIP | Every P0 non-AI file tool passes its sample file |
| Sun 13 | Gemini service, planner, images workflow, OCR, email writer | One natural-language request produces a ZIP |
| Mon 14 | Extraction, invoice and document workflows, invoice generator | All three workflows run end to end |
| Tue 15 | Errors, mobile, privacy/terms, P1 tools, README, final deploy | Checklist below passes on the live URL |
| Wed 16 | Buffer, demo video, submission | Submitted |

**If behind, cut in this order:** P1 tools → document workflow → spreadsheet JSON → rotate/flip. Never cut the images and invoice workflows.

## 7. Definition of done (per tool)

- Real sample file in, output opens correctly in its normal application.
- Wrong type (checked by file signature), oversize, corrupt and password-protected files give a clear message.
- Reset clears everything. Works at 375 px width.
- AI tools: missing key, rate limit and malformed model output are handled.
- Text exported to CSV/XLSX is escaped so it cannot run as a formula.

Automated tests (Vitest) cover the pure logic: invoice totals, plan validation, spreadsheet and PDF operations. Image and OCR output is checked in the browser.

## 8. Risks

| Risk | Mitigation |
|---|---|
| Gemini quota runs out while demoing | Check limits day 1, record the video early on the 16th, keep a recorded take |
| Safari cannot export WEBP from Canvas | WASM encoder fallback |
| Large files freeze the tab | Size and page limits, web workers for heavy work |
| Tesseract is slow or weak on photos | Progress bar; use Gemini for invoice extraction |
| Scope creep | Registry shows only finished tools; cut order is fixed above |

## 9. Needed from you

1. A Gemini API key from [AI Studio](https://aistudio.google.com/apikey), pasted by you into `.env.local` (not into chat).
2. A GitHub repository and a Vercel account for deployment.
3. The hackathon rules: judging criteria, required technology, what must be submitted, and the exact deadline time.
