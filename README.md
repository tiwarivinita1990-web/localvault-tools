# LocalVault Tools

**100% Client-Side Privacy-First Document, Image & Business Utility Hub** with automated Programmatic SEO static generation.

## Why This Project Works for Low-Intervention Automation
- **Zero Server Cost:** Image KB compression, signature contrast cleanup, PDF merging/splitting, Image-to-PDF building, and GST/HRA PDF generation all run locally in the user's browser via HTML5 Canvas, `pdf-lib`, and `qrcode-generator`.
- **Programmatic SEO Pipeline:** Every tool preset in `data/presets.json` automatically generates its own optimized landing page (`/tools/<slug>/index.html`), FAQ schema (`JSON-LD`), and entry in `sitemap.xml`.
- **Automated Deployment:** `.github/workflows/build-and-deploy.yml` rebuilds and deploys `dist/` automatically on push.

## Quick Commands
```bash
npm install
npm run build   # Generates dist/ (18 pages + sitemap.xml + offline assets)
npm run dev     # Serves dist/ on http://localhost:4173
```

## Adding New SEO Tool Pages (Minimum Intervention)
1. Add a new object to the `presets` array inside `data/presets.json`.
2. Run `npm run build` (or push to `main` so GitHub Actions builds automatically).
