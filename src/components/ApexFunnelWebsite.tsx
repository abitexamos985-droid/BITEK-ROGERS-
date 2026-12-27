import { useState, useEffect } from 'react';
import { ArrowLeft, ArrowRight, Check, Download, ExternalLink, Package } from 'lucide-react';
import type { LeadRecord, ProjectPlanState } from '../types';
import { ASSETS } from '../data/initialPlan';
import { isSafeHttpUrl } from '../lib/storage';
import { buildStandaloneChecklistHtml, triggerFileDownload } from '../lib/exportWebsite';
import { downloadApexFunnelAppZip } from '../lib/exportAppPackage';
import { SafeImage } from './SafeImage';
import { PWAInstallButton } from './PWAInstallButton';

interface ApexFunnelWebsiteProps {
  plan: ProjectPlanState;
  onCapturePublicLead: (lead: LeadRecord) => void;
  onOpenWorkspace: () => void;
  contactEmail?: string;
}

const PROCESS_STEPS = [
  {
    number: '01',
    span: 'lg:col-span-2',
    title: 'Lead Capture & Free Resource',
    body: 'Greet visitors with one concise landing page and a practical printable checklist so interested prospects share their email or WhatsApp contact willingly.',
  },
  {
    number: '02',
    span: 'lg:col-span-1',
    title: 'Simple Qualification',
    body: 'Guide engaged visitors through a short survey and direct call booking so you speak only with serious inquiries.',
  },
  {
    number: '03',
    span: 'lg:col-span-1',
    title: 'Day 0–Day 30 Follow-Up',
    body: 'Schedule helpful check-ins automatically after signup and stop sales messages the moment a purchase is verified.',
  },
  {
    number: '04',
    span: 'lg:col-span-2',
    title: 'Verified Payment-to-Access Delivery',
    body: 'Connect Stripe, PayPal, or Lemon Squeezy webhooks to verify payments, issue a private access link, and deliver onboarding details without manual chasing.',
  },
] as const;

export function ApexFunnelWebsite({
  plan,
  onCapturePublicLead,
  onOpenWorkspace,
  contactEmail = 'amosabitex70@gmail.com',
}: ApexFunnelWebsiteProps) {
  const { capturePage } = plan.pipeline;
  const tiers = plan.monetization.tiers;
  const safePaymentUrl = isSafeHttpUrl(capturePage.paymentLinkUrl)
    ? capturePage.paymentLinkUrl.trim()
    : '';

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [goalNote, setGoalNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedLead, setSubmittedLead] = useState<{
    name: string;
    emailSent: boolean;
  } | null>(null);
  const [downloadingApp, setDownloadingApp] = useState(false);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Apex Funnel — Lead Capture & Automated Workflows';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim();
    const cleanContact = contact.trim();
    if (cleanName.length < 2) {
      setErrorMsg('Please enter your name.');
      return;
    }
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanContact);
    const digits = cleanContact.replace(/\D/g, '');
    if (!isEmail && (digits.length < 7 || digits.length > 16)) {
      setErrorMsg('Please enter a valid email address or WhatsApp phone number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          contact: cleanContact,
          goalNote: goalNote.trim(),
          source: 'Apex Funnel Website',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          typeof data.error === 'string'
            ? data.error
            : 'Could not submit your request. Please try again.'
        );
        return;
      }

      if (data.lead) {
        onCapturePublicLead(data.lead as LeadRecord);
      }
      setSubmittedLead({
        name: cleanName,
        emailSent: Boolean(data.emailSent),
      });
      setName('');
      setContact('');
      setGoalNote('');
    } catch {
      setErrorMsg('Network issue while sending your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadChecklist = () => {
    const html = buildStandaloneChecklistHtml(plan);
    triggerFileDownload('apex-funnel-starter-checklist.html', html);
  };

  const handleDownloadAppZip = async () => {
    setDownloadingApp(true);
    try {
      await downloadApexFunnelAppZip(plan, contactEmail);
    } finally {
      setDownloadingApp(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#111827] flex flex-col">
      {/* Top Bar Contract: Brand wordmark — 4 concise links — 1 primary CTA */}
      <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E2E6EC]">
        <div className="max-w-[1200px] h-full mx-auto px-5 sm:px-8 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
          >
            Apex Funnel
          </a>

          <nav
            aria-label="Website sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4B5563]"
          >
            <a
              href="#how-it-works"
              className="hover:text-[#111827] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#included"
              className="hover:text-[#111827] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Included
            </a>
            <a
              href="#plans"
              className="hover:text-[#111827] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Plans
            </a>
            <a
              href="#get-started"
              className="hover:text-[#111827] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Get Started
            </a>
          </nav>

          <a
            href="#get-started"
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs sm:text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0"
          >
            {capturePage.ctaText || 'Get Free Checklist'}
          </a>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="bg-white border-b border-[#E2E6EC]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 sm:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-medium text-[#1E3A5F] mb-4">
                  {capturePage.eyebrow || 'Apex Funnel · Lead Capture & Automation'}
                </p>
                <h1
                  className="font-display font-bold tracking-tight text-[#111827] leading-[1.08] text-balance"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
                >
                  {capturePage.headline}
                </h1>
                <p className="mt-5 text-base text-[#4B5563] leading-relaxed max-w-[54ch]">
                  {capturePage.subheadline}
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <a
                    href="#get-started"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{capturePage.ctaText || 'Get Free Checklist'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={handleDownloadAppZip}
                    disabled={downloadingApp}
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#1E3A5F] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <Package className="w-4 h-4" />
                    <span>{downloadingApp ? 'Preparing App...' : 'Download Standalone App'}</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] sm:min-h-[360px] rounded-xl overflow-hidden border border-[#E2E6EC] bg-[#EEF2F6]">
                  <SafeImage
                    src={ASSETS.apexHero}
                    alt="Modern workspace where Apex Funnel workflows are planned and operated"
                    fallbackLabel="Apex Funnel"
                    className="w-full h-full object-cover"
                    fallbackClassName="w-full h-full min-h-[280px]"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works — Asymmetric Bento Grid */}
        <section id="how-it-works" className="py-16 sm:py-20">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="max-w-2xl mb-10">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#111827] text-balance">
                How Apex Funnel runs without manual chasing
              </h2>
              <p className="mt-3 text-base text-[#4B5563] leading-relaxed">
                Replace scattered spreadsheets and missed follow-ups with one clear loop from first visit to verified customer access.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {PROCESS_STEPS.map((step) => (
                <article
                  key={step.number}
                  className={`${step.span} bg-white border border-[#E2E6EC] rounded-xl p-7 sm:p-8 flex flex-col justify-between`}
                >
                  <div>
                    <p className="font-mono text-xs font-medium text-[#1E3A5F] tabular-nums">
                      {step.number}
                    </p>
                    <h3 className="mt-3 font-display text-xl font-semibold text-[#111827]">
                      {step.title}
                    </h3>
                    <p className="mt-2.5 text-sm sm:text-base text-[#4B5563] leading-relaxed max-w-[60ch]">
                      {step.body}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* What's Included — Editorial Split */}
        <section
          id="included"
          className="bg-white border-y border-[#E2E6EC] py-16 sm:py-20"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-5">
                <div className="h-full min-h-[260px] rounded-xl overflow-hidden border border-[#E2E6EC] bg-[#EEF2F6]">
                  <SafeImage
                    src={ASSETS.apexGuide}
                    alt="Printed Apex Funnel launch checklist workbook on a clean desk"
                    fallbackLabel="Checklist"
                    className="w-full h-full object-cover"
                    fallbackClassName="w-full h-full min-h-[260px]"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-xs font-medium text-[#1E3A5F] mb-2">
                  Free resource · Instant access
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#111827] text-balance">
                  {capturePage.leadMagnetTitle}
                </h2>
                <p className="mt-3 text-sm sm:text-base text-[#4B5563] leading-relaxed max-w-[60ch]">
                  Practical checklists and follow-up templates you can print, save as PDF, or share with a teammate today.
                </p>

                <ul className="mt-6 divide-y divide-[#ECEFF3] border-y border-[#ECEFF3]">
                  {capturePage.leadMagnetBullets.map((bullet, idx) => (
                    <li
                      key={`${idx}-${bullet.slice(0, 12)}`}
                      className="py-3.5 flex items-baseline gap-4 text-sm sm:text-base text-[#111827]"
                    >
                      <span className="font-mono text-xs font-medium text-[#1E3A5F] tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Plans Section */}
        <section id="plans" className="py-16 sm:py-20">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div className="max-w-2xl">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#111827]">
                  Simple plans
                </h2>
                <p className="mt-3 text-base text-[#4B5563]">
                  Start free with the starter checklist and upgrade only when your funnel is live and converting.
                </p>
              </div>
              <a
                href="/?site=converter"
                className="text-sm font-medium text-[#1E3A5F] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Convert USD to UGX (Mobile Money)
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {tiers.map((tier) => {
                const isFree = tier.price === 0;
                const checkoutHref = !isFree && safePaymentUrl ? safePaymentUrl : '#get-started';
                const isExternal = !isFree && Boolean(safePaymentUrl);

                return (
                  <div
                    key={tier.id}
                    className="bg-white border border-[#E2E6EC] rounded-xl p-7 flex flex-col"
                  >
                    <p className="text-xs text-[#6B7280]">{tier.audience}</p>
                    <h3 className="mt-1.5 font-display text-xl font-semibold text-[#111827]">
                      {tier.name}
                    </h3>
                    <div className="mt-4 flex items-baseline gap-1.5">
                      <span className="font-mono text-3xl font-semibold text-[#111827] tabular-nums">
                        {isFree ? 'Free' : `$${tier.price}`}
                      </span>
                      {!isFree && (
                        <span className="text-xs text-[#6B7280]">{tier.cadence}</span>
                      )}
                    </div>
                    <p className="mt-3 text-sm text-[#4B5563] leading-relaxed flex-1">
                      {tier.description}
                    </p>
                    <p className="mt-5 pt-4 border-t border-[#ECEFF3] text-xs text-[#6B7280]">
                      {tier.limitNote}
                    </p>
                    <a
                      href={checkoutHref}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener noreferrer' : undefined}
                      className="mt-5 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap"
                    >
                      <span>{isFree ? 'Get Free Checklist' : 'Get Started'}</span>
                      {isExternal && <ExternalLink className="w-3.5 h-3.5" />}
                    </a>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Live Lead Capture Section */}
        <section
          id="get-started"
          className="bg-white border-t border-[#E2E6EC] py-16 sm:py-20"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#111827] text-balance">
                  Get the free checklist now
                </h2>
                <p className="mt-3 text-base text-[#4B5563] leading-relaxed">
                  Leave your name and email or WhatsApp contact. Your request is saved straight into Rogers&apos; Apex Funnel pipeline and unlocks the printable checklist immediately.
                </p>
                <div className="mt-6 pt-5 border-t border-[#ECEFF3] text-sm text-[#4B5563] space-y-1">
                  <p className="font-medium text-[#111827]">Direct contact</p>
                  <p>{contactEmail}</p>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="bg-[#F7F8FA] border border-[#E2E6EC] rounded-xl p-6 sm:p-8">
                  {submittedLead ? (
                    <div className="space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center shrink-0">
                          <Check className="w-4 h-4 text-[#047857]" />
                        </div>
                        <div>
                          <h3 className="font-display text-lg font-semibold text-[#111827]">
                            You&apos;re in, {submittedLead.name}.
                          </h3>
                          <p className="mt-1 text-sm text-[#4B5563]">
                            {submittedLead.emailSent
                              ? 'Your request is saved and your welcome email has been dispatched.'
                              : 'Your request is saved directly in the Apex Funnel pipeline. Download your checklist below.'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={handleDownloadChecklist}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>Download Checklist</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubmittedLead(null)}
                          className="px-4 py-2.5 rounded-lg border border-[#D1D5DB] bg-white text-sm font-medium text-[#374151] hover:bg-[#F7F8FA] transition-colors cursor-pointer"
                        >
                          Submit another request
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="apex-name"
                            className="block text-xs font-medium text-[#374151] mb-1.5"
                          >
                            Your name
                          </label>
                          <input
                            id="apex-name"
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Full name"
                            className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="apex-contact"
                            className="block text-xs font-medium text-[#374151] mb-1.5"
                          >
                            Email or WhatsApp number
                          </label>
                          <input
                            id="apex-contact"
                            type="text"
                            required
                            value={contact}
                            onChange={(e) => setContact(e.target.value)}
                            placeholder="you@company.com or +256..."
                            className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="apex-goal"
                          className="block text-xs font-medium text-[#374151] mb-1.5"
                        >
                          What are you working on? (optional)
                        </label>
                        <textarea
                          id="apex-goal"
                          rows={3}
                          value={goalNote}
                          onChange={(e) => setGoalNote(e.target.value)}
                          placeholder="Tell us about your business, audience, or offer"
                          className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none resize-none"
                        />
                      </div>

                      {errorMsg && (
                        <p className="text-sm text-[#B91C1C]" role="alert">
                          {errorMsg}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>
                          {submitting
                            ? 'Sending...'
                            : capturePage.ctaText || 'Get Free Checklist'}
                        </span>
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Install & Download Standalone App Band */}
      <section className="bg-[#F7F8FA] border-t border-[#E2E6EC] py-12">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Apex Funnel app icon"
              className="w-12 h-12 rounded-xl shrink-0 border border-[#E2E6EC]"
            />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-[#111827]">
                Take Apex Funnel offline as its own app
              </h2>
              <p className="text-sm text-[#4B5563]">
                Install it directly on your home screen or download the complete standalone app bundle.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <PWAInstallButton label="Install App" variant="primary" showFallbackGuide />
            <button
              type="button"
              onClick={handleDownloadAppZip}
              disabled={downloadingApp}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#D1D5DB] bg-white text-[#111827] text-xs sm:text-sm font-medium hover:bg-[#ECEFF3] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>{downloadingApp ? 'Preparing ZIP...' : 'Download App (.zip)'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-[#E2E6EC] py-8">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#6B7280]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-[#111827]">Apex Funnel</span>
            <span aria-hidden="true">·</span>
            <span>Rogers</span>
            <span aria-hidden="true">·</span>
            <span>{contactEmail}</span>
          </div>

          <button
            type="button"
            onClick={onOpenWorkspace}
            className="inline-flex items-center gap-1.5 font-medium text-[#374151] hover:text-[#111827] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Open Project Workspace</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
