import { useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Eye, FileText, Globe, Package } from 'lucide-react';
import type { LeadRecord, ProjectPlanState } from '../types';
import {
  buildStandaloneChecklistHtml,
  buildStandaloneWebsiteHtml,
  triggerFileDownload,
} from '../lib/exportWebsite';
import { downloadApexFunnelAppZip } from '../lib/exportAppPackage';
import { PWAInstallButton } from './PWAInstallButton';

interface WebsiteHubViewProps {
  plan: ProjectPlanState;
  publicLeadsCount: number;
  recentWebsiteLeads: LeadRecord[];
  onOpenFullWebsite: () => void;
  onNavigateToLeads: () => void;
}

const FREE_HOST_OPTIONS = [
  {
    name: 'Netlify Drop',
    cost: 'Free · No card',
    how: 'Download index.html above and drag it onto app.netlify.com/drop to get a live https:// link in under 30 seconds.',
  },
  {
    name: 'GitHub Pages',
    cost: 'Free · No card',
    how: 'Upload index.html to a public GitHub repository and enable Settings → Pages to publish on github.io permanently.',
  },
  {
    name: 'AI Studio Share Link',
    cost: 'Free · No card',
    how: 'Share your live app link ending with /?site=apex so visitors land straight on the public website and save leads into your server.',
  },
] as const;

export function WebsiteHubView({
  plan,
  publicLeadsCount,
  recentWebsiteLeads,
  onOpenFullWebsite,
  onNavigateToLeads,
}: WebsiteHubViewProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedDownloadUrl, setCopiedDownloadUrl] = useState(false);
  const [downloadedSite, setDownloadedSite] = useState(false);
  const [downloadedGuide, setDownloadedGuide] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [downloadedZip, setDownloadedZip] = useState(false);

  const origin = useMemo(() => {
    return typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://ais-pre-6cgoukrmtxz2l4cjmyjgi6-1049672230657.europe-west2.run.app';
  }, []);

  const shareableUrl = `${origin}/?site=apex`;
  const directDownloadUrl = `${origin}/api/download/apex-funnel-app.zip`;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareableUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  const handleDownloadSite = () => {
    const html = buildStandaloneWebsiteHtml(plan, 'amosabitex70@gmail.com');
    triggerFileDownload('index.html', html);
    setDownloadedSite(true);
    window.setTimeout(() => setDownloadedSite(false), 2500);
  };

  const handleDownloadChecklist = () => {
    const html = buildStandaloneChecklistHtml(plan);
    triggerFileDownload('apex-funnel-starter-checklist.html', html);
    setDownloadedGuide(true);
    window.setTimeout(() => setDownloadedGuide(false), 2500);
  };

  const handleCopyDownloadUrl = async () => {
    try {
      await navigator.clipboard.writeText(directDownloadUrl);
      setCopiedDownloadUrl(true);
      window.setTimeout(() => setCopiedDownloadUrl(false), 2000);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  const handleDownloadAppZip = async () => {
    setDownloadingZip(true);
    try {
      await downloadApexFunnelAppZip(plan, 'amosabitex70@gmail.com');
      setDownloadedZip(true);
      window.setTimeout(() => setDownloadedZip(false), 2500);
    } finally {
      setDownloadingZip(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">
            Apex Funnel Website &amp; Link
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#4B5563] max-w-[65ch]">
            Your public-facing landing page is ready. Open it live, copy the direct website link, or download a standalone HTML copy to host free with no credit card.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <PWAInstallButton label="Install App" variant="secondary" showFallbackGuide />
          <button
            type="button"
            onClick={onOpenFullWebsite}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Open Live Website</span>
          </button>
        </div>
      </div>

      {/* Standalone Downloadable App Bundle */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Apex Funnel standalone app icon"
              className="w-14 h-14 rounded-xl shrink-0 border border-[#E2E6EC]"
            />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-[#111827]">
                Standalone Apex Funnel App (.zip)
              </h2>
              <p className="mt-1 text-sm text-[#4B5563] max-w-[60ch] leading-relaxed">
                Downloads Apex Funnel as its own complete, offline-ready app folder: <span className="font-mono text-xs">index.html</span>, <span className="font-mono text-xs">checklist.html</span>, <span className="font-mono text-xs">manifest.webmanifest</span>, <span className="font-mono text-xs">sw.js</span>, all home-screen icons, and setup instructions.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadAppZip}
              disabled={downloadingZip}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {downloadedZip ? <Check className="w-4 h-4" /> : <Package className="w-4 h-4" />}
              <span>
                {downloadingZip
                  ? 'Building App ZIP...'
                  : downloadedZip
                    ? 'Downloaded apex-funnel-app.zip'
                    : 'Download App (.zip)'}
              </span>
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-[#ECEFF3] space-y-2">
          <p className="text-xs font-medium text-[#374151]">
            Direct server download link (share or open directly to download)
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              readOnly
              value={directDownloadUrl}
              aria-label="Direct Apex Funnel ZIP download link"
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-w-0 px-3.5 py-2 rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] font-mono text-xs text-[#111827]"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyDownloadUrl}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D1D5DB] bg-white text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] whitespace-nowrap cursor-pointer"
              >
                {copiedDownloadUrl ? <Check className="w-3.5 h-3.5 text-[#047857]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedDownloadUrl ? 'Copied' : 'Copy'}</span>
              </button>
              <a
                href="/api/download/apex-funnel-app.zip"
                download="apex-funnel-app.zip"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Direct Download</span>
              </a>
            </div>
          </div>
          <p className="text-[11px] text-[#6B7280]">
            To put this on your own domain like <span className="font-mono">apexfunnel.com</span>, register the domain first and connect its DNS to your free Netlify Drop or GitHub Pages site.
          </p>
        </div>
      </section>

      {/* Shareable URL Card */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl p-6 sm:p-7 space-y-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#EEF2F6] flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5 text-[#1E3A5F]" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#111827]">
                Direct public website link
              </h2>
              <p className="text-xs sm:text-sm text-[#6B7280]">
                Sends visitors straight to the Apex Funnel site instead of this internal workspace.
              </p>
            </div>
          </div>

          <span className="font-mono text-xs text-[#6B7280] tabular-nums">
            {publicLeadsCount} website lead{publicLeadsCount === 1 ? '' : 's'} captured
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="text"
            readOnly
            value={shareableUrl}
            aria-label="Shareable Apex Funnel website URL"
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] bg-[#F7F8FA] font-mono text-xs sm:text-sm text-[#111827]"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
            </button>
            <a
              href="/?site=apex"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#D1D5DB] bg-white text-sm font-medium text-[#374151] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Open Tab</span>
            </a>
          </div>
        </div>

        <p className="text-xs text-[#6B7280]">
          Note: AI Studio preview links ending in <span className="font-mono">ais-dev-</span> are private to your session. Click <strong>Share</strong> in the top bar for a link ending in <span className="font-mono">ais-pre-</span>, or download the standalone file below for permanent no-card hosting.
        </p>
      </section>

      {/* Download Standalone Files */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111827]">
              Standalone Website File
            </h2>
            <p className="mt-1.5 text-sm text-[#4B5563] leading-relaxed">
              Exports your complete Apex Funnel landing page as a single <span className="font-mono text-xs">index.html</span> file with responsive styling, pricing tiers, and email inquiry handoff to <span className="font-medium text-[#111827]">amosabitex70@gmail.com</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadSite}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap self-start cursor-pointer"
          >
            {downloadedSite ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            <span>{downloadedSite ? 'Downloaded index.html' : 'Download Website (index.html)'}</span>
          </button>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111827]">
              Free Printable Checklist
            </h2>
            <p className="mt-1.5 text-sm text-[#4B5563] leading-relaxed">
              Downloads the exact starter guide linked from your public website, ready to print or save as PDF and send directly over WhatsApp or email.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadChecklist}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D1D5DB] bg-white text-sm font-medium text-[#111827] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap self-start cursor-pointer"
          >
            {downloadedGuide ? <Check className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
            <span>{downloadedGuide ? 'Downloaded Checklist' : 'Download Checklist'}</span>
          </button>
        </div>
      </section>

      {/* Free No-Card Hosting Guide */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl p-6 sm:p-7 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#111827]">
            Host your website free (no bank card needed)
          </h2>
          <p className="mt-1 text-sm text-[#6B7280]">
            Skip Google Cloud billing completely by hosting the downloaded <span className="font-mono text-xs">index.html</span> file on any option below.
          </p>
        </div>

        <div className="divide-y divide-[#ECEFF3] border-t border-[#ECEFF3]">
          {FREE_HOST_OPTIONS.map((opt) => (
            <div
              key={opt.name}
              className="py-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2"
            >
              <div className="min-w-0 sm:pr-6">
                <p className="text-sm font-semibold text-[#111827]">
                  {opt.name}
                  <span className="mx-2 text-[#CBD5E1]" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-normal text-xs text-[#047857]">{opt.cost}</span>
                </p>
                <p className="mt-1 text-sm text-[#4B5563] leading-relaxed">{opt.how}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Website Leads */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl p-6 sm:p-7 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111827]">
              Leads submitted from your website
            </h2>
            <p className="mt-1 text-sm text-[#6B7280]">
              Submissions made on <span className="font-mono text-xs">/?site=apex</span> save to your server and appear here automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToLeads}
            className="text-sm font-medium text-[#1E3A5F] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
          >
            Open full pipeline
          </button>
        </div>

        {recentWebsiteLeads.length === 0 ? (
          <p className="text-sm text-[#6B7280] py-4 border-t border-[#ECEFF3]">
            No website submissions yet. Open your live website and submit a test request with your own email to confirm the loop works end to end.
          </p>
        ) : (
          <div className="divide-y divide-[#ECEFF3] border-t border-[#ECEFF3]">
            {recentWebsiteLeads.slice(0, 8).map((lead) => (
              <div
                key={lead.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#111827] truncate">{lead.name}</p>
                  <p className="text-xs text-[#6B7280] truncate">
                    {lead.contact}
                    {lead.goalNote ? ` · ${lead.goalNote}` : ''}
                  </p>
                </div>
                <span className="font-mono text-xs text-[#6B7280] tabular-nums shrink-0">
                  {lead.createdAt}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
