import type { ProjectPlanState } from '../types';
import { isSafeHttpUrl } from './storage';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildStandaloneChecklistHtml(plan: ProjectPlanState): string {
  const { capturePage, nurtureSteps } = plan.pipeline;
  const bulletsHtml = capturePage.leadMagnetBullets
    .map(
      (bullet, idx) =>
        `<li><span class="num">${String(idx + 1).padStart(2, '0')}</span><span>${escapeHtml(bullet)}</span></li>`
    )
    .join('\n');

  const stepsHtml = nurtureSteps
    .map(
      (step) => `
      <div class="step-row">
        <div class="step-meta">${escapeHtml(step.dayLabel)} · ${escapeHtml(step.channel.toUpperCase())}</div>
        <div class="step-title">${escapeHtml(step.title)}</div>
        <p>${escapeHtml(step.body).replace(/\n/g, '<br/>')}</p>
      </div>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(capturePage.leadMagnetTitle)}</title>
  <style>
    body { font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111827; background: #f7f8fa; margin: 0; padding: 32px 16px; line-height: 1.6; }
    .sheet { max-width: 760px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e6ec; border-radius: 12px; padding: 40px; }
    h1 { font-size: 28px; line-height: 1.2; margin: 8px 0 12px; letter-spacing: -0.02em; }
    h2 { font-size: 18px; margin: 28px 0 12px; padding-top: 20px; border-top: 1px solid #eceff3; }
    .kicker { font-size: 12px; font-weight: 600; color: #1e3a5f; margin: 0; }
    .lead { color: #4b5563; margin: 0 0 24px; }
    ul { list-style: none; padding: 0; margin: 0; }
    li { display: flex; gap: 12px; padding: 10px 0; border-bottom: 1px solid #f1f3f6; }
    .num { font-family: monospace; color: #1e3a5f; font-weight: 600; min-width: 24px; }
    .step-row { padding: 14px 0; border-bottom: 1px solid #f1f3f6; }
    .step-meta { font-size: 12px; color: #6b7280; margin-bottom: 4px; }
    .step-title { font-weight: 600; margin-bottom: 6px; }
    .step-row p { margin: 0; font-size: 14px; color: #374151; }
    .actions { margin-top: 28px; display: flex; gap: 12px; flex-wrap: wrap; }
    button { background: #1e3a5f; color: #fff; border: 0; padding: 10px 18px; border-radius: 8px; font-size: 14px; font-weight: 500; cursor: pointer; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: 0; padding: 0; } .actions { display: none; } }
  </style>
</head>
<body>
  <article class="sheet">
    <p class="kicker">Apex Funnel · Free Starter Checklist</p>
    <h1>${escapeHtml(capturePage.leadMagnetTitle)}</h1>
    <p class="lead">${escapeHtml(capturePage.subheadline)}</p>
    <h2>Action Checklist</h2>
    <ul>${bulletsHtml}</ul>
    <h2>Day 0–Day 30 Follow-Up Scripts</h2>
    ${stepsHtml}
    <div class="actions">
      <button onclick="window.print()">Print or Save as PDF</button>
    </div>
  </article>
</body>
</html>`;
}

export function buildStandaloneWebsiteHtml(plan: ProjectPlanState, contactEmail = 'amosabitex70@gmail.com'): string {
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
      const externalAttrs = tier.price > 0 && safePaymentUrl ? ' target="_blank" rel="noopener noreferrer"' : '';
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
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&family=Outfit:wght@500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root { --bg: #f7f8fa; --surface: #ffffff; --ink: #111827; --muted: #4b5563; --subtle: #6b7280; --border: #e2e6ec; --accent: #1e3a5f; --accent-hover: #162c47; }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body { margin: 0; font-family: "DM Sans", -apple-system, sans-serif; color: var(--ink); background: var(--bg); line-height: 1.6; }
    h1, h2, h3 { font-family: "Outfit", -apple-system, sans-serif; letter-spacing: -0.02em; margin: 0; color: var(--ink); }
    a { color: inherit; text-decoration: none; }
    .container { max-width: 1120px; margin: 0 auto; padding: 0 24px; }
    header { background: var(--surface); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 20; }
    .nav-bar { display: flex; align-items: center; justify-content: space-between; gap: 32px; height: 64px; }
    .brand { font-family: "Outfit", sans-serif; font-weight: 700; font-size: 18px; white-space: nowrap; }
    nav { display: flex; gap: 24px; font-size: 14px; font-weight: 500; color: var(--muted); }
    nav a:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 4px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; background: var(--accent); color: #fff; padding: 10px 20px; border-radius: 8px; font-size: 14px; font-weight: 500; border: 0; cursor: pointer; white-space: nowrap; transition: background 0.15s ease; }
    .btn:hover { background: var(--accent-hover); }
    .hero { padding: 72px 0 64px; background: var(--surface); border-bottom: 1px solid var(--border); }
    .hero-grid { display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 48px; align-items: center; }
    .kicker { font-size: 13px; color: var(--accent); font-weight: 500; margin-bottom: 16px; }
    h1 { font-size: clamp(2.25rem, 4vw, 3.5rem); line-height: 1.08; margin-bottom: 20px; }
    .hero p { font-size: 16px; color: var(--muted); max-width: 56ch; margin: 0 0 28px; }
    .hero-panel { background: var(--bg); border: 1px solid var(--border); border-radius: 12px; padding: 28px; }
    .hero-panel h3 { font-size: 18px; margin-bottom: 12px; }
    .step-line { padding: 10px 0; border-bottom: 1px solid var(--border); font-size: 14px; color: var(--muted); }
    .step-line:last-child { border-bottom: 0; }
    .mono-num { font-family: "IBM Plex Mono", monospace; color: var(--accent); font-size: 13px; margin-right: 10px; }
    section { padding: 72px 0; }
    .section-head { max-width: 640px; margin-bottom: 36px; }
    .section-head h2 { font-size: 32px; margin-bottom: 10px; }
    .section-head p { color: var(--muted); margin: 0; }
    .bento { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 28px; }
    .span-2 { grid-column: span 2; }
    .card h3 { font-size: 20px; margin: 8px 0; }
    .card p { color: var(--muted); font-size: 15px; margin: 0; }
    .checklist-box { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 36px; }
    .bullet-row { display: flex; align-items: baseline; padding: 14px 0; border-bottom: 1px solid #eef0f4; font-size: 15px; }
    .bullet-row:last-child { border-bottom: 0; }
    .tiers { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    .tier-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 28px; display: flex; flex-direction: column; }
    .tier-audience { font-size: 12px; color: var(--subtle); margin-bottom: 6px; }
    .tier-price { font-family: "IBM Plex Mono", monospace; font-size: 30px; font-weight: 600; margin: 14px 0 8px; }
    .tier-cadence { font-family: "DM Sans", sans-serif; font-size: 13px; font-weight: 400; color: var(--subtle); }
    .tier-desc { font-size: 14px; color: var(--muted); flex: 1; }
    .tier-limit { font-size: 12px; color: var(--subtle); padding-top: 14px; margin-top: 14px; border-top: 1px solid #eef0f4; margin-bottom: 18px; }
    .tier-btn { display: inline-flex; justify-content: center; padding: 10px 16px; border-radius: 8px; background: var(--accent); color: #fff; font-size: 14px; font-weight: 500; }
    .tier-btn:hover { background: var(--accent-hover); }
    .form-wrap { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 36px; max-width: 680px; }
    .field { margin-bottom: 16px; }
    label { display: block; font-size: 13px; font-weight: 500; margin-bottom: 6px; }
    input, textarea { width: 100%; padding: 11px 14px; border: 1px solid #d1d5db; border-radius: 8px; font: inherit; font-size: 15px; }
    input:focus, textarea:focus { outline: 2px solid var(--accent); outline-offset: 1px; border-color: var(--accent); }
    .status { margin-top: 14px; padding: 12px 14px; border-radius: 8px; background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; font-size: 14px; display: none; }
    footer { background: var(--surface); border-top: 1px solid var(--border); padding: 32px 0; font-size: 13px; color: var(--subtle); }
    .foot-row { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    @media (max-width: 860px) {
      nav { display: none; }
      .hero-grid, .bento, .tiers { grid-template-columns: 1fr; }
      .span-2 { grid-column: span 1; }
    }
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
      <a href="#get-started" class="btn">${escapeHtml(capturePage.ctaText || 'Get Free Checklist')}</a>
    </div>
  </header>

  <main id="top">
    <div class="hero">
      <div class="container hero-grid">
        <div>
          <p class="kicker">${escapeHtml(capturePage.eyebrow || 'Apex Funnel · Lead Capture & Automation')}</p>
          <h1>${escapeHtml(capturePage.headline)}</h1>
          <p>${escapeHtml(capturePage.subheadline)}</p>
          <a href="#get-started" class="btn">${escapeHtml(capturePage.ctaText || 'Get Free Checklist')}</a>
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
          <p>Enter your name and email or WhatsApp number to send your request straight to Rogers.</p>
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
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container foot-row">
      <span>Apex Funnel · Rogers</span>
      <span>Contact: ${escapeHtml(safeContactEmail)}</span>
    </div>
  </footer>

  <script>
    document.getElementById('lead-form').addEventListener('submit', function(e) {
      e.preventDefault();
      var name = document.getElementById('name').value.trim();
      var contact = document.getElementById('contact').value.trim();
      var goal = document.getElementById('goal').value.trim();
      if (!name || !contact) return;
      var subject = encodeURIComponent('Apex Funnel Checklist Request — ' + name);
      var body = encodeURIComponent('Name: ' + name + '\\nContact: ' + contact + (goal ? '\\nGoal: ' + goal : ''));
      var status = document.getElementById('form-status');
      status.style.display = 'block';
      status.innerHTML = 'Thanks, ' + name.replace(/</g, '&lt;') + '. Click to send via email: <a style="text-decoration:underline;font-weight:600;" href="mailto:${escapeHtml(safeContactEmail)}?subject=' + subject + '&body=' + body + '">Email ${escapeHtml(safeContactEmail)}</a>';
    });
  </script>
</body>
</html>`;
}

export function triggerFileDownload(filename: string, content: string, mimeType = 'text/html;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
