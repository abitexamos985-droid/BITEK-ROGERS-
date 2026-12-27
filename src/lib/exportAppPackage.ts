import JSZip from 'jszip';
import type { ProjectPlanState } from '../types';
import { isSafeHttpUrl } from './storage';
import { buildStandaloneChecklistHtml } from './exportWebsite';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildStandaloneAppManifest(): string {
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
        {
          src: './icons/pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: './icons/pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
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

function buildStandaloneServiceWorker(): string {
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

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
`;
}

function buildStandaloneAppHtml(plan: ProjectPlanState, contactEmail: string): string {
  const { capturePage } = plan.pipeline;
  const tiers = plan.monetization.tiers;
  const safePaymentUrl = isSafeHttpUrl(capturePage.paymentLinkUrl)
    ? capturePage.paymentLinkUrl.trim()
    : '';
  const safeContactEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)
    ? contactEmail
    : 'amosabitex70@gmail.com';

  const bulletsHtml = capturePage.leadMagnetBullets
    .map(
      (b, i) => `
        <div class="bullet-row">
          <span class="mono-num">${String(i + 1).padStart(2, '0')}</span>
          <span>${escapeHtml(b)}</span>
        </div>`
    )
    .join('\n');

  const tiersHtml = tiers
    .map((tier) => {
      const priceText = tier.price === 0 ? 'Free' : `$${tier.price}`;
      const href = tier.price > 0 && safePaymentUrl ? safePaymentUrl : '#get-started';
      const externalAttrs =
        tier.price > 0 && safePaymentUrl ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `
        <div class="tier-card">
          <div class="tier-audience">${escapeHtml(tier.audience)}</div>
          <h3>${escapeHtml(tier.name)}</h3>
          <div class="tier-price">${escapeHtml(priceText)} <span class="tier-cadence">${escapeHtml(tier.price === 0 ? '' : tier.cadence)}</span></div>
          <p class="tier-desc">${escapeHtml(tier.description)}</p>
          <div class="tier-limit">${escapeHtml(tier.limitNote)}</div>
          <a class="tier-btn" href="${escapeHtml(href)}"${externalAttrs}>${tier.price === 0 ? 'Get Free Checklist' : 'Select Plan'}</a>
        </div>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Apex Funnel — Lead Capture &amp; Automated Workflows</title>
  <meta name="description" content="${escapeHtml(capturePage.subheadline)}" />
  <meta name="theme-color" content="#1E3A5F" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="Apex Funnel" />
  <link rel="manifest" href="./manifest.webmanifest" />
  <link rel="icon" type="image/svg+xml" href="./icons/icon.svg" />
  <link rel="apple-touch-icon" href="./icons/apple-touch-icon.png" />
  <style>
    :root { --bg: #f7f8fa; --surface: #ffffff; --ink: #111827; --muted: #4b5563; --subtle: #6b7280; --border: #e2e6ec; --accent: #1e3a5f; --accent-hover: #162c47; }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "DM Sans", sans-serif; color: var(--ink); background: var(--bg); line-height: 1.6; }
    h1, h2, h3 { letter-spacing: -0.02em; margin: 0; color: var(--ink); }
    a { color: inherit; text-decoration: none; }
    .container { max-width: 1120px; margin: 0 auto; padding: 0 20px; }
    header { background: var(--surface); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 20; }
    .nav-bar { display: flex; align-items: center; justify-content: space-between; gap: 24px; height: 64px; }
    .brand { font-weight: 700; font-size: 18px; white-space: nowrap; }
    nav { display: flex; gap: 24px; font-size: 14px; font-weight: 500; color: var(--muted); }
    nav a:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 4px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; background: var(--accent); color: #fff; padding: 10px 18px; border-radius: 8px; font-size: 14px; font-weight: 500; border: 0; cursor: pointer; white-space: nowrap; }
    .btn:hover { background: var(--accent-hover); }
    .btn-outline { display: inline-flex; align-items: center; justify-content: center; background: #fff; color: var(--ink); border: 1px solid #d1d5db; padding: 10px 16px; border-radius: 8px; font-size: 14px; font-weight: 500; cursor: pointer; white-space: nowrap; }
    .btn-outline:hover { background: var(--bg); }
    .hero { padding: 64px 0 56px; background: var(--surface); border-bottom: 1px solid var(--border); }
    .hero-grid { display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 40px; align-items: center; }
    .kicker { font-size: 13px; color: var(--accent); font-weight: 600; margin-bottom: 14px; }
    h1 { font-size: clamp(2rem, 4vw, 3.25rem); line-height: 1.08; margin-bottom: 18px; }
    .hero p { font-size: 16px; color: var(--muted); max-width: 56ch; margin: 0 0 24px; }
    .hero-actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
    .hero-panel { background: var(--bg); border: 1px solid var(--border); border-radius: 12px; padding: 26px; }
    .hero-panel h3 { font-size: 17px; margin-bottom: 10px; }
    .step-line { padding: 10px 0; border-bottom: 1px solid var(--border); font-size: 14px; color: var(--muted); }
    .step-line:last-child { border-bottom: 0; }
    .mono-num { font-family: ui-monospace, SFMono-Regular, monospace; color: var(--accent); font-size: 13px; margin-right: 10px; }
    section { padding: 60px 0; }
    .section-head { max-width: 640px; margin-bottom: 32px; }
    .section-head h2 { font-size: 28px; margin-bottom: 8px; }
    .section-head p { color: var(--muted); margin: 0; }
    .bento { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 24px; }
    .span-2 { grid-column: span 2; }
    .card h3 { font-size: 18px; margin: 8px 0; }
    .card p { color: var(--muted); font-size: 14px; margin: 0; }
    .checklist-box { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 28px; }
    .bullet-row { display: flex; align-items: baseline; padding: 12px 0; border-bottom: 1px solid #eef0f4; font-size: 15px; }
    .bullet-row:last-child { border-bottom: 0; }
    .tiers { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    .tier-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 24px; display: flex; flex-direction: column; }
    .tier-audience { font-size: 12px; color: var(--subtle); margin-bottom: 6px; }
    .tier-price { font-family: ui-monospace, monospace; font-size: 28px; font-weight: 600; margin: 12px 0 6px; }
    .tier-cadence { font-family: inherit; font-size: 13px; font-weight: 400; color: var(--subtle); }
    .tier-desc { font-size: 14px; color: var(--muted); flex: 1; }
    .tier-limit { font-size: 12px; color: var(--subtle); padding-top: 12px; margin-top: 12px; border-top: 1px solid #eef0f4; margin-bottom: 16px; }
    .tier-btn { display: inline-flex; justify-content: center; padding: 10px 16px; border-radius: 8px; background: var(--accent); color: #fff; font-size: 14px; font-weight: 500; }
    .form-wrap { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 28px; max-width: 680px; }
    .field { margin-bottom: 14px; }
    label { display: block; font-size: 13px; font-weight: 500; margin-bottom: 6px; }
    input, textarea { width: 100%; padding: 11px 14px; border: 1px solid #d1d5db; border-radius: 8px; font: inherit; font-size: 15px; }
    .status { margin-top: 14px; padding: 12px 14px; border-radius: 8px; background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; font-size: 14px; display: none; }
    .saved-list { margin-top: 24px; border-top: 1px solid var(--border); padding-top: 16px; display: none; }
    .saved-item { padding: 8px 0; border-bottom: 1px solid #f1f3f6; font-size: 13px; color: var(--muted); }
    .offline-bar { position: fixed; bottom: 16px; left: 16px; background: var(--accent); color: #fff; padding: 8px 14px; border-radius: 8px; font-size: 12px; font-weight: 500; display: none; z-index: 40; }
    footer { background: var(--surface); border-top: 1px solid var(--border); padding: 28px 0; font-size: 13px; color: var(--subtle); }
    .foot-row { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    @media (max-width: 860px) { nav { display: none; } .hero-grid, .bento, .tiers { grid-template-columns: 1fr; } .span-2 { grid-column: span 1; } }
  </style>
</head>
<body>
  <header>
    <div class="container nav-bar">
      <a href="#top" class="brand">Apex Funnel</a>
      <nav>
        <a href="#how-it-works">How It Works</a>
        <a href="#included">Included</a>
        <a href="#plans">Plans</a>
        <a href="#get-started">Get Started</a>
      </nav>
      <div style="display:flex;gap:8px;align-items:center;">
        <button id="install-btn" class="btn-outline" style="display:none;" type="button">Install App</button>
        <a href="#get-started" class="btn">${escapeHtml(capturePage.ctaText || 'Get Free Checklist')}</a>
      </div>
    </div>
  </header>

  <main id="top">
    <div class="hero">
      <div class="container hero-grid">
        <div>
          <p class="kicker">${escapeHtml(capturePage.eyebrow || 'Apex Funnel · Lead Capture & Automation')}</p>
          <h1>${escapeHtml(capturePage.headline)}</h1>
          <p>${escapeHtml(capturePage.subheadline)}</p>
          <div class="hero-actions">
            <a href="#get-started" class="btn">${escapeHtml(capturePage.ctaText || 'Get Free Checklist')}</a>
            <a href="./checklist.html" class="btn-outline">Open Printable Guide</a>
          </div>
        </div>
        <div class="hero-panel">
          <h3>Four-step revenue loop</h3>
          <div class="step-line"><span class="mono-num">01</span>Capture leads with a focused free checklist</div>
          <div class="step-line"><span class="mono-num">02</span>Qualify interest before booking calls</div>
          <div class="step-line"><span class="mono-num">03</span>Send Day 0–Day 30 follow-up messages</div>
          <div class="step-line"><span class="mono-num">04</span>Unlock access automatically on verified payment</div>
        </div>
      </div>
    </div>

    <section id="how-it-works">
      <div class="container">
        <div class="section-head">
          <h2>How Apex Funnel runs without manual chasing</h2>
          <p>Replace scattered spreadsheets and missed replies with one clear workflow built for steady lead capture and delivery.</p>
        </div>
        <div class="bento">
          <div class="card span-2">
            <span class="mono-num">01</span>
            <h3>Lead Capture &amp; Free Guide</h3>
            <p>Give visitors one useful resource right away so qualified prospects share their email or WhatsApp contact willingly.</p>
          </div>
          <div class="card">
            <span class="mono-num">02</span>
            <h3>Qualification Flow</h3>
            <p>Filter serious buyers using a short multi-step survey and direct call booking.</p>
          </div>
          <div class="card">
            <span class="mono-num">03</span>
            <h3>Day 0–Day 30 Follow-Up</h3>
            <p>Deliver timely emails and reminders automatically—and pause sales messages once someone buys.</p>
          </div>
          <div class="card span-2">
            <span class="mono-num">04</span>
            <h3>Instant Payment-to-Access Delivery</h3>
            <p>Verify Stripe, PayPal, or Lemon Squeezy events, issue a private access link, and send onboarding details right away.</p>
          </div>
        </div>
      </div>
    </section>

    <section id="included" style="background:#fff;border-top:1px solid var(--border);border-bottom:1px solid var(--border);">
      <div class="container">
        <div class="section-head">
          <h2>${escapeHtml(capturePage.leadMagnetTitle)}</h2>
          <p>Every item below is included inside the free printable checklist.</p>
        </div>
        <div class="checklist-box">${bulletsHtml}</div>
      </div>
    </section>

    <section id="plans">
      <div class="container">
        <div class="section-head">
          <h2>Simple plans</h2>
          <p>Start with the free checklist and upgrade only when your funnel is ready to scale.</p>
        </div>
        <div class="tiers">${tiersHtml}</div>
      </div>
    </section>

    <section id="get-started" style="background:#fff;border-top:1px solid var(--border);">
      <div class="container">
        <div class="section-head">
          <h2>Request the free checklist</h2>
          <p>Requests are saved on this device and ready to email directly to ${escapeHtml(safeContactEmail)}.</p>
        </div>
        <div class="form-wrap">
          <form id="lead-form">
            <div class="field">
              <label for="name">Your name</label>
              <input id="name" name="name" type="text" required placeholder="Full name" />
            </div>
            <div class="field">
              <label for="contact">Email or WhatsApp number</label>
              <input id="contact" name="contact" type="text" required placeholder="you@company.com or +256..." />
            </div>
            <div class="field">
              <label for="goal">What are you working on? (optional)</label>
              <textarea id="goal" name="goal" rows="3" placeholder="Tell us about your offer or funnel goal"></textarea>
            </div>
            <button type="submit" class="btn">${escapeHtml(capturePage.ctaText || 'Get Free Checklist')}</button>
            <div id="form-status" class="status"></div>
          </form>
          <div id="saved-leads" class="saved-list"></div>
        </div>
      </div>
    </section>
  </main>

  <div id="offline-bar" class="offline-bar">Offline mode — showing saved app</div>

  <footer>
    <div class="container foot-row">
      <span>Apex Funnel · Rogers</span>
      <span>Contact: ${escapeHtml(safeContactEmail)}</span>
    </div>
  </footer>

  <script>
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(function() {});
    }

    var deferredPrompt = null;
    var installBtn = document.getElementById('install-btn');
    window.addEventListener('beforeinstallprompt', function(e) {
      e.preventDefault();
      deferredPrompt = e;
      if (installBtn) installBtn.style.display = 'inline-flex';
    });
    if (installBtn) {
      installBtn.addEventListener('click', function() {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        deferredPrompt.userChoice.finally(function() {
          deferredPrompt = null;
          installBtn.style.display = 'none';
        });
      });
    }

    var offlineBar = document.getElementById('offline-bar');
    function updateOnline() {
      if (offlineBar) offlineBar.style.display = navigator.onLine ? 'none' : 'block';
    }
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    updateOnline();

    var STORAGE_KEY = 'apex_funnel_standalone_leads';
    function loadLeads() {
      try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch (e) { return []; }
    }
    function renderLeads() {
      var list = loadLeads();
      var box = document.getElementById('saved-leads');
      if (!box || list.length === 0) return;
      box.style.display = 'block';
      box.innerHTML = '<strong style="font-size:13px;">Saved on this device (' + list.length + ')</strong>' +
        list.slice(0, 10).map(function(item) {
          var n = String(item.name || '').replace(/</g, '&lt;');
          var c = String(item.contact || '').replace(/</g, '&lt;');
          var d = String(item.date || '').replace(/</g, '&lt;');
          return '<div class="saved-item">' + n + ' · ' + c + ' · ' + d + '</div>';
        }).join('');
    }
    renderLeads();

    document.getElementById('lead-form').addEventListener('submit', function(e) {
      e.preventDefault();
      var name = document.getElementById('name').value.trim();
      var contact = document.getElementById('contact').value.trim();
      var goal = document.getElementById('goal').value.trim();
      if (!name || !contact) return;

      var leads = loadLeads();
      leads.unshift({ name: name, contact: contact, goal: goal, date: new Date().toISOString().slice(0, 10) });
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(leads.slice(0, 100))); } catch (err) {}
      renderLeads();

      var subject = encodeURIComponent('Apex Funnel Checklist Request — ' + name);
      var body = encodeURIComponent('Name: ' + name + '\\nContact: ' + contact + (goal ? '\\nGoal: ' + goal : ''));
      var safeName = name.replace(/</g, '&lt;');
      var status = document.getElementById('form-status');
      status.style.display = 'block';
      status.innerHTML = 'Saved, ' + safeName + '. <a style="text-decoration:underline;font-weight:600;" href="./checklist.html">Open printable checklist</a> or <a style="text-decoration:underline;font-weight:600;" href="mailto:${escapeHtml(safeContactEmail)}?subject=' + subject + '&body=' + body + '">email ${escapeHtml(safeContactEmail)}</a>.';
      document.getElementById('lead-form').reset();
    });
  </script>
</body>
</html>`;
}

function buildReadmeTxt(contactEmail: string): string {
  return `APEX FUNNEL — STANDALONE APP PACKAGE
=====================================

What is inside this folder:
- index.html             Main Apex Funnel website & installable app
- checklist.html         Printable Free Starter Checklist
- manifest.webmanifest   App name, colors & home-screen icon config
- sw.js                  Offline service worker (works offline once hosted)
- icons/                 Home-screen icons (SVG, PNG 192, 512, maskable, iPhone)

How to publish FREE with NO credit card:
1. Unzip this folder on your phone or computer.
2. Go to https://app.netlify.com/drop (free account, no card required)
   and drag the entire unzipped folder into the upload box.
3. You immediately receive your own permanent https:// link!
   Open that link in Chrome (Android/Desktop) or Safari (iPhone):
   - Android / Desktop: tap "Install App" (or browser menu -> Install App).
   - iPhone Safari: tap Share -> Add to Home Screen.

To open offline directly on your device:
- Open index.html or checklist.html in your browser anytime.

Support / Direct Contact: ${contactEmail}
`;
}

export async function downloadApexFunnelAppZip(
  plan: ProjectPlanState,
  contactEmail = 'amosabitex70@gmail.com'
): Promise<void> {
  const zip = new JSZip();

  zip.file('index.html', buildStandaloneAppHtml(plan, contactEmail));
  zip.file('checklist.html', buildStandaloneChecklistHtml(plan));
  zip.file('manifest.webmanifest', buildStandaloneAppManifest());
  zip.file('sw.js', buildStandaloneServiceWorker());
  zip.file('README.txt', buildReadmeTxt(contactEmail));

  const iconFiles = [
    { path: '/icon.svg', zipPath: 'icons/icon.svg' },
    { path: '/pwa-192x192.png', zipPath: 'icons/pwa-192x192.png' },
    { path: '/pwa-512x512.png', zipPath: 'icons/pwa-512x512.png' },
    { path: '/pwa-maskable-512x512.png', zipPath: 'icons/pwa-maskable-512x512.png' },
    { path: '/apple-touch-icon.png', zipPath: 'icons/apple-touch-icon.png' },
  ];

  await Promise.all(
    iconFiles.map(async (item) => {
      try {
        const res = await fetch(item.path);
        if (!res.ok) return;
        const blob = await res.blob();
        zip.file(item.zipPath, blob);
      } catch {
        // Skip icon if unavailable offline
      }
    })
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'apex-funnel-app.zip';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
