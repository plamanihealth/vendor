# Plamani Vendor — Web Frontend

Static Next.js (App Router, TypeScript, Tailwind CSS) site for `vendor.plamani.com`, rebuilt from the Stitch project as **UI only** with local mock state (no backend API calls, `fetch()`, or real Google OAuth).

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Scripts

```bash
npm run dev        # Start local dev server
npm run typecheck  # TypeScript check (tsc --noEmit)
npm run lint       # ESLint check
npm run build      # Static export to ./out/
```

## Routes & Preview URLs

Public pages (indexed, included in `sitemap.xml`):
- `/` — Marketing landing page
- `/privacy/` — Privacy Policy
- `/terms/` — Terms of Service
- `/delete-account/` — Account & Data Deletion instructions

Order Room UI preview (excluded from `sitemap.xml`, `noindex, nofollow`, `no-referrer`):
- `/order/?state=login` — Login gate modal over blurred wireframe skeleton
- `/order/?state=ready` — Interactive mock Order Room (order list, status dropdown, items bar, chat composer, `Viewed by` popover)
- `/order/?state=invalid` — Invalid or expired share link state
- `/order/?state=removed` — Access removed state

## Environment Variables

Copy `.env.example` to `.env.local` if you need to override defaults. Never place secrets in `NEXT_PUBLIC_*` variables.

## Hosting Headers & Static 404 Note

Because this site uses `output: 'export'`, HTTP response headers cannot be emitted by Next.js itself. Configure your static host (Cloudflare Pages, Vercel, Nginx, S3/CloudFront, etc.) to send:

- On `/order` and `/order/*`:
  - `X-Robots-Tag: noindex, nofollow`
  - `Referrer-Policy: no-referrer`
- Custom 404 page: serve `out/404.html` with HTTP status `404`.
