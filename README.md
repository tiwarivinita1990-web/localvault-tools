# LocalVault Tools

**100% Client-Side Privacy-First Document, Image & Business Utility Hub** with automated **1-Tool-Per-Day** Programmatic SEO publishing.

## Daily Automated Workflow (GitHub Actions)
- **Live Tools:** `data/presets.json` (16 initial verified tools)
- **30-Day Backlog Queue:** `data/backlog.json` (30 distinct validated tools ready to drip-publish)
- **Daily Cron (`.github/workflows/daily-publish.yml`):** Runs automatically at `04:00 UTC` (`09:30 AM IST`) every day:
  1. Executes `node scripts/publish-daily-tool.mjs`
  2. Promotes 1 tool from `data/backlog.json` into `data/presets.json`
  3. Rebuilds all HTML pages, JSON-LD FAQ schemas, and `sitemap.xml`
  4. Commits updated JSON files and deploys `dist/` to GitHub Pages

## Commands
```bash
npm install
npm run build         # Generates dist/ (HTML pages + sitemap.xml + offline assets)
npm run publish:dry   # Preview the next tool queued for daily publishing
npm run publish:daily # Promote next tool from backlog.json and rebuild dist/
npm run dev           # Serves dist/ locally on http://localhost:4173
```
