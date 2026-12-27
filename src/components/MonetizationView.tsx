import { useState, useMemo } from 'react';
import {
  Wand2,
  Loader2,
  Plus,
  Trash2,
  ArrowRight,
  X,
  Pencil,
  Check,
} from 'lucide-react';
import type {
  AutomationStatus,
  FunnelDraftResponse,
  FunnelStage,
  FunnelStageStatus,
  MonetizationPlan,
  MonetizationStrategy,
  Owner,
  PricingTier,
  StripePaymentRecord,
  WorkflowAutomation,
} from '../types';
import { FulfillmentPipelinePanel } from './FulfillmentPipelinePanel';
import { AutomationTriggersPanel } from './AutomationTriggersPanel';
import { EmailAndGatewaySetupPanel } from './EmailAndGatewaySetupPanel';
import { MobileMoneyPayoutPanel } from './MobileMoneyPayoutPanel';
import { UsdUgxConverter } from './UsdUgxConverter';

interface MonetizationViewProps {
  monetization: MonetizationPlan;
  selectedModel: string;
  onUpdateStrategy: (strategy: MonetizationStrategy) => void;
  onUpdateStage: (stageId: string, patch: Partial<FunnelStage>) => void;
  onUpdateTier: (tierId: string, patch: Partial<PricingTier>) => void;
  onAddAutomation: (automation: Omit<WorkflowAutomation, 'id'>) => void;
  onUpdateAutomationStatus: (id: string, status: AutomationStatus) => void;
  onDeleteAutomation: (id: string) => void;
  onApplyDraft: (draft: FunnelDraftResponse) => void;
  onCreateTaskFromItem: (title: string, description: string, owner: Owner) => void;
  customerEmails?: string[];
  onPaymentsSynced?: (payments: StripePaymentRecord[]) => void;
}

const STAGE_STATUS_OPTIONS: Array<{ value: FunnelStageStatus; label: string }> = [
  { value: 'planned', label: 'Planned' },
  { value: 'building', label: 'Building' },
  { value: 'live', label: 'Live' },
];

const AUTO_STATUS_FILTERS: Array<{ value: 'all' | AutomationStatus; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'planned', label: 'Planned' },
  { value: 'paused', label: 'Paused' },
];

function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(n));
}

function formatCurrency(n: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.round(n));
}

export function MonetizationView({
  monetization,
  selectedModel,
  onUpdateStrategy,
  onUpdateStage,
  onUpdateTier,
  onAddAutomation,
  onUpdateAutomationStatus,
  onDeleteAutomation,
  onApplyDraft,
  onCreateTaskFromItem,
  customerEmails,
  onPaymentsSynced,
}: MonetizationViewProps) {
  const { strategy, stages, tiers, automations } = monetization;

  const [editingStrategy, setEditingStrategy] = useState(false);
  const [strategyDraft, setStrategyDraft] = useState<MonetizationStrategy>(strategy);

  const [drafterOpen, setDrafterOpen] = useState(false);
  const [offerInput, setOfferInput] = useState('');
  const [audienceInput, setAudienceInput] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [generatedDraft, setGeneratedDraft] = useState<FunnelDraftResponse | null>(null);

  const [autoFilter, setAutoFilter] = useState<'all' | AutomationStatus>('all');
  const [autoName, setAutoName] = useState('');
  const [autoTrigger, setAutoTrigger] = useState('');
  const [autoAction, setAutoAction] = useState('');
  const [autoChannel, setAutoChannel] = useState('Email');
  const [autoOwner, setAutoOwner] = useState<Owner>('JARVIS');
  const [autoStageId, setAutoStageId] = useState(stages[0]?.id || 'stg-1');

  const [taskNotice, setTaskNotice] = useState('');

  const showTaskNotice = (label: string) => {
    setTaskNotice(`Added "${label}" to Task Board.`);
    window.setTimeout(() => {
      setTaskNotice((prev) => (prev === `Added "${label}" to Task Board.` ? '' : prev));
    }, 3000);
  };

  // Compute live funnel volume chain from Monthly Traffic and each stage's conversionRate %
  const funnelVolumes = useMemo(() => {
    const ordered = [...stages].sort((a, b) => a.order - b.order);
    let currentVolume = Math.max(0, Number(strategy.monthlyTraffic) || 0);
    return ordered.map((stage, idx) => {
      if (idx === 0) {
        return { stage, volume: currentVolume };
      }
      const rate = Math.min(100, Math.max(0, Number(stage.conversionRate) || 0)) / 100;
      currentVolume = currentVolume * rate;
      return { stage, volume: currentVolume };
    });
  }, [stages, strategy.monthlyTraffic]);

  const leadsVolume = funnelVolumes[1]?.volume ?? 0;
  const buyersVolume = funnelVolumes[3]?.volume ?? funnelVolumes[funnelVolumes.length - 1]?.volume ?? 0;
  const expansionVolume = funnelVolumes[4]?.volume ?? 0;

  const coreTier = tiers[1];
  const premiumTier = tiers[2];
  const corePrice = Math.max(0, Number(coreTier?.price ?? 0));
  const premiumPrice = Math.max(0, Number(premiumTier?.price ?? 0));
  const upgradeDelta = Math.max(0, premiumPrice - corePrice);

  const projectedMonthlyNewRevenue =
    buyersVolume * corePrice + expansionVolume * upgradeDelta;
  const projectedAnnualRunRate = projectedMonthlyNewRevenue * 12;

  const activeAutomationsCount = automations.filter((a) => a.status === 'active').length;
  const filteredAutomations = useMemo(() => {
    if (autoFilter === 'all') return automations;
    return automations.filter((a) => a.status === autoFilter);
  }, [automations, autoFilter]);

  const handleSaveStrategy = () => {
    onUpdateStrategy({
      targetAudience: strategyDraft.targetAudience.trim() || strategy.targetAudience,
      coreOffer: strategyDraft.coreOffer.trim() || strategy.coreOffer,
      positioning: strategyDraft.positioning.trim() || strategy.positioning,
      monthlyTraffic: Math.max(0, Math.min(10000000, Math.round(Number(strategyDraft.monthlyTraffic) || 0))),
      monthlyChurnPct: Math.max(0, Math.min(100, Number(strategyDraft.monthlyChurnPct) || 0)),
    });
    setEditingStrategy(false);
  };

  const handleDraftStrategy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerInput.trim()) return;
    setDrafting(true);
    setDraftError('');
    setGeneratedDraft(null);
    try {
      const response = await fetch('/api/draft-funnel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          offer: offerInput.trim(),
          audience: audienceInput.trim(),
          model: selectedModel,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setDraftError(data?.error || 'Could not draft strategy right now.');
        return;
      }
      setGeneratedDraft(data as FunnelDraftResponse);
    } catch {
      setDraftError('Network error reaching the server. Please try again.');
    } finally {
      setDrafting(false);
    }
  };

  const handleApplyGeneratedDraft = () => {
    if (!generatedDraft) return;
    onApplyDraft(generatedDraft);
    setGeneratedDraft(null);
    setOfferInput('');
    setAudienceInput('');
    setDrafterOpen(false);
  };

  const handleAddAutomationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!autoName.trim() || !autoTrigger.trim() || !autoAction.trim()) return;
    onAddAutomation({
      name: autoName.trim(),
      trigger: autoTrigger.trim(),
      action: autoAction.trim(),
      channel: autoChannel.trim() || 'Email',
      stageId: autoStageId || stages[0]?.id || 'stg-1',
      owner: autoOwner,
      status: 'planned',
    });
    setAutoName('');
    setAutoTrigger('');
    setAutoAction('');
  };

  const handleQueueTask = (title: string, description: string, owner: Owner) => {
    onCreateTaskFromItem(title, description, owner);
    showTaskNotice(title);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold text-[#111827] tracking-tight">
            Monetization & Funnel Strategy
          </h1>
          <p className="text-sm text-[#6B7280] max-w-[68ch]">
            Map your revenue funnel, model conservative conversion scenarios, and automate repeatable income workflows.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDrafterOpen((v) => !v)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Wand2 className="w-4 h-4" />
          <span>Draft Funnel with JARVIS</span>
        </button>
      </div>

      {taskNotice && (
        <div className="px-4 py-2.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{taskNotice}</span>
        </div>
      )}

      {/* Optional AI Strategy Drafter */}
      {drafterOpen && (
        <section className="bg-white border border-[#D5DCE6] rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-base font-semibold text-[#111827]">
                Custom Funnel Strategy Drafter
              </h2>
              <p className="text-xs text-[#6B7280]">
                Enter your product, service, or income goal and JARVIS will draft a 5-stage funnel plus workflow automations to review before applying.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrafterOpen(false)}
              aria-label="Close strategy drafter"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#6B7280] hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleDraftStrategy} className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <input
              type="text"
              required
              maxLength={1000}
              value={offerInput}
              onChange={(e) => setOfferInput(e.target.value)}
              placeholder="Offer or goal (e.g. Monthly subscription toolkit for freelance designers)"
              className="md:col-span-6 px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
            />
            <input
              type="text"
              maxLength={300}
              value={audienceInput}
              onChange={(e) => setAudienceInput(e.target.value)}
              placeholder="Target audience (optional)"
              className="md:col-span-4 px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
            />
            <button
              type="submit"
              disabled={drafting || !offerInput.trim()}
              className="md:col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {drafting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{drafting ? 'Drafting...' : 'Draft'}</span>
            </button>
          </form>

          {draftError && (
            <p className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-2.5">
              {draftError}
            </p>
          )}

          {generatedDraft && (
            <div className="space-y-4 pt-3 border-t border-[#ECEFF3]">
              {generatedDraft.strategyNote && (
                <p className="text-sm text-[#374151] leading-relaxed">
                  {generatedDraft.strategyNote}
                </p>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="border border-[#ECEFF3] rounded-lg overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#FAFBFC] border-b border-[#ECEFF3] text-xs font-medium text-[#4B5563]">
                    Proposed Funnel Stages ({generatedDraft.stages.length})
                  </div>
                  <ul className="divide-y divide-[#ECEFF3]">
                    {generatedDraft.stages.map((s, idx) => (
                      <li key={`${s.name}-${idx}`} className="px-4 py-2.5 text-xs space-y-0.5">
                        <p className="font-semibold text-[#111827]">
                          {idx + 1}. {s.name} ·{' '}
                          <span className="font-mono font-normal text-[#4B5563]">
                            {s.conversionRate}%
                          </span>
                        </p>
                        <p className="text-[#6B7280]">{s.goal}</p>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border border-[#ECEFF3] rounded-lg overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#FAFBFC] border-b border-[#ECEFF3] text-xs font-medium text-[#4B5563]">
                    Proposed Automations ({generatedDraft.automations.length})
                  </div>
                  <ul className="divide-y divide-[#ECEFF3]">
                    {generatedDraft.automations.map((a, idx) => (
                      <li key={`${a.name}-${idx}`} className="px-4 py-2.5 text-xs space-y-0.5">
                        <p className="font-semibold text-[#111827]">{a.name}</p>
                        <p className="text-[#6B7280]">
                          {a.trigger} → {a.action}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setGeneratedDraft(null)}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#4B5563] hover:bg-slate-100 cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={handleApplyGeneratedDraft}
                  className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Apply Strategy to Workspace
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Strategy Positioning Card */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl p-6">
        {editingStrategy ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#111827]">
                Edit Monetization Strategy
              </h2>
              <button
                type="button"
                onClick={() => {
                  setStrategyDraft(strategy);
                  setEditingStrategy(false);
                }}
                aria-label="Cancel strategy editing"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#6B7280] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#4B5563]">Target Audience</span>
                <input
                  type="text"
                  value={strategyDraft.targetAudience}
                  onChange={(e) =>
                    setStrategyDraft({ ...strategyDraft, targetAudience: e.target.value })
                  }
                  maxLength={200}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#4B5563]">Core Offer</span>
                <input
                  type="text"
                  value={strategyDraft.coreOffer}
                  onChange={(e) =>
                    setStrategyDraft({ ...strategyDraft, coreOffer: e.target.value })
                  }
                  maxLength={240}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#4B5563]">Positioning Statement</span>
              <input
                type="text"
                value={strategyDraft.positioning}
                onChange={(e) =>
                  setStrategyDraft({ ...strategyDraft, positioning: e.target.value })
                }
                maxLength={260}
                className="w-full px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleSaveStrategy}
                className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] cursor-pointer"
              >
                Save Strategy
              </button>
              <button
                type="button"
                onClick={() => {
                  setStrategyDraft(strategy);
                  setEditingStrategy(false);
                }}
                className="px-4 py-2 rounded-lg text-sm font-medium text-[#4B5563] hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-[70ch]">
              <p className="text-xs font-medium text-[#6B7280]">
                Strategy Brief <span aria-hidden="true">·</span> Target: {strategy.targetAudience}
              </p>
              <h2 className="font-display text-lg font-semibold text-[#111827]">
                {strategy.coreOffer}
              </h2>
              <p className="text-sm text-[#4B5563] leading-relaxed">{strategy.positioning}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStrategyDraft(strategy);
                setEditingStrategy(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8DDE6] text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-center"
            >
              <Pencil className="w-3.5 h-3.5 text-[#6B7280]" />
              <span>Edit Strategy</span>
            </button>
          </div>
        )}
      </section>

      {/* Interactive Scenario Revenue Model */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111827]">
              Scenario Revenue Planner
            </h2>
            <p className="text-xs text-[#6B7280]">
              Illustrative model driven directly by your monthly traffic, stage conversion rates, and pricing tiers.
            </p>
          </div>

          <label className="inline-flex items-center gap-2.5 text-xs font-medium text-[#374151] shrink-0">
            <span>Monthly Visitors</span>
            <input
              type="number"
              min={0}
              max={10000000}
              step={100}
              value={strategy.monthlyTraffic}
              onChange={(e) =>
                onUpdateStrategy({
                  ...strategy,
                  monthlyTraffic: Math.max(0, Math.min(10000000, Number(e.target.value) || 0)),
                })
              }
              className="w-28 px-3 py-1.5 rounded-lg border border-[#D1D5DB] bg-white font-mono text-sm text-[#111827] tabular-nums focus:border-[#1E3A5F] focus:outline-none"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E6EC] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#ECEFF3]">
          <div className="p-6 space-y-1">
            <p className="text-xs font-medium text-[#6B7280]">Projected Leads / Mo</p>
            <p className="font-mono text-2xl font-medium text-[#111827] tabular-nums">
              {formatNumber(leadsVolume)}
            </p>
            <p className="text-xs text-[#6B7280] tabular-nums">
              {stages[1]?.conversionRate ?? 0}% visitor-to-lead
            </p>
          </div>
          <div className="p-6 space-y-1">
            <p className="text-xs font-medium text-[#6B7280]">Projected Customers / Mo</p>
            <p className="font-mono text-2xl font-medium text-[#111827] tabular-nums">
              {formatNumber(buyersVolume)}
            </p>
            <p className="text-xs text-[#6B7280] tabular-nums">
              {formatNumber(expansionVolume)} projected upgrades
            </p>
          </div>
          <div className="p-6 space-y-1">
            <p className="text-xs font-medium text-[#6B7280]">Modeled New Revenue / Mo</p>
            <p className="font-mono text-2xl font-medium text-[#1E3A5F] tabular-nums">
              {formatCurrency(projectedMonthlyNewRevenue)}
            </p>
            <p className="text-xs text-[#6B7280] tabular-nums">
              {formatCurrency(projectedAnnualRunRate)} annualized cohort
            </p>
          </div>
          <div className="p-6 space-y-1">
            <p className="text-xs font-medium text-[#6B7280]">Active Automations</p>
            <p className="font-mono text-2xl font-medium text-[#111827] tabular-nums">
              {activeAutomationsCount}/{automations.length}
            </p>
            <p className="text-xs text-[#6B7280]">Workflows currently live</p>
          </div>
        </div>
      </section>

      {/* 5-Stage Monetization Funnel */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#111827]">
            Monetization Funnel Stages
          </h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Adjust stage conversion assumptions or send any stage directly to the Task Board for implementation.
          </p>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden divide-y divide-[#ECEFF3]">
          {funnelVolumes.map(({ stage, volume }, idx) => {
            const maxVol = Math.max(1, funnelVolumes[0]?.volume || 1);
            const barWidth = idx === 0 ? 100 : Math.max(4, Math.min(100, (volume / maxVol) * 100));

            return (
              <div
                key={stage.id}
                className="p-5 lg:p-6 flex flex-col lg:flex-row lg:items-center gap-5"
              >
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B7280]">
                    <span className="font-mono tabular-nums">Stage {idx + 1}</span>
                    <span aria-hidden="true">·</span>
                    <span>{stage.channel}</span>
                    <span aria-hidden="true">·</span>
                    <span>Owner: {stage.owner}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#111827]">
                    {stage.name}
                  </h3>
                  <p className="text-sm text-[#4B5563] leading-relaxed">{stage.goal}</p>
                  <p className="text-xs text-[#6B7280]">
                    <span className="font-medium text-[#374151]">Automation: </span>
                    {stage.automationNote}
                  </p>
                  <div className="pt-1 flex items-center gap-3">
                    <div className="flex-1 max-w-md h-2 rounded-full bg-[#ECEFF3] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-[width] duration-200 ${
                          stage.status === 'live' ? 'bg-[#047857]' : 'bg-[#1E3A5F]'
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs text-[#111827] tabular-nums whitespace-nowrap">
                      {formatNumber(volume)} {idx === 0 ? 'visitors' : idx === 1 ? 'leads' : 'accounts'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {idx > 0 && (
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#4B5563]">
                      <span>Conv.</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label={`${stage.name} conversion percentage`}
                        value={stage.conversionRate}
                        onChange={(e) =>
                          onUpdateStage(stage.id, {
                            conversionRate: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                          })
                        }
                        className="w-16 px-2 py-1.5 rounded-md border border-[#D8DDE6] font-mono text-xs text-[#111827] tabular-nums text-right focus:border-[#1E3A5F] focus:outline-none"
                      />
                      <span>%</span>
                    </label>
                  )}

                  <select
                    aria-label={`${stage.name} status`}
                    value={stage.status}
                    onChange={(e) =>
                      onUpdateStage(stage.id, { status: e.target.value as FunnelStageStatus })
                    }
                    className="px-2.5 py-1.5 rounded-md border border-[#E2E6EC] bg-white text-xs font-medium text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                  >
                    {STAGE_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      handleQueueTask(
                        `Build ${stage.name} funnel stage`,
                        `${stage.goal} Channel: ${stage.channel}. Automation: ${stage.automationNote}`,
                        stage.owner
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Create Task</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Offer & Pricing Architecture */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#111827]">
            Offer & Pricing Architecture
          </h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Edit prices directly to recalculate modeled monthly revenue above.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {tiers.map((tier, idx) => (
            <div
              key={tier.id}
              className="bg-white border border-[#E2E6EC] rounded-xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#6B7280]">{tier.audience}</p>
                <h3 className="font-display text-lg font-semibold text-[#111827]">{tier.name}</h3>

                <div className="flex items-baseline gap-2">
                  <span className="text-sm text-[#6B7280]">$</span>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    aria-label={`${tier.name} price`}
                    value={tier.price}
                    onChange={(e) =>
                      onUpdateTier(tier.id, {
                        price: Math.max(0, Math.min(100000, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-24 px-2 py-1 rounded-md border border-[#E2E6EC] font-mono text-xl font-medium text-[#111827] tabular-nums focus:border-[#1E3A5F] focus:outline-none"
                  />
                  <span className="text-xs text-[#6B7280]">{tier.cadence}</span>
                </div>

                <p className="text-sm text-[#4B5563] leading-relaxed">{tier.description}</p>
              </div>

              <div className="pt-4 border-t border-[#ECEFF3] flex items-center justify-between gap-3">
                <span className="text-xs text-[#6B7280] truncate">{tier.limitNote}</span>
                <button
                  type="button"
                  onClick={() =>
                    handleQueueTask(
                      `Launch ${tier.name} offer ($${tier.price})`,
                      `${tier.description} Limits: ${tier.limitNote}`,
                      idx === 0 ? 'JARVIS' : 'Rogers'
                    )
                  }
                  className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Create Task
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <EmailAndGatewaySetupPanel />

      <AutomationTriggersPanel />

      {/* Automated Income Workflows */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111827]">
              Automated Revenue Workflows
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Define triggers and automated follow-ups that move leads through your funnel with minimal manual work.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter automations by status"
            className="inline-flex items-center p-1 rounded-lg bg-[#ECEFF3] self-start sm:self-auto"
          >
            {AUTO_STATUS_FILTERS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setAutoFilter(opt.value)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  autoFilter === opt.value
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleAddAutomationSubmit}
          className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <input
              type="text"
              required
              maxLength={90}
              value={autoName}
              onChange={(e) => setAutoName(e.target.value)}
              placeholder="Workflow name (e.g. Trial Ending Reminder)"
              className="md:col-span-4 px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
            />
            <input
              type="text"
              required
              maxLength={160}
              value={autoTrigger}
              onChange={(e) => setAutoTrigger(e.target.value)}
              placeholder="Trigger event"
              className="md:col-span-4 px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
            />
            <input
              type="text"
              required
              maxLength={220}
              value={autoAction}
              onChange={(e) => setAutoAction(e.target.value)}
              placeholder="Automated action"
              className="md:col-span-4 px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                maxLength={60}
                value={autoChannel}
                onChange={(e) => setAutoChannel(e.target.value)}
                aria-label="Channel"
                placeholder="Channel"
                className="w-32 px-3 py-1.5 rounded-lg border border-[#D1D5DB] text-xs text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
              />
              <select
                value={autoStageId}
                onChange={(e) => setAutoStageId(e.target.value)}
                aria-label="Linked funnel stage"
                className="px-3 py-1.5 rounded-lg border border-[#D1D5DB] bg-white text-xs text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
              >
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={autoOwner}
                onChange={(e) => setAutoOwner(e.target.value as Owner)}
                aria-label="Workflow owner"
                className="px-3 py-1.5 rounded-lg border border-[#D1D5DB] bg-white text-xs text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
              >
                <option value="JARVIS">JARVIS</option>
                <option value="Rogers">Rogers</option>
              </select>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Workflow</span>
            </button>
          </div>
        </form>

        <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
          {filteredAutomations.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-[#6B7280]">
              No workflows match this status filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="border-b border-[#ECEFF3] bg-[#FAFBFC] text-xs font-medium text-[#6B7280]">
                    <th className="py-3 px-5">Workflow</th>
                    <th className="py-3 px-4">Trigger</th>
                    <th className="py-3 px-4">Automated Action</th>
                    <th className="py-3 px-4">Owner</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFF3] text-xs">
                  {filteredAutomations.map((auto) => {
                    const stage = stages.find((s) => s.id === auto.stageId);
                    return (
                      <tr key={auto.id} className="hover:bg-[#F9FAFB] transition-colors">
                        <td className="py-3.5 px-5 align-top">
                          <p className="text-sm font-medium text-[#111827]">{auto.name}</p>
                          <p className="text-[#6B7280] mt-0.5">
                            {auto.channel}
                            {stage && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span>{stage.name}</span>
                              </>
                            )}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-[#4B5563] align-top max-w-[200px]">
                          {auto.trigger}
                        </td>
                        <td className="py-3.5 px-4 text-[#4B5563] align-top max-w-[240px]">
                          {auto.action}
                        </td>
                        <td className="py-3.5 px-4 text-[#374151] align-top whitespace-nowrap">
                          {auto.owner}
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <select
                            aria-label={`Status for ${auto.name}`}
                            value={auto.status}
                            onChange={(e) =>
                              onUpdateAutomationStatus(auto.id, e.target.value as AutomationStatus)
                            }
                            className="px-2.5 py-1 rounded-md border border-[#E2E6EC] bg-white text-xs font-medium text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                          >
                            <option value="planned">Planned</option>
                            <option value="active">Active</option>
                            <option value="paused">Paused</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-5 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleQueueTask(
                                  `Automate: ${auto.name}`,
                                  `Trigger: ${auto.trigger}. Action: ${auto.action}. Channel: ${auto.channel}.`,
                                  auto.owner
                                )
                              }
                              className="text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
                            >
                              Send to Tasks
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteAutomation(auto.id)}
                              aria-label={`Delete ${auto.name}`}
                              className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[#9CA3AF] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <UsdUgxConverter />

      <MobileMoneyPayoutPanel />

      <FulfillmentPipelinePanel
        customerEmails={customerEmails}
        onPaymentsSynced={onPaymentsSynced}
      />
    </div>
  );
}
