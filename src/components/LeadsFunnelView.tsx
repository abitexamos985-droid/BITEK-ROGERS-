import { useState, useMemo } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AcquisitionChannelStatus,
  CapturePageConfig,
  LeadRecord,
  LeadStatus,
  NurtureStep,
  ProjectPlanState,
} from '../types';
import {
  downloadStarterChecklist,
  exportLeadsAsCsv,
  isSafeHttpUrl,
} from '../lib/storage';
import { LIVE_APP_URL } from '../lib/funnelTemplates';
import { LeadMagnetGuideBuilder } from './LeadMagnetGuideBuilder';

type FunnelTab = 'playbook' | 'capture' | 'guide' | 'leads' | 'acquisition';

interface LeadsFunnelViewProps {
  plan: ProjectPlanState;
  selectedModel: string;
  onUpdateCapturePage: (config: CapturePageConfig) => void;
  onAddLead: (lead: Omit<LeadRecord, 'id' | 'createdAt'>) => void;
  onUpdateLeadStatus: (id: string, status: LeadStatus) => void;
  onDeleteLead: (id: string) => void;
  onUpdateChannelStatus: (id: string, status: AcquisitionChannelStatus) => void;
  onToggleChannelAction: (channelId: string, actionId: string) => void;
  onUpdateNurtureStep: (id: string, patch: Partial<NurtureStep>) => void;
  onUpdateFulfillmentMessage: (message: string) => void;
  onToggleFulfillmentStep: (stepId: string) => void;
}

const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  new: 'New Lead',
  nurturing: 'Nurturing',
  qualified: 'Qualified',
  customer: 'Customer',
};

const CHANNEL_STATUS_LABEL: Record<AcquisitionChannelStatus, string> = {
  not_started: 'Not Started',
  testing: 'Testing',
  active: 'Active',
};

export function LeadsFunnelView({
  plan,
  selectedModel,
  onUpdateCapturePage,
  onAddLead,
  onUpdateLeadStatus,
  onDeleteLead,
  onUpdateChannelStatus,
  onToggleChannelAction,
  onUpdateNurtureStep,
  onUpdateFulfillmentMessage,
  onToggleFulfillmentStep,
}: LeadsFunnelViewProps) {
  const { capturePage, channels, nurtureSteps, fulfillment, leads } = plan.pipeline;

  const [activeTab, setActiveTab] = useState<FunnelTab>('playbook');
  const [notice, setNotice] = useState('');

  // Capture page preview + edit state
  const [editingPage, setEditingPage] = useState(false);
  const [pageDraft, setPageDraft] = useState<CapturePageConfig>(capturePage);
  const [visitorName, setVisitorName] = useState('');
  const [visitorContactType, setVisitorContactType] = useState<'email' | 'whatsapp'>('email');
  const [visitorContact, setVisitorContact] = useState('');
  const [visitorGoal, setVisitorGoal] = useState('');
  const [capturedSuccess, setCapturedSuccess] = useState(false);

  // Leads CRM filter + manual add state
  const [leadSearch, setLeadSearch] = useState('');
  const [leadFilter, setLeadFilter] = useState<'all' | LeadStatus>('all');
  const [manualName, setManualName] = useState('');
  const [manualContact, setManualContact] = useState('');
  const [manualType, setManualType] = useState<'email' | 'whatsapp'>('email');
  const [manualSource, setManualSource] = useState('Organic Content');

  // JARVIS outreach drafter state
  const [draftKind, setDraftKind] = useState<'email' | 'whatsapp' | 'post'>('email');
  const [draftTopic, setDraftTopic] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [draftResult, setDraftResult] = useState<{ subject: string; body: string } | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? '' : prev));
    }, 3000);
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flashNotice(`${label} copied to clipboard.`);
    } catch {
      flashNotice('Select and copy the text manually if clipboard access is blocked.');
    }
  };

  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    return leads.filter((l) => {
      if (leadFilter !== 'all' && l.status !== leadFilter) return false;
      if (
        q &&
        !l.name.toLowerCase().includes(q) &&
        !l.contact.toLowerCase().includes(q) &&
        !l.source.toLowerCase().includes(q) &&
        !l.goalNote.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [leads, leadSearch, leadFilter]);

  const leadCounts = useMemo(() => {
    const customers = leads.filter((l) => l.status === 'customer').length;
    const qualified = leads.filter((l) => l.status === 'qualified').length;
    const activeCh = channels.filter((c) => c.status === 'active').length;
    return { total: leads.length, qualified, customers, activeCh };
  }, [leads, channels]);

  const handleCaptureSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = visitorName.trim();
    const contact = visitorContact.trim();
    if (!name || !contact) return;

    onAddLead({
      name,
      contact,
      contactType: visitorContactType,
      source: 'Capture Page',
      goalNote: visitorGoal.trim(),
      status: 'new',
    });

    setVisitorName('');
    setVisitorContact('');
    setVisitorGoal('');
    setCapturedSuccess(true);
    downloadStarterChecklist(plan);
    flashNotice('Lead saved to pipeline and starter checklist downloaded.');
  };

  const handleSavePageDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPayment = pageDraft.paymentLinkUrl.trim();
    const cleanBooking = pageDraft.bookingLinkUrl.trim();
    if (cleanPayment && !isSafeHttpUrl(cleanPayment)) {
      flashNotice('Enter a valid payment URL starting with https:// or http:// with no spaces (e.g. https://apexfunnel.com).');
      return;
    }
    if (cleanBooking && !isSafeHttpUrl(cleanBooking)) {
      flashNotice('Enter a valid booking URL starting with https:// or http:// with no spaces (e.g. https://apexfunnel.com).');
      return;
    }
    onUpdateCapturePage({
      ...pageDraft,
      eyebrow: pageDraft.eyebrow.trim() || capturePage.eyebrow,
      headline: pageDraft.headline.trim() || capturePage.headline,
      subheadline: pageDraft.subheadline.trim() || capturePage.subheadline,
      leadMagnetTitle: pageDraft.leadMagnetTitle.trim() || capturePage.leadMagnetTitle,
      ctaText: pageDraft.ctaText.trim() || 'Get Free Checklist',
      paymentLinkUrl: cleanPayment,
      bookingLinkUrl: cleanBooking,
    });
    setEditingPage(false);
    flashNotice('Capture page updated.');
  };

  const handleManualLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim() || !manualContact.trim()) return;
    onAddLead({
      name: manualName.trim(),
      contact: manualContact.trim(),
      contactType: manualType,
      source: manualSource.trim() || 'Manual Entry',
      goalNote: '',
      status: 'new',
    });
    setManualName('');
    setManualContact('');
    flashNotice('Lead added to pipeline.');
  };

  const handleDraftOutreach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTopic.trim()) return;
    setDrafting(true);
    setDraftError('');
    setDraftResult(null);
    try {
      const response = await fetch('/api/draft-outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: draftKind,
          topic: draftTopic.trim(),
          audience: plan.monetization.strategy.targetAudience,
          offer: plan.monetization.strategy.coreOffer,
          model: selectedModel,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setDraftError(data?.error || 'Could not draft message right now.');
        return;
      }
      setDraftResult({
        subject: typeof data?.subject === 'string' ? data.subject : '',
        body: typeof data?.body === 'string' ? data.body : '',
      });
    } catch {
      setDraftError('Connection error while reaching the server.');
    } finally {
      setDrafting(false);
    }
  };

  const safePaymentUrl = isSafeHttpUrl(capturePage.paymentLinkUrl)
    ? capturePage.paymentLinkUrl.trim()
    : '';
  const safeBookingUrl = isSafeHttpUrl(capturePage.bookingLinkUrl)
    ? capturePage.bookingLinkUrl.trim()
    : '';

  const firstActiveFollowUp =
    nurtureSteps.find((s) => s.active && s.channel === 'email') || nurtureSteps[0];

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold text-[#111827] tracking-tight">
            Leads, Capture Page & Acquisition
          </h1>
          <p className="text-sm text-[#6B7280] max-w-[68ch]">
            Capture email or WhatsApp leads with a free checklist, work the 5 acquisition channels, and follow up consistently to turn leads into paying customers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCapturedSuccess(false);
            setActiveTab('capture');
          }}
          className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          Open Capture Page
        </button>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Segmented Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Customer funnel sections"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#ECEFF3]"
      >
        {(
          [
            { id: 'playbook', label: 'How It Runs' },
            { id: 'capture', label: 'Capture Page' },
            { id: 'guide', label: 'Free Guide' },
            { id: 'leads', label: `Leads (${leadCounts.total})` },
            { id: 'acquisition', label: 'Acquisition & Follow-Up' },
          ] as Array<{ id: FunnelTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-white text-[#111827] shadow-sm'
                : 'text-[#64748B] hover:text-[#111827]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E6EC] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#ECEFF3]">
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-[#6B7280]">Saved Leads</p>
          <p className="font-mono text-2xl font-medium text-[#111827] tabular-nums">
            {leadCounts.total}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-[#6B7280]">Qualified</p>
          <p className="font-mono text-2xl font-medium text-[#111827] tabular-nums">
            {leadCounts.qualified}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-[#6B7280]">Customers</p>
          <p className="font-mono text-2xl font-medium text-[#047857] tabular-nums">
            {leadCounts.customers}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-[#6B7280]">Active Channels</p>
          <p className="font-mono text-2xl font-medium text-[#111827] tabular-nums">
            {leadCounts.activeCh}/{channels.length}
          </p>
        </div>
      </div>

      {/* TAB 1: HOW IT RUNS PLAYBOOK */}
      {activeTab === 'playbook' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden divide-y divide-[#ECEFF3]">
            <div className="px-6 py-4 bg-[#FAFBFC]">
              <h2 className="font-display text-base font-semibold text-[#111827]">
                Five-Step Operating Loop
              </h2>
              <p className="text-xs text-[#6B7280] mt-0.5">
                How this workspace turns an idea into leads, follow-ups, and paying customers.
              </p>
            </div>

            {[
              {
                num: '01',
                title: 'Confirm One Core Offer & Checkout Link',
                desc: 'State who you help, what problem you solve, and paste your real Stripe, Lemon Squeezy, PayPal, or booking link in Capture Page settings.',
                cta: 'Set Up Links',
                action: () => {
                  setPageDraft(capturePage);
                  setEditingPage(true);
                  setActiveTab('capture');
                },
              },
              {
                num: '02',
                title: 'Capture Email or WhatsApp Contacts',
                desc: 'Share your Capture Page offering the free starter checklist. Every signup saves directly into your Leads table and triggers an instant checklist download.',
                cta: 'Test Capture Page',
                action: () => setActiveTab('capture'),
              },
              {
                num: '03',
                title: 'Bring Qualified Traffic Daily',
                desc: 'Start with 1–2 organic channels (helpful posts + community replies). Track weekly actions and measure which source sends real leads before paying for ads.',
                cta: 'Open Channels',
                action: () => setActiveTab('acquisition'),
              },
              {
                num: '04',
                title: 'Follow Up & Guide Leads to the Paid Offer',
                desc: 'Use the Day 0–Day 30 Email & WhatsApp scripts or draft custom replies with JARVIS. Once you prove conversion manually for your first 5 buyers, connect those scripts to your email tool.',
                cta: 'View Scripts',
                action: () => setActiveTab('acquisition'),
              },
              {
                num: '05',
                title: 'Deliver Cleanly & Retain Customers',
                desc: 'Mark buyers as Customer in Leads, send your welcome onboarding message, and review Day-30 feedback to drive referrals and upgrades.',
                cta: 'Open Leads',
                action: () => setActiveTab('leads'),
              },
            ].map((step) => (
              <div
                key={step.num}
                className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-[68ch]">
                  <p className="text-xs font-mono text-[#6B7280] tabular-nums">Step {step.num}</p>
                  <h3 className="font-display text-base font-semibold text-[#111827]">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[#4B5563] leading-relaxed">{step.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={step.action}
                  className="px-3.5 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
                >
                  {step.cta}
                </button>
              </div>
            ))}
          </section>

          <div className="px-5 py-4 rounded-xl bg-[#FAFBFC] border border-[#E2E6EC] text-xs text-[#4B5563] leading-relaxed">
            <span className="font-semibold text-[#111827]">What runs here vs. external tools: </span>
            This workspace stores your plan, scripts, and captured leads locally in your browser and provides CSV/JSON exports plus AI drafting. To accept real payments and send automated emails while you are offline, paste your checkout link from a payment processor (Stripe, PayPal, or Lemon Squeezy) and copy the Day 0–Day 30 templates into your email or WhatsApp automation tool.
          </div>
        </div>
      )}

      {/* TAB: FREE LEAD MAGNET GUIDE */}
      {activeTab === 'guide' && (
        <LeadMagnetGuideBuilder
          capturePage={capturePage}
          defaultCtaUrl={plan.funnelBuilder.customDomain || LIVE_APP_URL}
          onSyncToCapturePage={(title, bullets) =>
            onUpdateCapturePage({
              ...capturePage,
              leadMagnetTitle: title,
              leadMagnetBullets: bullets,
            })
          }
        />
      )}

      {/* TAB 2: LIVE LEAD CAPTURE PAGE */}
      {activeTab === 'capture' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#6B7280]">
              Live preview — submitting this form saves a real lead into your Leads table and downloads the checklist.
            </p>
            <button
              type="button"
              onClick={() => {
                setPageDraft(capturePage);
                setEditingPage((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3.5 h-3.5 text-[#6B7280]" />
              <span>{editingPage ? 'Close Editor' : 'Edit Page & Links'}</span>
            </button>
          </div>

          {editingPage && (
            <form
              onSubmit={handleSavePageDraft}
              className="bg-white border border-[#D5DCE6] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#111827]">
                  Capture Page Settings
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingPage(false)}
                  aria-label="Close editor"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#6B7280] hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#4B5563]">Eyebrow Kicker</span>
                  <input
                    type="text"
                    maxLength={80}
                    value={pageDraft.eyebrow}
                    onChange={(e) => setPageDraft({ ...pageDraft, eyebrow: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#4B5563]">Button Text</span>
                  <input
                    type="text"
                    maxLength={40}
                    value={pageDraft.ctaText}
                    onChange={(e) => setPageDraft({ ...pageDraft, ctaText: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#4B5563]">Headline</span>
                <input
                  type="text"
                  maxLength={140}
                  value={pageDraft.headline}
                  onChange={(e) => setPageDraft({ ...pageDraft, headline: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#4B5563]">Subheadline</span>
                <textarea
                  rows={2}
                  maxLength={320}
                  value={pageDraft.subheadline}
                  onChange={(e) => setPageDraft({ ...pageDraft, subheadline: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none resize-none"
                />
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#4B5563]">
                    Checkout / Payment Link (optional)
                  </span>
                  <input
                    type="url"
                    maxLength={300}
                    placeholder="https://buy.stripe.com/..."
                    value={pageDraft.paymentLinkUrl}
                    onChange={(e) => setPageDraft({ ...pageDraft, paymentLinkUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#4B5563]">
                    Discovery Call / Booking Link (optional)
                  </span>
                  <input
                    type="url"
                    maxLength={300}
                    placeholder="https://cal.com/..."
                    value={pageDraft.bookingLinkUrl}
                    onChange={(e) => setPageDraft({ ...pageDraft, bookingLinkUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] cursor-pointer"
                >
                  Save Capture Page
                </button>
                <button
                  type="button"
                  onClick={() => setEditingPage(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-[#4B5563] hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Customer-Facing Landing Page Surface */}
          <section className="bg-white border border-[#E2E6EC] rounded-xl p-7 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs font-medium text-[#6B7280]">{capturePage.eyebrow}</p>
              <h2 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] leading-[1.15] font-semibold tracking-tight text-[#111827] [text-wrap:balance]">
                {capturePage.headline}
              </h2>
              <p className="text-[15px] leading-relaxed text-[#4B5563] max-w-[58ch]">
                {capturePage.subheadline}
              </p>

              <div className="pt-2 space-y-3">
                <p className="text-sm font-semibold text-[#111827]">
                  Inside: {capturePage.leadMagnetTitle}
                </p>
                <ul className="space-y-2.5">
                  {capturePage.leadMagnetBullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-[#374151]">
                      <Check className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {(safePaymentUrl || safeBookingUrl) && (
                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#ECEFF3]">
                  {safePaymentUrl && (
                    <a
                      href={safePaymentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#1E3A5F] text-xs font-medium text-[#1E3A5F] hover:bg-[#EEF2F6] whitespace-nowrap shrink-0"
                    >
                      <span>Buy Core Offer</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {safeBookingUrl && (
                    <a
                      href={safeBookingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D8DDE6] text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] whitespace-nowrap shrink-0"
                    >
                      <span>Book a Call</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-[#FAFBFC] border border-[#E2E6EC] rounded-xl p-6 space-y-4">
              {capturedSuccess ? (
                <div className="py-6 space-y-4 text-center">
                  <div className="w-10 h-10 rounded-full bg-[#ECFDF5] text-[#047857] mx-auto flex items-center justify-center">
                    <Check className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-semibold text-[#111827]">
                      Checklist Ready
                    </h3>
                    <p className="text-xs text-[#6B7280] leading-relaxed">
                      Your starter checklist downloaded automatically and the contact is saved in your Leads tab.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => downloadStarterChecklist(plan)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Again</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('leads')}
                      className="px-3.5 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] cursor-pointer"
                    >
                      View in Leads
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleCaptureSubmit} className="space-y-3.5">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-semibold text-[#111827]">
                      Download the free checklist
                    </h3>
                    <p className="text-xs text-[#6B7280]">
                      Choose email or WhatsApp to receive the starter file immediately.
                    </p>
                  </div>

                  <div className="inline-flex items-center p-1 rounded-lg bg-[#ECEFF3] w-full">
                    <button
                      type="button"
                      onClick={() => setVisitorContactType('email')}
                      className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        visitorContactType === 'email'
                          ? 'bg-white text-[#111827] shadow-sm'
                          : 'text-[#64748B]'
                      }`}
                    >
                      Email
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisitorContactType('whatsapp')}
                      className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        visitorContactType === 'whatsapp'
                          ? 'bg-white text-[#111827] shadow-sm'
                          : 'text-[#64748B]'
                      }`}
                    >
                      WhatsApp
                    </button>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#374151]">First Name</span>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={visitorName}
                      onChange={(e) => setVisitorName(e.target.value)}
                      placeholder="Alex"
                      className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#374151]">
                      {visitorContactType === 'email' ? 'Email Address' : 'WhatsApp Number'}
                    </span>
                    <input
                      type={visitorContactType === 'email' ? 'email' : 'tel'}
                      required
                      maxLength={120}
                      value={visitorContact}
                      onChange={(e) => setVisitorContact(e.target.value)}
                      placeholder={
                        visitorContactType === 'email' ? 'alex@example.com' : '+1 555 012 3456'
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#374151]">
                      What are you building? (optional)
                    </span>
                    <input
                      type="text"
                      maxLength={160}
                      value={visitorGoal}
                      onChange={(e) => setVisitorGoal(e.target.value)}
                      placeholder="e.g. Paid newsletter or consulting offer"
                      className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                    />
                  </label>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors cursor-pointer"
                  >
                    {capturePage.ctaText}
                  </button>
                </form>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: LEADS & PIPELINE */}
      {activeTab === 'leads' && (
        <div className="space-y-5">
          <form
            onSubmit={handleManualLeadSubmit}
            className="bg-white border border-[#E2E6EC] rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <label className="md:col-span-3 block space-y-1">
              <span className="text-xs font-medium text-[#4B5563]">Name</span>
              <input
                type="text"
                required
                maxLength={80}
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Jordan"
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <label className="md:col-span-3 block space-y-1">
              <span className="text-xs font-medium text-[#4B5563]">Contact</span>
              <input
                type="text"
                required
                maxLength={120}
                value={manualContact}
                onChange={(e) => setManualContact(e.target.value)}
                placeholder="Email or WhatsApp"
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <label className="md:col-span-2 block space-y-1">
              <span className="text-xs font-medium text-[#4B5563]">Channel</span>
              <select
                value={manualType}
                onChange={(e) => setManualType(e.target.value as 'email' | 'whatsapp')}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] bg-white text-sm focus:border-[#1E3A5F] focus:outline-none"
              >
                <option value="email">Email</option>
                <option value="whatsapp">WhatsApp</option>
              </select>
            </label>
            <label className="md:col-span-2 block space-y-1">
              <span className="text-xs font-medium text-[#4B5563]">Source</span>
              <input
                type="text"
                maxLength={60}
                value={manualSource}
                onChange={(e) => setManualSource(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <button
              type="submit"
              className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] h-[38px] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Lead</span>
            </button>
          </form>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                  placeholder="Search leads..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E2E6EC] bg-white text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>

              <select
                value={leadFilter}
                onChange={(e) => setLeadFilter(e.target.value as 'all' | LeadStatus)}
                aria-label="Filter leads by status"
                className="px-3 py-2 rounded-lg border border-[#E2E6EC] bg-white text-xs font-medium text-[#374151] focus:border-[#1E3A5F] focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="new">New Lead</option>
                <option value="nurturing">Nurturing</option>
                <option value="qualified">Qualified</option>
                <option value="customer">Customer</option>
              </select>
            </div>

            {leads.length > 0 && (
              <button
                type="button"
                onClick={() => exportLeadsAsCsv(leads)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            )}
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
            {filteredLeads.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-3">
                <p className="text-sm font-medium text-[#111827]">
                  {leads.length === 0 ? 'No leads captured yet' : 'No matching leads'}
                </p>
                <p className="text-xs text-[#6B7280] max-w-sm mx-auto">
                  {leads.length === 0
                    ? 'Test the Capture Page form or add a lead above to start tracking your pipeline.'
                    : 'Adjust your search or status filter.'}
                </p>
                {leads.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('capture')}
                    className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] cursor-pointer"
                  >
                    Open Capture Page
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[740px]">
                  <thead>
                    <tr className="border-b border-[#ECEFF3] bg-[#FAFBFC] text-xs font-medium text-[#6B7280]">
                      <th className="py-3 px-5">Lead</th>
                      <th className="py-3 px-4">Contact</th>
                      <th className="py-3 px-4">Source</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEFF3] text-xs">
                    {filteredLeads.map((lead) => (
                      <tr key={lead.id} className="hover:bg-[#F9FAFB]">
                        <td className="py-3.5 px-5">
                          <p className="text-sm font-medium text-[#111827]">{lead.name}</p>
                          {lead.goalNote && (
                            <p className="text-[#6B7280] mt-0.5 truncate max-w-[220px]">
                              {lead.goalNote}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-[#374151]">
                          <p>{lead.contact}</p>
                          <p className="text-[#6B7280]">{lead.contactType}</p>
                        </td>
                        <td className="py-3.5 px-4 text-[#4B5563] whitespace-nowrap">
                          {lead.source}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <select
                            aria-label={`Status for ${lead.name}`}
                            value={lead.status}
                            onChange={(e) =>
                              onUpdateLeadStatus(lead.id, e.target.value as LeadStatus)
                            }
                            className="px-2.5 py-1 rounded-md border border-[#E2E6EC] bg-white text-xs font-medium text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                          >
                            {Object.entries(LEAD_STATUS_LABEL).map(([val, label]) => (
                              <option key={val} value={val}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {firstActiveFollowUp && (
                              <button
                                type="button"
                                onClick={() =>
                                  void copyText(
                                    firstActiveFollowUp.body.replace(/\{\{name\}\}/g, lead.name),
                                    `Follow-up for ${lead.name}`
                                  )
                                }
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                                <span>Copy Follow-Up</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteLead(lead.id)}
                              aria-label={`Delete ${lead.name}`}
                              className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[#9CA3AF] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ACQUISITION CHANNELS, NURTURE SEQUENCE & FULFILLMENT */}
      {activeTab === 'acquisition' && (
        <div className="space-y-8">
          {/* AI Outreach & Post Drafter */}
          <section className="bg-white border border-[#D5DCE6] rounded-xl p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-base font-semibold text-[#111827] flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-[#1E3A5F]" />
                <span>Draft Acquisition Post or Follow-Up with JARVIS</span>
              </h2>
              <p className="text-xs text-[#6B7280]">
                Generate calm, copy-paste-ready social posts, WhatsApp check-ins, or follow-up emails tailored to your offer.
              </p>
            </div>

            <form onSubmit={handleDraftOutreach} className="flex flex-col md:flex-row gap-3">
              <select
                value={draftKind}
                onChange={(e) => setDraftKind(e.target.value as 'email' | 'whatsapp' | 'post')}
                aria-label="Draft format"
                className="px-3 py-2 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none md:w-44"
              >
                <option value="post">Social Post</option>
                <option value="email">Follow-Up Email</option>
                <option value="whatsapp">WhatsApp Message</option>
              </select>
              <input
                type="text"
                required
                maxLength={600}
                value={draftTopic}
                onChange={(e) => setDraftTopic(e.target.value)}
                placeholder="e.g. Explain how a free checklist turns readers into email leads"
                className="flex-1 px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
              <button
                type="submit"
                disabled={drafting || !draftTopic.trim()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {drafting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{drafting ? 'Drafting...' : 'Draft Copy'}</span>
              </button>
            </form>

            {draftError && (
              <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-2.5">
                {draftError}
              </p>
            )}

            {draftResult && (
              <div className="p-4 rounded-lg bg-[#FAFBFC] border border-[#E2E6EC] space-y-2.5">
                {draftResult.subject && (
                  <p className="text-xs font-semibold text-[#111827]">
                    {draftResult.subject}
                  </p>
                )}
                <p className="text-sm text-[#374151] whitespace-pre-wrap leading-relaxed">
                  {draftResult.body}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      draftResult.subject
                        ? `${draftResult.subject}\n\n${draftResult.body}`
                        : draftResult.body,
                      'Draft copy'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Draft</span>
                </button>
              </div>
            )}
          </section>

          {/* 5 Customer Acquisition Channels */}
          <section className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#111827]">
              Customer Acquisition Channels
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {channels.map((ch) => (
                <div
                  key={ch.id}
                  className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs text-[#6B7280]">
                        {ch.weeklyCadence} <span aria-hidden="true">·</span>{' '}
                        {CHANNEL_STATUS_LABEL[ch.status]}
                      </p>
                      <h3 className="font-display text-base font-semibold text-[#111827]">
                        {ch.name}
                      </h3>
                      <p className="text-xs text-[#4B5563] leading-relaxed">{ch.summary}</p>
                    </div>
                    <select
                      aria-label={`Status for ${ch.name}`}
                      value={ch.status}
                      onChange={(e) =>
                        onUpdateChannelStatus(ch.id, e.target.value as AcquisitionChannelStatus)
                      }
                      className="px-2.5 py-1.5 rounded-md border border-[#E2E6EC] bg-white text-xs font-medium text-[#111827] focus:border-[#1E3A5F] focus:outline-none shrink-0"
                    >
                      <option value="not_started">Not Started</option>
                      <option value="testing">Testing</option>
                      <option value="active">Active</option>
                    </select>
                  </div>

                  <ul className="space-y-2 pt-2 border-t border-[#ECEFF3]">
                    {ch.actions.map((act) => (
                      <li key={act.id} className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => onToggleChannelAction(ch.id, act.id)}
                          aria-label={act.done ? `Uncheck ${act.text}` : `Complete ${act.text}`}
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                            act.done
                              ? 'bg-[#047857] border-[#047857] text-white'
                              : 'border-[#CBD5E1] text-transparent hover:border-[#1E3A5F]'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <span
                          className={`text-xs leading-relaxed ${
                            act.done ? 'line-through text-[#6B7280]' : 'text-[#374151]'
                          }`}
                        >
                          {act.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* Automated Follow-Up Sequence Scripts */}
          <section className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#111827]">
              Follow-Up Sequence Scripts (Day 0–Day 30)
            </h2>
            <div className="space-y-3">
              {nurtureSteps.map((step) => (
                <div
                  key={step.id}
                  className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-xs font-mono text-[#6B7280]">
                        {step.dayLabel} <span aria-hidden="true">·</span>{' '}
                        {step.channel === 'email' ? 'Email' : 'WhatsApp'}
                      </p>
                      <h3 className="font-display text-sm font-semibold text-[#111827]">
                        {step.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <label className="inline-flex items-center gap-2 text-xs text-[#4B5563] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={step.active}
                          onChange={() => onUpdateNurtureStep(step.id, { active: !step.active })}
                          className="accent-[#1E3A5F]"
                        />
                        <span>{step.active ? 'Active' : 'Paused'}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            step.channel === 'email'
                              ? `Subject: ${step.subject}\n\n${step.body}`
                              : step.body,
                            `${step.dayLabel} script`
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#D8DDE6] text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </button>
                    </div>
                  </div>

                  {step.channel === 'email' && (
                    <input
                      type="text"
                      value={step.subject}
                      aria-label={`${step.title} subject`}
                      onChange={(e) => onUpdateNurtureStep(step.id, { subject: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-[#ECEFF3] bg-[#FAFBFC] text-xs font-medium text-[#111827] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
                    />
                  )}

                  <textarea
                    rows={3}
                    value={step.body}
                    aria-label={`${step.title} body`}
                    onChange={(e) => onUpdateNurtureStep(step.id, { body: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#ECEFF3] bg-[#FAFBFC] text-xs leading-relaxed text-[#374151] focus:bg-white focus:border-[#1E3A5F] focus:outline-none resize-y"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Post-Payment Fulfillment & Onboarding */}
          <section className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#111827]">
                  Fulfillment & Post-Payment Onboarding
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Send this welcome message right after payment completes so onboarding stays consistent.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyText(fulfillment.welcomeMessage, 'Welcome message')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#D8DDE6] text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
            </div>

            <textarea
              rows={3}
              value={fulfillment.welcomeMessage}
              onChange={(e) => onUpdateFulfillmentMessage(e.target.value)}
              aria-label="Welcome onboarding message"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E6EC] bg-[#FAFBFC] text-xs leading-relaxed text-[#374151] focus:bg-white focus:border-[#1E3A5F] focus:outline-none resize-y"
            />

            <ul className="divide-y divide-[#ECEFF3]">
              {fulfillment.steps.map((step) => (
                <li key={step.id} className="py-2.5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleFulfillmentStep(step.id)}
                    aria-label={step.done ? `Uncheck ${step.text}` : `Complete ${step.text}`}
                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                      step.done
                        ? 'bg-[#047857] border-[#047857] text-white'
                        : 'border-[#CBD5E1] text-transparent hover:border-[#1E3A5F]'
                    }`}
                  >
                    <Check className="w-3 h-3" />
                  </button>
                  <span
                    className={`text-xs ${
                      step.done ? 'line-through text-[#6B7280]' : 'text-[#374151]'
                    }`}
                  >
                    {step.text}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
