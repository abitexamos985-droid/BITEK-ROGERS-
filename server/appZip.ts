import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

function buildManifestJson(): string {
  return JSON.stringify(
    {
      id: './',
      name: 'Apex Funnel',
      short_name: 'Apex Funnel',
      description:
        'Standalone lead capture, automated follow-up workflows, and printable starter checklist app.',
      start_url: './',
      scope: './',
      display: 'standalone',
      theme_color: '#1E3A5F',
      background_color: '#F7F8FA',
      icons: [
        { src: './icons/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: './icons/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        {
          src: './icons/pwa-maskable-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    null,
    2
  );
}

function buildSwJs(): string {
  return `const CACHE_NAME = 'apex-funnel-app-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './checklist.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/pwa-192x192.png',
  './icons/pwa-512x512.png',
  './icons/pwa-maskable-512x512.png',
  './icons/apple-touch-icon.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(CORE_ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).catch(() => caches.match('./index.html'))));
});
`;
}

function buildChecklistHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Apex Funnel Starter Checklist</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111827; background: #f7f8fa; margin: 0; padding: 32px 16px; line-height: 1.6; }
    .sheet { max-width: 740px; margin: 0 auto; background: #fff; border: 1px solid #e2e6ec; border-radius: 12px; padding: 36px; }
    h1 { font-size: 26px; margin: 6px 0 10px; letter-spacing: -0.02em; }
    .kicker { font-size: 12px; font-weight: 600; color: #1e3a5f; margin: 0; }
    ul { list-style: none; padding: 0; margin: 20px 0 0; }
    li { display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px solid #eef0f4; }
    .num { font-family: monospace; color: #1e3a5f; font-weight: 600; min-width: 24px; }
    button { margin-top: 24px; background: #1e3a5f; color: #fff; border: 0; padding: 10px 18px; border-radius: 8px; font-size: 14px; cursor: pointer; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: 0; padding: 0; } button { display: none; } }
  </style>
</head>
<body>
  <article class="sheet">
    <p class="kicker">Apex Funnel · Free Starter Checklist</p>
    <h1>Lead Capture &amp; Automated Workflow Checklist</h1>
    <p>Follow these four steps to capture leads, follow up automatically, and receive payments cleanly.</p>
    <ul>
      <li><span class="num">01</span><span>One-page core offer &amp; lead magnet positioning sheet</span></li>
      <li><span class="num">02</span><span>Automated lead capture form, qualifying survey, and booking flow</span></li>
      <li><span class="num">03</span><span>Day 0–Day 30 Email, SMS &amp; WhatsApp follow-up scripts</span></li>
      <li><span class="num">04</span><span>Verified webhook fulfillment &amp; Mobile Money / gateway payout check</span></li>
    </ul>
    <button onclick="window.print()">Print or Save as PDF</button>
  </article>
</body>
</html>`;
}

function buildIndexHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Apex Funnel — Lead Capture &amp; Automated Workflows</title>
  <meta name="theme-color" content="#1E3A5F" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-title" content="Apex Funnel" />
  <link rel="manifest" href="./manifest.webmanifest" />
  <link rel="icon" type="image/svg+xml" href="./icons/icon.svg" />
  <link rel="apple-touch-icon" href="./icons/apple-touch-icon.png" />
  <style>
    :root { --bg: #f7f8fa; --surface: #fff; --ink: #111827; --muted: #4b5563; --border: #e2e6ec; --accent: #1e3a5f; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: var(--ink); background: var(--bg); line-height: 1.6; }
    .container { max-width: 1060px; margin: 0 auto; padding: 0 20px; }
    header { background: var(--surface); border-bottom: 1px solid var(--border); position: sticky; top: 0; }
    .nav { display: flex; justify-content: space-between; align-items: center; height: 64px; gap: 16px; }
    .brand { font-weight: 700; font-size: 18px; color: var(--ink); text-decoration: none; }
    .btn { display: inline-flex; align-items: center; justify-content: center; background: var(--accent); color: #fff; border: 0; padding: 10px 18px; border-radius: 8px; font-size: 14px; font-weight: 500; text-decoration: none; cursor: pointer; }
    .btn-outline { background: #fff; color: var(--ink); border: 1px solid #d1d5db; }
    .hero { background: var(--surface); border-bottom: 1px solid var(--border); padding: 64px 0; }
    h1 { font-size: clamp(2rem, 4vw, 3.2rem); line-height: 1.1; margin: 12px 0 18px; letter-spacing: -0.02em; }
    .kicker { font-size: 13px; color: var(--accent); font-weight: 600; margin: 0; }
    .sub { max-width: 58ch; color: var(--muted); margin: 0 0 24px; }
    .actions { display: flex; gap: 12px; flex-wrap: wrap; }
    section { padding: 56px 0; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 24px; }
    .num { font-family: monospace; color: var(--accent); font-size: 13px; }
    .card h3 { margin: 8px 0; font-size: 18px; }
    .card p { margin: 0; font-size: 14px; color: var(--muted); }
    form { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 28px; max-width: 560px; }
    label { display: block; font-size: 13px; font-weight: 500; margin: 12px 0 6px; }
    input, textarea { width: 100%; padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 8px; font: inherit; }
    #status { margin-top: 14px; font-size: 14px; color: #065f46; display: none; }
    footer { border-top: 1px solid var(--border); background: var(--surface); padding: 24px 0; font-size: 13px; color: var(--muted); }
  </style>
</head>
<body>
  <header>
    <div class="container nav">
      <a class="brand" href="#top">Apex Funnel</a>
      <div class="actions">
        <button id="install-btn" class="btn btn-outline" style="display:none;" type="button">Install App</button>
        <a class="btn" href="#start">Get Free Checklist</a>
      </div>
    </div>
  </header>
  <main id="top">
    <div class="hero">
      <div class="container">
        <p class="kicker">Apex Funnel · Lead Capture &amp; Automation</p>
        <h1>Build automated lead capture workflows for steady income</h1>
        <p class="sub">Get the step-by-step blueprint covering high-converting lead capture, Day 0–Day 30 automated follow-up, and instant payment-to-access fulfillment.</p>
        <div class="actions">
          <a class="btn" href="#start">Get Free Checklist</a>
          <a class="btn btn-outline" href="./checklist.html">Open Printable Guide</a>
        </div>
      </div>
    </div>
    <section>
      <div class="container grid">
        <div class="card"><span class="num">01</span><h3>Capture Leads</h3><p>Offer a focused starter guide so interested prospects share email or WhatsApp contact.</p></div>
        <div class="card"><span class="num">02</span><h3>Qualify Interest</h3><p>Use a quick survey and booking step before spending time on calls.</p></div>
        <div class="card"><span class="num">03</span><h3>Follow Up Automatically</h3><p>Run Day 0–Day 30 check-ins and stop sales reminders once someone pays.</p></div>
        <div class="card"><span class="num">04</span><h3>Instant Access Delivery</h3><p>Confirm payments through your gateway webhook and unlock onboarding right away.</p></div>
      </div>
    </section>
    <section id="start" style="background:#fff;border-top:1px solid var(--border);">
      <div class="container">
        <h2>Request the free checklist</h2>
        <form id="lead-form">
          <label for="n">Your name</label><input id="n" required placeholder="Full name" />
          <label for="c">Email or WhatsApp</label><input id="c" required placeholder="you@company.com or +256..." />
          <label for="g">Goal (optional)</label><textarea id="g" rows="3" placeholder="What are you building?"></textarea>
          <div style="margin-top:16px;"><button class="btn" type="submit">Get Free Checklist</button></div>
          <div id="status"></div>
        </form>
      </div>
    </section>
  </main>
  <footer><div class="container">Apex Funnel · Rogers · amosabitex70@gmail.com</div></footer>
  <script>
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(function() {});
    }
    var dp = null, ib = document.getElementById('install-btn');
    window.addEventListener('beforeinstallprompt', function(e) { e.preventDefault(); dp = e; ib.style.display = 'inline-flex'; });
    ib.addEventListener('click', function() { if (!dp) return; dp.prompt(); dp.userChoice.finally(function() { dp = null; ib.style.display = 'none'; }); });
    document.getElementById('lead-form').addEventListener('submit', function(e) {
      e.preventDefault();
      var n = document.getElementById('n').value.trim(), c = document.getElementById('c').value.trim(), g = document.getElementById('g').value.trim();
      var s = document.getElementById('status');
      s.style.display = 'block';
      s.innerHTML = 'Saved! <a href="./checklist.html" style="text-decoration:underline;font-weight:600;">Open checklist</a> or <a href="mailto:amosabitex70@gmail.com?subject=' + encodeURIComponent('Apex Funnel Request - ' + n) + '&body=' + encodeURIComponent('Name: ' + n + '\\nContact: ' + c + (g ? '\\nGoal: ' + g : '')) + '" style="text-decoration:underline;font-weight:600;">email Rogers</a>.';
      this.reset();
    });
  </script>
</body>
</html>`;
}

function buildReadmeTxt(): string {
  return `APEX FUNNEL — STANDALONE APP PACKAGE
=====================================
1. Unzip this folder.
2. Upload the folder to Netlify Drop (https://app.netlify.com/drop) or GitHub Pages
   for a free permanent https:// link (no credit card required).
3. Open your live link in Chrome or Safari and tap "Install App" / "Add to Home Screen".
4. To connect a custom domain like apexfunnel.com later, register the domain at a
   registrar (Namecheap, Cloudflare, Google Domains/Squarespace) and point its DNS
   records to your Netlify or GitHub Pages site.

Direct contact: amosabitex70@gmail.com
`;
}

export async function buildApexFunnelAppZipBuffer(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file('index.html', buildIndexHtml());
  zip.file('checklist.html', buildChecklistHtml());
  zip.file('manifest.webmanifest', buildManifestJson());
  zip.file('sw.js', buildSwJs());
  zip.file('README.txt', buildReadmeTxt());

  const icons = [
    'icon.svg',
    'pwa-192x192.png',
    'pwa-512x512.png',
    'pwa-maskable-512x512.png',
    'apple-touch-icon.png',
  ];

  for (const filename of icons) {
    const filePath = path.resolve(PUBLIC_DIR, filename);
    if (filePath.startsWith(PUBLIC_DIR + path.sep) && fs.existsSync(filePath)) {
      zip.file(`icons/${filename}`, fs.readFileSync(filePath));
    }
  }

  return zip.generateAsync({ type: 'nodebuffer' });
}
