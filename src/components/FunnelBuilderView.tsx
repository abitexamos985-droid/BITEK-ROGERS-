import { useState, useMemo } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Monitor,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type {
  BookingRecord,
  BookingStatus,
  FunnelBlock,
  FunnelBlockType,
  FunnelBuilderState,
  LeadRecord,
  LeadStatus,
  SurveyResponseRecord,
} from '../types';
import {
  FUNNEL_TEMPLATES,
  cloneTemplatePages,
  exportFunnelPageAsHtml,
} from '../lib/funnelTemplates';
import { isSafeHttpUrl } from '../lib/storage';
import { FunnelLivePreview } from './FunnelLivePreview';

type BuilderTab = 'editor' | 'survey_calendar' | 'pipeline';

interface FunnelBuilderViewProps {
  builder: FunnelBuilderState;
  leads: LeadRecord[];
  onUpdateBuilder: (updater: (prev: FunnelBuilderState) => FunnelBuilderState) => void;
  onAddLead: (lead: Omit<LeadRecord, 'id' | 'createdAt'>) => void;
  onUpdateLeadStatus: (id: string, status: LeadStatus) => void;
  onDeleteLead: (id: string) => void;
}

const BLOCK_TYPE_LABELS: Record<FunnelBlockType, string> = {
  hero: 'Hero',
  benefits: 'Benefits',
  form: 'Lead Form',
  survey: 'Survey',
  calendar: 'Calendar',
  offer: 'Offer & Price',
  faq: 'FAQ',
};

const PIPELINE_COLUMNS: Array<{ id: LeadStatus; label: string; triggerNote: string }> = [
  { id: 'new', label: 'New Lead', triggerNote: 'Send instant checklist / welcome email' },
  { id: 'nurturing', label: 'Nurturing', triggerNote: 'Run Day 1–Day 5 follow-up templates' },
  { id: 'qualified', label: 'Qualified', triggerNote: 'Survey completed or call booked' },
  { id: 'customer', label: 'Customer', triggerNote: 'Send onboarding & Day-30 check-in' },
];

const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  scheduled: 'Scheduled',
  confirmed: 'Confirmed',
  completed: 'Completed',
  no_show: 'No Show',
};

function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 7)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

function makeDefaultBlock(type: FunnelBlockType): FunnelBlock {
  const base = {
    id: uid('blk'),
    type,
    visible: true,
    eyebrow: '',
    headline: '',
    subheadline: '',
    ctaText: '',
    ctaUrl: '',
    priceLabel: '',
    items: [],
  };
  switch (type) {
    case 'hero':
      return {
        ...base,
        eyebrow: 'Featured Offer',
        headline: 'A clear headline explaining your core result',
        subheadline: 'Describe who this is for and how quickly they can get started.',
        ctaText: 'Get Started',
      };
    case 'benefits':
      return {
        ...base,
        eyebrow: 'Why It Works',
        headline: 'Three concrete outcomes',
        items: [
          { id: uid('it'), title: 'Fast Setup', detail: 'Launch without complicated tooling.' },
          { id: uid('it'), title: 'Clear Follow-Up', detail: 'Every lead enters one organized pipeline.' },
          { id: uid('it'), title: 'Repeatable Loop', detail: 'Reuse templates across future offers.' },
        ],
      };
    case 'form':
      return {
        ...base,
        eyebrow: 'Free Resource',
        headline: 'Get instant access',
        subheadline: 'Leave your name and email or WhatsApp below.',
        ctaText: 'Send It to Me',
      };
    case 'survey':
      return {
        ...base,
        eyebrow: 'Quick Fit Check',
        headline: 'Tell us about your project',
        subheadline: 'Answer a few short questions to personalize your next step.',
        ctaText: 'Submit Answers',
      };
    case 'calendar':
      return {
        ...base,
        eyebrow: 'Online Booking',
        headline: 'Book a quick call',
        subheadline: 'Select an available day and time slot below.',
        ctaText: 'Confirm Booking',
      };
    case 'offer':
      return {
        ...base,
        eyebrow: 'Core Plan',
        headline: 'Full Funnel & Automation Workspace',
        subheadline: 'Everything needed to capture, qualify, and follow up.',
        ctaText: 'Go to Checkout',
        priceLabel: '$49 / month',
        items: [
          { id: uid('it'), title: 'Complete page templates', detail: 'Edit and export clean HTML.' },
          { id: uid('it'), title: 'Pipeline & reminders', detail: 'Stay on top of warm leads.' },
        ],
      };
    case 'faq':
      return {
        ...base,
        eyebrow: 'Questions',
        headline: 'Frequently Asked Questions',
        items: [
          {
            id: uid('it'),
            title: 'How do I connect my own domain?',
            detail: 'Click Export HTML and upload the file to your web host or domain provider.',
          },
        ],
      };
  }
}

export function FunnelBuilderView({
  builder,
  leads,
  onUpdateBuilder,
  onAddLead,
  onUpdateLeadStatus,
  onDeleteLead,
}: FunnelBuilderViewProps) {
  const [activeTab, setActiveTab] = useState<BuilderTab>('editor');
  const [selectedPageIdx, setSelectedPageIdx] = useState(0);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    builder.pages[0]?.blocks[0]?.id ?? null
  );
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [notice, setNotice] = useState('');

  // Quick-add form states
  const [newPageName, setNewPageName] = useState('');
  const [newQuestionPrompt, setNewQuestionPrompt] = useState('');
  const [newQuestionOptions, setNewQuestionOptions] = useState('');
  const [newTimeSlot, setNewTimeSlot] = useState('');
  const [quickLeadName, setQuickLeadName] = useState('');
  const [quickLeadContact, setQuickLeadContact] = useState('');

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? '' : prev));
    }, 3200);
  };

  const safePageIdx = Math.min(selectedPageIdx, Math.max(0, builder.pages.length - 1));
  const activePage = builder.pages[safePageIdx];
  const selectedBlock =
    activePage?.blocks.find((b) => b.id === selectedBlockId) ?? activePage?.blocks[0] ?? null;

  const domainTrimmed = builder.customDomain.trim();
  const domainHasSpaces = /\s/.test(domainTrimmed);
  const domainValid = !domainTrimmed || isSafeHttpUrl(domainTrimmed);
  const suggestedDomainUrl = useMemo(() => {
    if (!domainTrimmed || domainValid) return '';
    const stripped = domainTrimmed.replace(/\s+/g, '');
    if (/^https?:\/\//i.test(stripped)) {
      return isSafeHttpUrl(stripped) ? stripped.replace(/^http:\/\//i, 'https://') : '';
    }
    const candidate = `https://${stripped}`;
    return isSafeHttpUrl(candidate) ? candidate : '';
  }, [domainTrimmed, domainValid]);

  const mutateActivePage = (fn: (page: FunnelBuilderState['pages'][number]) => FunnelBuilderState['pages'][number]) => {
    if (!activePage) return;
    onUpdateBuilder((prev) => ({
      ...prev,
      pages: prev.pages.map((p, idx) => (idx === safePageIdx ? fn(p) : p)),
    }));
  };

  const handleApplyTemplate = (templateId: string) => {
    const preset = FUNNEL_TEMPLATES.find((t) => t.id === templateId);
    if (!preset) return;
    const cloned = cloneTemplatePages(preset);
    onUpdateBuilder((prev) => ({
      ...prev,
      activeTemplateId: preset.id,
      pages: cloned,
    }));
    setSelectedPageIdx(0);
    setSelectedBlockId(cloned[0]?.blocks[0]?.id ?? null);
    flashNotice(`Loaded "${preset.name}" template.`);
  };

  const handleAddPage = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newPageName.trim();
    if (!name) return;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'step';
    const newPage = {
      id: uid('pg'),
      name,
      slug,
      blocks: [makeDefaultBlock('hero')],
    };
    const nextIdx = builder.pages.length;
    onUpdateBuilder((prev) => ({ ...prev, pages: [...prev.pages, newPage] }));
    setNewPageName('');
    setSelectedPageIdx(nextIdx);
    setSelectedBlockId(newPage.blocks[0].id);
    flashNotice(`Added step "${name}".`);
  };

  const handleDeletePage = (idx: number) => {
    if (builder.pages.length <= 1) return;
    onUpdateBuilder((prev) => ({
      ...prev,
      pages: prev.pages.filter((_, i) => i !== idx),
    }));
    const nextIdx = Math.max(0, idx - 1);
    setSelectedPageIdx(nextIdx);
    setSelectedBlockId(builder.pages[nextIdx]?.blocks[0]?.id ?? null);
  };

  const handleAddBlock = (type: FunnelBlockType) => {
    const blk = makeDefaultBlock(type);
    mutateActivePage((p) => ({ ...p, blocks: [...p.blocks, blk] }));
    setSelectedBlockId(blk.id);
    flashNotice(`Added ${BLOCK_TYPE_LABELS[type]} block.`);
  };

  const handleMoveBlock = (blockId: string, dir: -1 | 1) => {
    mutateActivePage((p) => {
      const idx = p.blocks.findIndex((b) => b.id === blockId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= p.blocks.length) return p;
      const copy = [...p.blocks];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...p, blocks: copy };
    });
  };

  const handleUpdateBlock = (blockId: string, patch: Partial<FunnelBlock>) => {
    mutateActivePage((p) => ({
      ...p,
      blocks: p.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
    }));
  };

  const handleDeleteBlock = (blockId: string) => {
    mutateActivePage((p) => ({
      ...p,
      blocks: p.blocks.filter((b) => b.id !== blockId),
    }));
    if (selectedBlockId === blockId) setSelectedBlockId(null);
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = newQuestionPrompt.trim();
    const options = newQuestionOptions
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!prompt || options.length === 0) return;
    onUpdateBuilder((prev) => ({
      ...prev,
      surveyQuestions: [
        ...prev.surveyQuestions,
        { id: uid('sq'), prompt, options },
      ],
    }));
    setNewQuestionPrompt('');
    setNewQuestionOptions('');
    flashNotice('Survey question added.');
  };

  const handleAddTimeSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const slot = newTimeSlot.trim();
    if (!slot || builder.calendar.timeSlots.includes(slot)) return;
    onUpdateBuilder((prev) => ({
      ...prev,
      calendar: { ...prev.calendar, timeSlots: [...prev.calendar.timeSlots, slot] },
    }));
    setNewTimeSlot('');
  };

  const handleQuickLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickLeadName.trim() || !quickLeadContact.trim()) return;
    onAddLead({
      name: quickLeadName.trim(),
      contact: quickLeadContact.trim(),
      contactType: quickLeadContact.includes('@') ? 'email' : 'whatsapp',
      source: 'Pipeline Board',
      goalNote: '',
      status: 'new',
    });
    setQuickLeadName('');
    setQuickLeadContact('');
    flashNotice('Lead added to New Lead column.');
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flashNotice(`${label} copied.`);
    } catch {
      flashNotice('Clipboard access blocked — select and copy manually.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold text-[#111827] tracking-tight">
            Funnel Builder
          </h1>
          <p className="text-sm text-[#6B7280] max-w-[68ch]">
            Assemble multi-step landing pages, qualifying surveys, appointment booking calendars, and pipeline follow-ups — ready to export as clean HTML for your own domain.
          </p>
        </div>
        {activePage && (
          <button
            type="button"
            onClick={() => {
              exportFunnelPageAsHtml(activePage, builder.funnelName);
              flashNotice(`Exported "${activePage.slug}.html".`);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <Download className="w-4 h-4" />
            <span>Export HTML</span>
          </button>
        )}
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label="Funnel builder sections"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#ECEFF3]"
      >
        {(
          [
            { id: 'editor', label: 'Pages & Editor' },
            {
              id: 'survey_calendar',
              label: `Survey & Calendar (${builder.bookings.length})`,
            },
            { id: 'pipeline', label: `Pipeline Board (${leads.length})` },
          ] as Array<{ id: BuilderTab; label: string }>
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

      {/* TAB 1: PAGES & EDITOR */}
      {activeTab === 'editor' && activePage && (
        <div className="space-y-5">
          {/* Template & Custom Domain Row */}
          <div className="bg-white border border-[#E2E6EC] rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-2">
              <p className="text-xs font-medium text-[#4B5563]">Starter Funnel Templates</p>
              <div className="flex flex-wrap gap-2">
                {FUNNEL_TEMPLATES.map((tpl) => {
                  const active = builder.activeTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleApplyTemplate(tpl.id)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors text-left cursor-pointer ${
                        active
                          ? 'bg-[#EEF2F6] border-[#1E3A5F] text-[#1E3A5F]'
                          : 'bg-white border-[#E2E6EC] text-[#374151] hover:border-[#94A3B8]'
                      }`}
                    >
                      {tpl.name}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[#6B7280]">
                {FUNNEL_TEMPLATES.find((t) => t.id === builder.activeTemplateId)?.summary}
              </p>
            </div>

            <div className="lg:col-span-5 space-y-1.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4B5563]">
                  Target Funnel Domain URL (optional)
                </span>
                <input
                  type="text"
                  value={builder.customDomain}
                  onChange={(e) =>
                    onUpdateBuilder((prev) => ({ ...prev, customDomain: e.target.value }))
                  }
                  placeholder="https://apexfunnel.com"
                  className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none ${
                    domainValid
                      ? 'border-[#D1D5DB] focus:border-[#1E3A5F]'
                      : 'border-[#DC2626] focus:border-[#DC2626]'
                  }`}
                />
              </label>
              {!domainValid && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#B91C1C]">
                  <span>
                    {domainHasSpaces
                      ? 'Remove spaces and use a valid https:// URL.'
                      : 'Enter a valid http:// or https:// URL.'}
                  </span>
                  {suggestedDomainUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateBuilder((prev) => ({
                          ...prev,
                          customDomain: suggestedDomainUrl,
                        }))
                      }
                      className="font-medium underline text-[#1E3A5F] cursor-pointer"
                    >
                      Use {suggestedDomainUrl}
                    </button>
                  )}
                </div>
              )}
              {domainValid && (
                <p className="text-xs text-[#6B7280]">
                  Export the HTML pages below and upload them to your host to go live on this domain.
                </p>
              )}
            </div>
          </div>

          {/* Multi-Step Funnel Flow Bar */}
          <div className="bg-white border border-[#E2E6EC] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {builder.pages.map((p, idx) => (
                <div key={p.id} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPageIdx(idx);
                      setSelectedBlockId(p.blocks[0]?.id ?? null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      idx === safePageIdx
                        ? 'bg-[#1E3A5F] text-white'
                        : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                    }`}
                  >
                    <span className="font-mono mr-1.5 tabular-nums">{idx + 1}.</span>
                    {p.name}
                  </button>
                  {builder.pages.length > 1 && idx === safePageIdx && (
                    <button
                      type="button"
                      onClick={() => handleDeletePage(idx)}
                      aria-label={`Remove step ${p.name}`}
                      className="ml-1 p-1 rounded text-[#6B7280] hover:text-[#DC2626] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleAddPage} className="flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={newPageName}
                onChange={(e) => setNewPageName(e.target.value)}
                placeholder="New step name"
                maxLength={40}
                className="w-36 px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] text-xs focus:border-[#1E3A5F] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D1D5DB] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Step</span>
              </button>
            </form>
          </div>

          {/* Split Visual Builder */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Left Rail: Sections + Inspector */}
            <div className="xl:col-span-5 space-y-4">
              <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-semibold text-[#111827]">
                    Page Sections
                  </h2>
                  <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                    /{activePage.slug}
                  </span>
                </div>

                <div className="divide-y divide-[#ECEFF3]">
                  {activePage.blocks.map((blk, idx) => {
                    const selected = selectedBlock?.id === blk.id;
                    return (
                      <div
                        key={blk.id}
                        className={`py-2.5 flex items-center justify-between gap-2 ${
                          selected ? 'bg-[#F8FAFC] -mx-2 px-2 rounded-lg' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedBlockId(blk.id)}
                          className="text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <p
                            className={`text-xs font-medium truncate ${
                              selected ? 'text-[#1E3A5F]' : 'text-[#111827]'
                            }`}
                          >
                            {BLOCK_TYPE_LABELS[blk.type]}
                            {!blk.visible ? ' (Hidden)' : ''}
                          </p>
                          <p className="text-xs text-[#6B7280] truncate">{blk.headline || 'Untitled'}</p>
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveBlock(blk.id, -1)}
                            aria-label="Move section up"
                            className="p-1.5 rounded text-[#6B7280] hover:bg-[#ECEFF3] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activePage.blocks.length - 1}
                            onClick={() => handleMoveBlock(blk.id, 1)}
                            aria-label="Move section down"
                            className="p-1.5 rounded text-[#6B7280] hover:bg-[#ECEFF3] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateBlock(blk.id, { visible: !blk.visible })}
                            aria-label={blk.visible ? 'Hide section' : 'Show section'}
                            className="p-1.5 rounded text-[#6B7280] hover:bg-[#ECEFF3] cursor-pointer"
                          >
                            {blk.visible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBlock(blk.id)}
                            aria-label="Delete section"
                            className="p-1.5 rounded text-[#6B7280] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-[#ECEFF3] space-y-2">
                  <p className="text-xs font-medium text-[#4B5563]">Add Section</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(BLOCK_TYPE_LABELS) as FunnelBlockType[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handleAddBlock(t)}
                        className="px-2.5 py-1 rounded-md border border-[#E2E6EC] bg-[#FAFBFC] text-xs font-medium text-[#374151] hover:border-[#1E3A5F] hover:text-[#1E3A5F] transition-colors cursor-pointer"
                      >
                        + {BLOCK_TYPE_LABELS[t]}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {selectedBlock && (
                <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-3">
                  <h2 className="font-display text-sm font-semibold text-[#111827]">
                    Edit {BLOCK_TYPE_LABELS[selectedBlock.type]} Content
                  </h2>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#4B5563]">Label / Eyebrow</span>
                    <input
                      type="text"
                      value={selectedBlock.eyebrow}
                      onChange={(e) =>
                        handleUpdateBlock(selectedBlock.id, { eyebrow: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#4B5563]">Headline</span>
                    <input
                      type="text"
                      value={selectedBlock.headline}
                      onChange={(e) =>
                        handleUpdateBlock(selectedBlock.id, { headline: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#4B5563]">Description</span>
                    <textarea
                      rows={2}
                      value={selectedBlock.subheadline}
                      onChange={(e) =>
                        handleUpdateBlock(selectedBlock.id, { subheadline: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none resize-y"
                    />
                  </label>

                  {selectedBlock.type === 'offer' && (
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#4B5563]">Price Label</span>
                      <input
                        type="text"
                        value={selectedBlock.priceLabel}
                        onChange={(e) =>
                          handleUpdateBlock(selectedBlock.id, { priceLabel: e.target.value })
                        }
                        placeholder="$49 / month"
                        className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm font-mono focus:border-[#1E3A5F] focus:outline-none"
                      />
                    </label>
                  )}

                  {['hero', 'form', 'survey', 'calendar', 'offer'].includes(selectedBlock.type) && (
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#4B5563]">Button Label</span>
                      <input
                        type="text"
                        value={selectedBlock.ctaText}
                        onChange={(e) =>
                          handleUpdateBlock(selectedBlock.id, { ctaText: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                      />
                    </label>
                  )}

                  {['hero', 'offer'].includes(selectedBlock.type) && (
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#4B5563]">
                        External Link / Checkout URL (optional)
                      </span>
                      <input
                        type="text"
                        value={selectedBlock.ctaUrl}
                        onChange={(e) =>
                          handleUpdateBlock(selectedBlock.id, { ctaUrl: e.target.value })
                        }
                        placeholder="https://checkout.example.com"
                        className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none ${
                          !selectedBlock.ctaUrl.trim() || isSafeHttpUrl(selectedBlock.ctaUrl)
                            ? 'border-[#D1D5DB] focus:border-[#1E3A5F]'
                            : 'border-[#DC2626]'
                        }`}
                      />
                      {selectedBlock.ctaUrl.trim() && !isSafeHttpUrl(selectedBlock.ctaUrl) && (
                        <p className="text-xs text-[#B91C1C]">
                          Enter a valid http:// or https:// URL without spaces.
                        </p>
                      )}
                    </label>
                  )}

                  {['benefits', 'offer', 'faq'].includes(selectedBlock.type) && (
                    <div className="pt-2 border-t border-[#ECEFF3] space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#4B5563]">Items</span>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateBlock(selectedBlock.id, {
                              items: [
                                ...selectedBlock.items,
                                { id: uid('it'), title: 'New item', detail: 'Add short detail' },
                              ],
                            })
                          }
                          className="text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
                        >
                          + Add Item
                        </button>
                      </div>
                      {selectedBlock.items.map((item) => (
                        <div key={item.id} className="grid grid-cols-1 gap-1.5 pb-2 border-b border-[#F3F4F6] last:border-0">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) =>
                                handleUpdateBlock(selectedBlock.id, {
                                  items: selectedBlock.items.map((it) =>
                                    it.id === item.id ? { ...it, title: e.target.value } : it
                                  ),
                                })
                              }
                              className="flex-1 px-2.5 py-1.5 rounded-md border border-[#D1D5DB] text-xs focus:border-[#1E3A5F] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateBlock(selectedBlock.id, {
                                  items: selectedBlock.items.filter((it) => it.id !== item.id),
                                })
                              }
                              aria-label="Remove item"
                              className="p-1 text-[#6B7280] hover:text-[#DC2626] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={item.detail}
                            onChange={(e) =>
                              handleUpdateBlock(selectedBlock.id, {
                                items: selectedBlock.items.map((it) =>
                                  it.id === item.id ? { ...it, detail: e.target.value } : it
                                ),
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-md border border-[#D1D5DB] text-xs text-[#4B5563] focus:border-[#1E3A5F] focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* Right Canvas: Live Interactive Preview */}
            <div className="xl:col-span-7 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-medium text-[#4B5563]">
                  Live Interactive Preview — click any block to edit or test forms live
                </p>
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#ECEFF3] shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewport('desktop')}
                    aria-label="Desktop preview"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      viewport === 'desktop'
                        ? 'bg-white text-[#111827] shadow-sm'
                        : 'text-[#64748B]'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Desktop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewport('mobile')}
                    aria-label="Mobile preview"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      viewport === 'mobile'
                        ? 'bg-white text-[#111827] shadow-sm'
                        : 'text-[#64748B]'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Mobile</span>
                  </button>
                </div>
              </div>

              <FunnelLivePreview
                page={activePage}
                viewport={viewport}
                surveyQuestions={builder.surveyQuestions}
                calendar={builder.calendar}
                selectedBlockId={selectedBlock?.id ?? null}
                onSelectBlock={(id) => setSelectedBlockId(id)}
                onCaptureLead={onAddLead}
                onSubmitSurvey={(resp: Omit<SurveyResponseRecord, 'id' | 'submittedAt'>) => {
                  onUpdateBuilder((prev) => ({
                    ...prev,
                    surveyResponses: [
                      {
                        ...resp,
                        id: uid('resp'),
                        submittedAt: new Date().toISOString().slice(0, 10),
                      },
                      ...prev.surveyResponses,
                    ],
                  }));
                }}
                onBookSlot={(booking: Omit<BookingRecord, 'id' | 'createdAt' | 'status'>) => {
                  onUpdateBuilder((prev) => ({
                    ...prev,
                    bookings: [
                      {
                        ...booking,
                        id: uid('bk'),
                        status: 'scheduled',
                        createdAt: new Date().toISOString().slice(0, 10),
                      },
                      ...prev.bookings,
                    ],
                  }));
                }}
                onNextStep={
                  safePageIdx < builder.pages.length - 1
                    ? () => {
                        const next = safePageIdx + 1;
                        setSelectedPageIdx(next);
                        setSelectedBlockId(builder.pages[next]?.blocks[0]?.id ?? null);
                      }
                    : undefined
                }
                onNotify={flashNotice}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SURVEY & CALENDAR */}
      {activeTab === 'survey_calendar' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Survey Questions */}
            <section className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#111827]">
                  Qualifying Survey Questions
                </h2>
                <p className="text-xs text-[#6B7280] mt-1">
                  Displayed inside any Survey block on your funnel pages.
                </p>
              </div>

              <div className="divide-y divide-[#ECEFF3]">
                {builder.surveyQuestions.map((q, idx) => (
                  <div key={q.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-medium text-[#111827]">
                        <span className="font-mono text-xs text-[#6B7280] mr-1.5">
                          Q{idx + 1}.
                        </span>
                        {q.prompt}
                      </p>
                      <p className="text-xs text-[#6B7280]">{q.options.join(' · ')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateBuilder((prev) => ({
                          ...prev,
                          surveyQuestions: prev.surveyQuestions.filter((it) => it.id !== q.id),
                        }))
                      }
                      aria-label="Remove question"
                      className="p-1.5 text-[#6B7280] hover:text-[#DC2626] shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddQuestion} className="pt-3 border-t border-[#ECEFF3] space-y-2.5">
                <input
                  type="text"
                  value={newQuestionPrompt}
                  onChange={(e) => setNewQuestionPrompt(e.target.value)}
                  placeholder="New question prompt"
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
                <input
                  type="text"
                  value={newQuestionOptions}
                  onChange={(e) => setNewQuestionOptions(e.target.value)}
                  placeholder="Comma-separated choices (e.g. Solo, Small Team, Agency)"
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] cursor-pointer"
                >
                  Add Question
                </button>
              </form>

              {builder.surveyResponses.length > 0 && (
                <div className="pt-4 border-t border-[#ECEFF3] space-y-2.5">
                  <p className="text-xs font-medium text-[#4B5563]">
                    Submitted Responses ({builder.surveyResponses.length})
                  </p>
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {builder.surveyResponses.map((r) => (
                      <div key={r.id} className="p-3 rounded-lg bg-[#F7F8FA] text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#111827]">{r.leadName}</span>
                          <span className="font-mono text-[#6B7280] tabular-nums">
                            {r.submittedAt}
                          </span>
                        </div>
                        <p className="text-[#4B5563]">{r.contact}</p>
                        <p className="text-[#6B7280]">
                          {r.answers.map((a) => a.answer).join(' · ')}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Booking Calendar Settings */}
            <section className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#111827]">
                  Calendar Availability
                </h2>
                <p className="text-xs text-[#6B7280] mt-1">
                  Configure the session title, duration, and bookable time slots shown on your funnel pages.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-medium text-[#4B5563]">Session Title</span>
                  <input
                    type="text"
                    value={builder.calendar.title}
                    onChange={(e) =>
                      onUpdateBuilder((prev) => ({
                        ...prev,
                        calendar: { ...prev.calendar, title: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#4B5563]">Duration (min)</span>
                  <input
                    type="number"
                    min={10}
                    max={120}
                    step={5}
                    value={builder.calendar.durationMinutes}
                    onChange={(e) =>
                      onUpdateBuilder((prev) => ({
                        ...prev,
                        calendar: {
                          ...prev.calendar,
                          durationMinutes: Math.max(10, Number(e.target.value) || 20),
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm font-mono tabular-nums focus:border-[#1E3A5F] focus:outline-none"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#4B5563]">Available Time Slots</p>
                <div className="flex flex-wrap gap-2">
                  {builder.calendar.timeSlots.map((slot) => (
                    <span
                      key={slot}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F3F4F6] text-xs font-mono tabular-nums text-[#111827]"
                    >
                      {slot}
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateBuilder((prev) => ({
                            ...prev,
                            calendar: {
                              ...prev.calendar,
                              timeSlots: prev.calendar.timeSlots.filter((s) => s !== slot),
                            },
                          }))
                        }
                        aria-label={`Remove ${slot}`}
                        className="text-[#6B7280] hover:text-[#DC2626] cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <form onSubmit={handleAddTimeSlot} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newTimeSlot}
                    onChange={(e) => setNewTimeSlot(e.target.value)}
                    placeholder="e.g. 05:30 PM"
                    className="w-36 px-3 py-1.5 rounded-lg border border-[#D1D5DB] text-xs focus:border-[#1E3A5F] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg border border-[#D1D5DB] text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] cursor-pointer"
                  >
                    Add Slot
                  </button>
                </form>
              </div>
            </section>
          </div>

          {/* Booked Appointments Table */}
          <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#ECEFF3] flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-[#111827]">
                Booked Appointments
              </h2>
              <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                {builder.bookings.length} total
              </span>
            </div>
            {builder.bookings.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm text-[#4B5563]">No appointments booked yet.</p>
                <p className="text-xs text-[#6B7280]">
                  Test a booking inside the Calendar block in Pages & Editor to see it appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAFBFC] border-b border-[#ECEFF3] text-xs text-[#6B7280]">
                    <tr>
                      <th className="px-6 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Contact</th>
                      <th className="px-4 py-3 font-medium">Day / Time</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-6 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEFF3]">
                    {builder.bookings.map((bk) => (
                      <tr key={bk.id} className="hover:bg-[#FAFBFC]">
                        <td className="px-6 py-3 font-medium text-[#111827]">{bk.leadName}</td>
                        <td className="px-4 py-3 text-[#4B5563]">{bk.contact}</td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#374151]">
                          {bk.day} · {bk.timeSlot}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={bk.status}
                            onChange={(e) =>
                              onUpdateBuilder((prev) => ({
                                ...prev,
                                bookings: prev.bookings.map((item) =>
                                  item.id === bk.id
                                    ? { ...item, status: e.target.value as BookingStatus }
                                    : item
                                ),
                              }))
                            }
                            className="px-2 py-1 rounded-md border border-[#D1D5DB] text-xs bg-white focus:border-[#1E3A5F] focus:outline-none"
                          >
                            {(Object.keys(BOOKING_STATUS_LABELS) as BookingStatus[]).map((st) => (
                              <option key={st} value={st}>
                                {BOOKING_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-6 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateBuilder((prev) => ({
                                ...prev,
                                bookings: prev.bookings.filter((item) => item.id !== bk.id),
                              }))
                            }
                            aria-label="Delete booking"
                            className="p-1.5 text-[#6B7280] hover:text-[#DC2626] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Automated Reminder & No-Show Templates */}
          <section className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#111827]">
                Reminder & No-Show Follow-Up Templates
              </h2>
              <p className="text-xs text-[#6B7280] mt-1">
                Ready-to-paste Email, SMS, and WhatsApp scripts triggered by funnel events. Connect them in your email/SMS tool for unattended delivery.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {builder.reminders.map((rem) => (
                <div
                  key={rem.id}
                  className="rounded-lg border border-[#E2E6EC] p-4 space-y-2.5 bg-[#FAFBFC]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#111827] truncate">
                        {rem.triggerLabel}
                      </p>
                      <p className="text-xs text-[#6B7280]">
                        {rem.channel === 'sms' ? 'SMS' : rem.channel === 'whatsapp' ? 'WhatsApp' : 'Email'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(rem.body, rem.triggerLabel)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#D1D5DB] bg-white text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] cursor-pointer shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={rem.body}
                    onChange={(e) =>
                      onUpdateBuilder((prev) => ({
                        ...prev,
                        reminders: prev.reminders.map((item) =>
                          item.id === rem.id ? { ...item, body: e.target.value } : item
                        ),
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-md border border-[#D1D5DB] bg-white text-xs text-[#374151] focus:border-[#1E3A5F] focus:outline-none resize-y"
                  />
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: PIPELINE BOARD */}
      {activeTab === 'pipeline' && (
        <div className="space-y-5">
          <form
            onSubmit={handleQuickLead}
            className="bg-white border border-[#E2E6EC] rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <input
              type="text"
              value={quickLeadName}
              onChange={(e) => setQuickLeadName(e.target.value)}
              placeholder="Lead name"
              className="flex-1 px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
            />
            <input
              type="text"
              value={quickLeadContact}
              onChange={(e) => setQuickLeadContact(e.target.value)}
              placeholder="Email or WhatsApp"
              className="flex-1 px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Add to Pipeline
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
            {PIPELINE_COLUMNS.map((col) => {
              const colLeads = leads.filter((l) => l.status === col.id);
              return (
                <section
                  key={col.id}
                  className="bg-[#F1F3F6] border border-[#E2E6EC] rounded-xl p-3.5 space-y-3"
                >
                  <div className="space-y-0.5 px-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm font-semibold text-[#111827]">
                        {col.label}
                      </h2>
                      <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                        {colLeads.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6B7280]">{col.triggerNote}</p>
                  </div>

                  {colLeads.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[#CBD5E1] p-4 text-center">
                      <p className="text-xs text-[#6B7280]">No leads in this stage.</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {colLeads.map((lead) => (
                        <div
                          key={lead.id}
                          className="bg-white border border-[#E2E6EC] rounded-lg p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#111827] truncate">
                                {lead.name}
                              </p>
                              <p className="text-xs text-[#4B5563] truncate">{lead.contact}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onDeleteLead(lead.id)}
                              aria-label={`Delete ${lead.name}`}
                              className="p-1 text-[#9CA3AF] hover:text-[#DC2626] shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {lead.source && (
                            <p className="text-[11px] text-[#6B7280] truncate">{lead.source}</p>
                          )}
                          <select
                            aria-label={`Stage for ${lead.name}`}
                            value={lead.status}
                            onChange={(e) =>
                              onUpdateLeadStatus(lead.id, e.target.value as LeadStatus)
                            }
                            className="w-full px-2 py-1 rounded-md border border-[#D1D5DB] text-xs bg-white focus:border-[#1E3A5F] focus:outline-none"
                          >
                            {PIPELINE_COLUMNS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
