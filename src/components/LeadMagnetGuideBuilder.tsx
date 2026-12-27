import { useState } from 'react';
import { Check, Copy, Download, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { CapturePageConfig } from '../types';
import { isSafeHttpUrl } from '../lib/storage';

interface GuideChapter {
  id: string;
  title: string;
  summary: string;
  checklist: string[];
  actionPrompt: string;
}

interface GuideDraft {
  eyebrow: string;
  title: string;
  subtitle: string;
  authorLabel: string;
  readTime: string;
  ctaHeading: string;
  ctaBody: string;
  ctaLabel: string;
  ctaUrl: string;
  chapters: GuideChapter[];
}

interface LeadMagnetGuideBuilderProps {
  capturePage: CapturePageConfig;
  defaultCtaUrl: string;
  onSyncToCapturePage: (title: string, bullets: string[]) => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '#';
  return isSafeHttpUrl(trimmed) ? trimmed : '#';
}

function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 6)}`;
  }
  return `${prefix}-${Date.now().toString(36)}`;
}

function buildInitialGuide(capturePage: CapturePageConfig, defaultCtaUrl: string): GuideDraft {
  return {
    eyebrow: 'Free Practical Guide · Apex Funnel',
    title: 'The Steady Income Funnel Guide',
    subtitle:
      'A step-by-step blueprint for capturing qualified leads, automating follow-up workflows, and delivering instant value after every verified payment.',
    authorLabel: 'Apex Funnel · Rogers & Team',
    readTime: '8 min read · Printable workbook',
    ctaHeading: 'Ready to launch your own automated funnel?',
    ctaBody:
      'Put this checklist into motion with templates, follow-up scripts, and instant payment-to-access fulfillment ready inside Apex Funnel.',
    ctaLabel: 'Open Apex Funnel Workspace',
    ctaUrl: capturePage.paymentLinkUrl || capturePage.bookingLinkUrl || defaultCtaUrl,
    chapters: [
      {
        id: 'ch-1',
        title: 'Define One Clear, Repeatable Offer',
        summary:
          'Visitors convert when they instantly understand who the offer is for, the problem it solves, and the next concrete step.',
        checklist: [
          'Write your target audience in one specific sentence.',
          'State the single measurable outcome your offer helps them reach.',
          'Pick one clear starter price before adding extra tiers.',
        ],
        actionPrompt: 'Who is your ideal buyer, and what problem do they want solved this week?',
      },
      {
        id: 'ch-2',
        title: 'Build a Friction-Free Lead Capture Page',
        summary:
          'Remove distractions on your first page. Lead with a concrete promise, share 3–4 quick benefits, and ask only for a name and best contact.',
        checklist: [
          'Use a clear headline focused on the outcome—not jargon.',
          'Offer a useful free resource (this guide, a checklist, or a short audit).',
          'Test the form on both desktop and mobile screens.',
        ],
        actionPrompt: 'What headline explains the exact benefit of your free resource in under 10 words?',
      },
      {
        id: 'ch-3',
        title: 'Automate Your First 5 Days of Follow-Up',
        summary:
          'Most leads are not ready to buy on day one. A calm, helpful sequence builds trust automatically without chasing prospects manually.',
        checklist: [
          'Day 0: Deliver the free resource immediately with a warm welcome note.',
          'Day 1–3: Share one practical tip and answer the most common hesitation.',
          'Day 5: Invite interested leads to your core offer or a quick discovery call.',
        ],
        actionPrompt: 'Which question do prospects ask most often right before deciding to buy?',
      },
      {
        id: 'ch-4',
        title: 'Connect Verified Payments & Instant Fulfillment',
        summary:
          'Once someone pays through Stripe, PayPal, or Lemon Squeezy, automate their receipt email and unlock their access link immediately.',
        checklist: [
          'Verify payment webhook events before granting digital access.',
          'Send a clean receipt confirmation email with a direct access link.',
          'Run one sandbox test transaction before sharing your checkout publicly.',
        ],
        actionPrompt: 'What is the very first thing a paying customer should unlock in 60 seconds?',
      },
      {
        id: 'ch-5',
        title: 'Measure Weekly & Compound Steady Income',
        summary:
          'Focus on one consistent traffic channel first. Review signups, replies, and sales weekly—then improve the single weakest step.',
        checklist: [
          'Publish 3 helpful posts or 5 thoughtful community replies each week.',
          'Track how many leads move from New → Qualified → Customer.',
          'Check in at Day 30 to gather feedback, referrals, and repeat upgrades.',
        ],
        actionPrompt: 'Which single organic channel can you commit to consistently for the next 30 days?',
      },
    ],
  };
}

function downloadGuideHtml(guide: GuideDraft): void {
  const chaptersHtml = guide.chapters
    .map(
      (ch, idx) => `
      <section class="chapter">
        <p class="chapter-num">Step ${String(idx + 1).padStart(2, '0')}</p>
        <h2>${escapeHtml(ch.title)}</h2>
        <p class="summary">${escapeHtml(ch.summary)}</p>
        <ul class="checklist">
          ${ch.checklist
            .filter((item) => item.trim())
            .map((item) => `<li><span class="box" aria-hidden="true"></span><span>${escapeHtml(item)}</span></li>`)
            .join('')}
        </ul>
        ${
          ch.actionPrompt.trim()
            ? `<div class="worksheet"><strong>Action Prompt:</strong> ${escapeHtml(ch.actionPrompt)}<div class="lines"></div></div>`
            : ''
        }
      </section>`
    )
    .join('\n');

  const safeUrl = safeHref(guide.ctaUrl);
  const ctaBtn =
    safeUrl !== '#'
      ? `<a class="btn" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(guide.ctaLabel || 'Get Started')}</a>`
      : '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(guide.title)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; background: #f7f8fa; color: #111827; line-height: 1.65; }
    main { max-width: 780px; margin: 0 auto; padding: 48px 24px; display: flex; flex-direction: column; gap: 28px; }
    .cover { background: #1e3a5f; color: #ffffff; border-radius: 16px; padding: 48px 40px; }
    .eyebrow { font-size: 12px; font-weight: 600; opacity: 0.85; margin: 0 0 12px; letter-spacing: 0.02em; }
    h1 { font-size: clamp(28px, 4vw, 40px); line-height: 1.15; margin: 0 0 14px; }
    .subtitle { font-size: 16px; opacity: 0.92; margin: 0 0 24px; max-width: 58ch; }
    .meta { font-size: 12px; opacity: 0.82; border-top: 1px solid rgba(255,255,255,0.22); padding-top: 16px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
    .chapter { background: #ffffff; border: 1px solid #e2e6ec; border-radius: 14px; padding: 32px; page-break-inside: avoid; }
    .chapter-num { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 12px; color: #1e3a5f; font-weight: 600; margin: 0 0 6px; }
    h2 { font-size: 22px; line-height: 1.25; margin: 0 0 10px; }
    .summary { color: #4b5563; margin: 0 0 18px; }
    .checklist { list-style: none; padding: 0; margin: 0 0 18px; display: grid; gap: 10px; }
    .checklist li { display: flex; align-items: flex-start; gap: 10px; font-size: 14px; color: #1f2937; }
    .box { width: 15px; height: 15px; border: 1.5px solid #9ca3af; border-radius: 4px; flex-shrink: 0; margin-top: 4px; }
    .worksheet { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 10px; padding: 14px 16px; font-size: 13px; color: #374151; }
    .lines { height: 34px; border-bottom: 1px dashed #cbd5e1; margin-top: 8px; }
    .cta { background: #eef2f6; border: 1px solid #d8dde6; border-radius: 14px; padding: 32px; text-align: center; page-break-inside: avoid; }
    .cta h2 { margin-bottom: 8px; }
    .cta p { color: #4b5563; max-width: 52ch; margin: 0 auto 20px; font-size: 14px; }
    .btn { display: inline-block; background: #1e3a5f; color: #ffffff; text-decoration: none; border-radius: 8px; padding: 12px 22px; font-weight: 600; font-size: 14px; }
    @media print {
      body { background: #ffffff; }
      main { padding: 0; max-width: 100%; gap: 18px; }
      .cover, .chapter, .cta { border-radius: 8px; }
      .cover { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <main>
    <header class="cover">
      <p class="eyebrow">${escapeHtml(guide.eyebrow)}</p>
      <h1>${escapeHtml(guide.title)}</h1>
      <p class="subtitle">${escapeHtml(guide.subtitle)}</p>
      <div class="meta">
        <span>${escapeHtml(guide.authorLabel)}</span>
        <span>${escapeHtml(guide.readTime)}</span>
      </div>
    </header>
    ${chaptersHtml}
    <footer class="cta">
      <h2>${escapeHtml(guide.ctaHeading)}</h2>
      <p>${escapeHtml(guide.ctaBody)}</p>
      ${ctaBtn}
    </footer>
  </main>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const slug =
    guide.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'apex-funnel-guide';
  link.download = `${slug}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function guideToPlainText(guide: GuideDraft): string {
  const lines: string[] = [
    guide.eyebrow,
    guide.title,
    '='.repeat(Math.min(60, guide.title.length)),
    guide.subtitle,
    `${guide.authorLabel} · ${guide.readTime}`,
    '',
  ];
  guide.chapters.forEach((ch, idx) => {
    lines.push(`Step ${String(idx + 1).padStart(2, '0')}: ${ch.title}`);
    lines.push(ch.summary);
    for (const item of ch.checklist) {
      if (item.trim()) lines.push(`- [ ] ${item.trim()}`);
    }
    if (ch.actionPrompt.trim()) {
      lines.push(`Action Prompt: ${ch.actionPrompt.trim()}`);
    }
    lines.push('');
  });
  lines.push(guide.ctaHeading);
  lines.push(guide.ctaBody);
  if (guide.ctaUrl.trim()) lines.push(guide.ctaUrl.trim());
  return lines.join('\n');
}

export function LeadMagnetGuideBuilder({
  capturePage,
  defaultCtaUrl,
  onSyncToCapturePage,
}: LeadMagnetGuideBuilderProps) {
  const [guide, setGuide] = useState<GuideDraft>(() =>
    buildInitialGuide(capturePage, defaultCtaUrl)
  );
  const [notice, setNotice] = useState('');

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((prev) => (prev === msg ? '' : prev)), 3200);
  };

  const updateChapter = (id: string, patch: Partial<GuideChapter>) => {
    setGuide((prev) => ({
      ...prev,
      chapters: prev.chapters.map((ch) => (ch.id === id ? { ...ch, ...patch } : ch)),
    }));
  };

  const addChapter = () => {
    setGuide((prev) => ({
      ...prev,
      chapters: [
        ...prev.chapters,
        {
          id: uid('ch'),
          title: 'New Action Step',
          summary: 'Explain the key takeaway in one or two clear sentences.',
          checklist: ['First concrete action item', 'Second concrete action item'],
          actionPrompt: 'Write your quick takeaway or decision below.',
        },
      ],
    }));
  };

  const removeChapter = (id: string) => {
    setGuide((prev) => ({
      ...prev,
      chapters: prev.chapters.filter((ch) => ch.id !== id),
    }));
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(guideToPlainText(guide));
      flash('Guide text copied — paste directly into Google Docs or your email tool.');
    } catch {
      flash('Clipboard blocked; use Download Printable Guide instead.');
    }
  };

  const handleSync = () => {
    const bullets = guide.chapters
      .slice(0, 5)
      .map((ch) => ch.title.trim())
      .filter(Boolean);
    onSyncToCapturePage(guide.title.trim() || capturePage.leadMagnetTitle, bullets);
    flash('Guide title & key steps synced to your Capture Page.');
  };

  const ctaUrlInvalid = Boolean(guide.ctaUrl.trim() && !isSafeHttpUrl(guide.ctaUrl.trim()));

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="bg-white border border-[#E2E6EC] rounded-xl px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="font-display text-base font-semibold text-[#111827]">
            Free Lead Magnet Guide Designer
          </h2>
          <p className="text-xs text-[#6B7280] max-w-[64ch]">
            Customize your free printable workbook, sync its highlights straight onto your Capture Page, download as a print-ready HTML/PDF guide, or copy straight into Google Docs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSync}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sync to Capture Page</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] cursor-pointer whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Text</span>
          </button>
          <button
            type="button"
            onClick={() => {
              downloadGuideHtml(guide);
              flash('Downloaded printable guide! Open it and Print → Save as PDF.');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Printable Guide</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Split Editor + Live Guide Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Editor */}
        <div className="xl:col-span-5 bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-5">
          <div className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#111827]">
              Cover & Call-to-Action
            </h3>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#4B5563]">Guide Title</span>
              <input
                type="text"
                value={guide.title}
                maxLength={120}
                onChange={(e) => setGuide({ ...guide, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#D8DDE6] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#4B5563]">Subtitle</span>
              <textarea
                rows={2}
                value={guide.subtitle}
                maxLength={280}
                onChange={(e) => setGuide({ ...guide, subtitle: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#D8DDE6] text-xs text-[#111827] focus:border-[#1E3A5F] focus:outline-none resize-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4B5563]">Byline</span>
                <input
                  type="text"
                  value={guide.authorLabel}
                  onChange={(e) => setGuide({ ...guide, authorLabel: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-[#D8DDE6] text-xs text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4B5563]">Read Time Note</span>
                <input
                  type="text"
                  value={guide.readTime}
                  onChange={(e) => setGuide({ ...guide, readTime: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-[#D8DDE6] text-xs text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#4B5563]">CTA Link (http:// or https://)</span>
              <input
                type="text"
                value={guide.ctaUrl}
                onChange={(e) => setGuide({ ...guide, ctaUrl: e.target.value })}
                placeholder="https://..."
                className={`w-full px-3 py-1.5 rounded-lg border text-xs font-mono text-[#111827] focus:outline-none ${
                  ctaUrlInvalid ? 'border-[#FCA5A5] bg-[#FEF2F2]' : 'border-[#D8DDE6] focus:border-[#1E3A5F]'
                }`}
              />
              {ctaUrlInvalid && (
                <span className="text-[11px] text-[#B91C1C]">
                  Use a valid http:// or https:// URL without spaces.
                </span>
              )}
            </label>
          </div>

          <div className="pt-4 border-t border-[#ECEFF3] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#111827]">
                Guide Steps ({guide.chapters.length})
              </h3>
              <button
                type="button"
                onClick={addChapter}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Step</span>
              </button>
            </div>

            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {guide.chapters.map((ch, idx) => (
                <div
                  key={ch.id}
                  className="rounded-lg border border-[#E2E6EC] bg-[#FAFBFC] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#6B7280]">
                      Step {String(idx + 1).padStart(2, '0')}
                    </span>
                    {guide.chapters.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeChapter(ch.id)}
                        aria-label={`Remove ${ch.title}`}
                        className="text-[#9CA3AF] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={ch.title}
                    onChange={(e) => updateChapter(ch.id, { title: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-md border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    value={ch.summary}
                    onChange={(e) => updateChapter(ch.id, { summary: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-md border border-[#D8DDE6] bg-white text-xs text-[#4B5563] focus:border-[#1E3A5F] focus:outline-none resize-none"
                  />
                  <textarea
                    rows={3}
                    value={ch.checklist.join('\n')}
                    onChange={(e) =>
                      updateChapter(ch.id, {
                        checklist: e.target.value.split('\n'),
                      })
                    }
                    placeholder="One checklist item per line..."
                    className="w-full px-2.5 py-1.5 rounded-md border border-[#D8DDE6] bg-white text-[11px] font-mono text-[#374151] focus:border-[#1E3A5F] focus:outline-none resize-none"
                  />
                  <input
                    type="text"
                    value={ch.actionPrompt}
                    onChange={(e) => updateChapter(ch.id, { actionPrompt: e.target.value })}
                    placeholder="Worksheet reflection prompt..."
                    className="w-full px-2.5 py-1.5 rounded-md border border-[#D8DDE6] bg-white text-[11px] text-[#374151] focus:border-[#1E3A5F] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Live Editorial Guide Preview */}
        <div className="xl:col-span-7 bg-[#F3F5F8] border border-[#E2E6EC] rounded-xl p-5 sm:p-7 space-y-5">
          {/* Cover Card */}
          <div className="rounded-xl bg-[#1E3A5F] text-white p-7 sm:p-9 space-y-3">
            <p className="text-xs font-medium text-white/80">{guide.eyebrow}</p>
            <h3 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              {guide.title || 'Untitled Guide'}
            </h3>
            <p className="text-sm text-white/90 max-w-[56ch] leading-relaxed">
              {guide.subtitle}
            </p>
            <div className="pt-4 mt-4 border-t border-white/20 flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
              <span>{guide.authorLabel}</span>
              <span>{guide.readTime}</span>
            </div>
          </div>

          {/* Chapters */}
          {guide.chapters.map((ch, idx) => (
            <article
              key={ch.id}
              className="rounded-xl bg-white border border-[#E2E6EC] p-6 space-y-3.5"
            >
              <div className="space-y-1">
                <p className="font-mono text-[11px] font-medium text-[#1E3A5F]">
                  Step {String(idx + 1).padStart(2, '0')}
                </p>
                <h4 className="font-display text-lg font-semibold text-[#111827]">{ch.title}</h4>
                <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">{ch.summary}</p>
              </div>
              <ul className="space-y-2 pt-1">
                {ch.checklist
                  .filter((i) => i.trim())
                  .map((item, iIdx) => (
                    <li key={iIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1F2937]">
                      <span
                        aria-hidden="true"
                        className="w-4 h-4 rounded border border-[#9CA3AF] shrink-0 mt-0.5"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
              </ul>
              {ch.actionPrompt.trim() && (
                <div className="rounded-lg bg-[#FAFBFC] border border-[#E2E6EC] p-3.5 space-y-2">
                  <p className="text-xs text-[#374151]">
                    <span className="font-semibold text-[#111827]">Action Prompt: </span>
                    {ch.actionPrompt}
                  </p>
                  <div className="h-5 border-b border-dashed border-[#CBD5E1]" />
                </div>
              )}
            </article>
          ))}

          {/* CTA Footer */}
          <div className="rounded-xl bg-[#EEF2F6] border border-[#D8DDE6] p-7 text-center space-y-3">
            <h4 className="font-display text-lg font-semibold text-[#111827]">
              {guide.ctaHeading}
            </h4>
            <p className="text-xs sm:text-sm text-[#4B5563] max-w-[52ch] mx-auto leading-relaxed">
              {guide.ctaBody}
            </p>
            <div className="pt-1">
              <span className="inline-flex items-center px-5 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-xs sm:text-sm font-medium">
                {guide.ctaLabel || 'Get Started'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
