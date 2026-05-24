# Typesetter — Manuscript Formatter

A professional web tool for self-published authors to upload a `.docx` manuscript, configure book formatting settings (or let AI suggest them), choose a body font, and download a print-ready PDF.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/manuscript-formatter run dev` — run the frontend (port 26039)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 with multer (file uploads)
- Document parsing: mammoth (.docx → text/HTML)
- PDF generation: pdfkit
- Fonts: downloaded from fontsource CDN at startup, cached in `artifacts/api-server/src/fonts/`
- Frontend: React + Vite + shadcn/ui + Tailwind
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for all API contracts)
- `artifacts/api-server/src/routes/manuscript.ts` — manuscript format & suggest-settings routes
- `artifacts/api-server/src/lib/pdf-formatter.ts` — PDF generation logic (mammoth + pdfkit)
- `artifacts/api-server/src/lib/fonts.ts` — font downloader and resolver
- `artifacts/manuscript-formatter/src/` — React frontend

## Architecture decisions

- `pdfkit`, `mammoth`, `fontkit`, `unicode-properties`, `brotli`, `linebreak`, `png-js` are externalized from the esbuild bundle because they are complex CJS packages that don't bundle cleanly — they are loaded directly from node_modules at runtime.
- `@swc/helpers` is also externalized for the same reason (fontkit depends on it).
- Font TTF files are downloaded from jsDelivr fontsource CDN at server startup and cached locally in `src/fonts/`. Failures fall back to built-in PDF fonts.
- The `/api/manuscript/format` endpoint returns `application/pdf` binary — the frontend uses raw `fetch` + Blob URL for the download rather than the generated Orval hook.
- Suggest-settings uses word-count heuristics to recommend appropriate trim sizes and margins.

## Product

- Upload a `.docx` manuscript
- Choose "AI Auto-Format" (word count heuristics suggest trim/margin/bleed settings) or configure manually
- Select from Garamond, Times New Roman, Tahoma, Palatino Linotype, Baskerville, Georgia — or upload your own `.ttf`/`.otf` font
- Download a formatted, print-ready PDF

## Gotchas

- Always re-run codegen after changing `lib/api-spec/openapi.yaml`
- pdfkit, mammoth and related packages must remain in the `external` list in `artifacts/api-server/build.mjs`
- Font downloads happen at server startup; if CDN is unavailable, built-in fonts are used as fallbacks

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
