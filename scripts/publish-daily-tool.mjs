import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PRESETS_PATH = path.join(ROOT, 'data/presets.json');
const BACKLOG_PATH = path.join(ROOT, 'data/backlog.json');

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');

function validatePreset(item) {
  const required = ['slug', 'category', 'tool', 'badge', 'title', 'seoTitle', 'metaDescription', 'subtitle'];
  for (const key of required) {
    if (!item[key] || typeof item[key] !== 'string') {
      throw new Error(`Backlog item missing required string field "${key}"`);
    }
  }
  const validTools = new Set(['image-kb', 'pdf-merge', 'pdf-split', 'img-to-pdf', 'doc-gen', 'pdf-extract']);
  if (!validTools.has(item.tool)) {
    throw new Error(`Invalid tool engine "${item.tool}" for slug "${item.slug}"`);
  }
  if (!Array.isArray(item.specs) || item.specs.length === 0) {
    throw new Error(`Missing specs array for "${item.slug}"`);
  }
  if (!Array.isArray(item.faqs) || item.faqs.length === 0) {
    throw new Error(`Missing faqs array for "${item.slug}"`);
  }
}

function run() {
  const presetsData = JSON.parse(fs.readFileSync(PRESETS_PATH, 'utf8'));
  const backlogData = JSON.parse(fs.readFileSync(BACKLOG_PATH, 'utf8'));

  if (!Array.isArray(backlogData.queue) || backlogData.queue.length === 0) {
    console.log(JSON.stringify({ published: false, reason: 'Backlog queue is empty', totalLive: presetsData.presets.length }));
    return;
  }

  const existingSlugs = new Set(presetsData.presets.map((p) => p.slug));
  let nextIndex = backlogData.queue.findIndex((item) => !existingSlugs.has(item.slug));

  if (nextIndex === -1) {
    console.log(JSON.stringify({ published: false, reason: 'All queued slugs are already published', totalLive: presetsData.presets.length }));
    return;
  }

  const candidate = backlogData.queue[nextIndex];
  validatePreset(candidate);

  const today = new Date().toISOString().slice(0, 10);
  const entry = {
    ...candidate,
    publishedAt: today
  };

  if (dryRun) {
    console.log(JSON.stringify({
      dryRun: true,
      nextToPublish: entry.slug,
      title: entry.title,
      remainingAfter: backlogData.queue.length - 1,
      totalLiveAfter: presetsData.presets.length + 1
    }, null, 2));
    return;
  }

  backlogData.queue.splice(nextIndex, 1);
  presetsData.presets.push(entry);

  fs.writeFileSync(PRESETS_PATH, JSON.stringify(presetsData, null, 2) + '\n');
  fs.writeFileSync(BACKLOG_PATH, JSON.stringify(backlogData, null, 2) + '\n');

  execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });

  console.log(JSON.stringify({
    published: true,
    slug: entry.slug,
    title: entry.title,
    publishedAt: today,
    remainingInBacklog: backlogData.queue.length,
    totalLiveTools: presetsData.presets.length
  }, null, 2));
}

run();
