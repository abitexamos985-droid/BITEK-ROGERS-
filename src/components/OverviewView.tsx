import { useState } from 'react';
import { ArrowRight, Check, Loader2, Pencil, Play, X } from 'lucide-react';
import type {
  ProjectLaunchResponse,
  ProjectMeta,
  ProjectPlanState,
  WorkspaceView,
} from '../types';
import { ASSETS } from '../data/initialPlan';
import { LIVE_APP_URL } from '../lib/funnelTemplates';
import { isSafeHttpUrl } from '../lib/storage';
import { SafeImage } from './SafeImage';

interface OverviewViewProps {
  plan: ProjectPlanState;
  selectedModel: string;
  onUpdateMeta: (meta: ProjectMeta) => void;
  onNavigate: (view: WorkspaceView) => void;
  onOpenNewTask: () => void;
  onToggleTaskDone: (taskId: string) => void;
  onApplyProjectLaunch: (launch: ProjectLaunchResponse, appUrl: string) => void;
}

const PHASE_STATUS_LABEL: Record<string, string> = {
  completed: 'Completed',
  active: 'In Progress',
  upcoming: 'Upcoming',
};

const PRIORITY_LABEL: Record<string, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export function OverviewView({
  plan,
  selectedModel,
  onUpdateMeta,
  onNavigate,
  onOpenNewTask,
  onToggleTaskDone,
  onApplyProjectLaunch,
}: OverviewViewProps) {
  const [editingMeta, setEditingMeta] = useState(false);
  const [draftMeta, setDraftMeta] = useState<ProjectMeta>(plan.meta);

  // Project Launch / Run Center state
  const [launchBrand, setLaunchBrand] = useState(plan.meta.title);
  const [launchAudience, setLaunchAudience] = useState(plan.monetization.strategy.targetAudience);
  const [launchOffer, setLaunchOffer] = useState(plan.monetization.strategy.coreOffer);
  const [launchAppUrl, setLaunchAppUrl] = useState(
    plan.funnelBuilder.customDomain || LIVE_APP_URL
  );
  const [launchPrice, setLaunchPrice] = useState(
    plan.monetization.tiers[1]
      ? `$${plan.monetization.tiers[1].price} ${plan.monetization.tiers[1].cadence}`
      : '$49 / month'
  );
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState('');
  const [launchSummary, setLaunchSummary] = useState('');

  const handleRunProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = launchAppUrl.trim();
    if (cleanUrl && !isSafeHttpUrl(cleanUrl)) {
      setLaunchError('Enter a valid http:// or https:// URL without spaces.');
      return;
    }
    setLaunching(true);
    setLaunchError('');
    setLaunchSummary('');
    try {
      const response = await fetch('/api/launch-project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: launchBrand.trim(),
          audience: launchAudience.trim(),
          offer: launchOffer.trim(),
          appUrl: cleanUrl,
          priceLabel: launchPrice.trim(),
          model: selectedModel,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setLaunchError(data?.error || 'Could not start the project run.');
        return;
      }
      onApplyProjectLaunch(data as ProjectLaunchResponse, cleanUrl || LIVE_APP_URL);
      setLaunchSummary(
        typeof data?.summary === 'string'
          ? data.summary
          : 'Project details filled across Brief, Funnel Builder, Capture Page, Scripts, and Task Board.'
      );
    } catch {
      setLaunchError('Connection error while reaching JARVIS on the server.');
    } finally {
      setLaunching(false);
    }
  };

  const totalTasks = plan.tasks.length;
  const doneTasks = plan.tasks.filter((t) => t.status === 'done').length;
  const totalDeliverables = plan.phases.reduce((sum, p) => sum + p.deliverables.length, 0);
  const doneDeliverables = plan.phases.reduce(
    (sum, p) => sum + p.deliverables.filter((d) => d.completed).length,
    0
  );

  const progressDenom = totalTasks + totalDeliverables;
  const overallProgress =
    progressDenom > 0 ? Math.round(((doneTasks + doneDeliverables) / progressDenom) * 100) : 0;

  const activePhase =
    plan.phases.find((p) => p.status === 'active') ||
    plan.phases.find((p) => p.status === 'upcoming') ||
    plan.phases[plan.phases.length - 1];

  const openMaintenance = plan.maintenance.filter((m) => m.status !== 'resolved').length;

  const capturedLeads = plan.pipeline.leads.length;
  const qualifiedOrBooked =
    plan.pipeline.leads.filter((l) => l.status === 'qualified').length +
    plan.funnelBuilder.bookings.length;
  const activeAutomations = plan.monetization.automations.filter((a) => a.status === 'active').length;
  const totalAutomations = plan.monetization.automations.length;
  const activeNurtureSteps = plan.pipeline.nurtureSteps.filter((s) => s.active).length;
  const customerCount = plan.pipeline.leads.filter((l) => l.status === 'customer').length;

  const rogersTasks = plan.tasks.filter((t) => t.owner === 'Rogers');
  const rogersDone = rogersTasks.filter((t) => t.status === 'done').length;
  const jarvisTasks = plan.tasks.filter((t) => t.owner === 'JARVIS');
  const jarvisDone = jarvisTasks.filter((t) => t.status === 'done').length;

  const priorityTasks = [...plan.tasks]
    .filter((t) => t.status !== 'done')
    .sort((a, b) => {
      const rank = { high: 0, medium: 1, low: 2 };
      return rank[a.priority] - rank[b.priority];
    })
    .slice(0, 5);

  const handleSaveMeta = () => {
    const title = draftMeta.title.trim() || plan.meta.title;
    const overview = draftMeta.overview.trim() || plan.meta.overview;
    const vision = draftMeta.vision.trim() || plan.meta.vision;
    onUpdateMeta({ title, overview, vision });
    setEditingMeta(false);
  };

  return (
    <div className="space-y-10">
      {/* Split Hero: Overview & Vision + Studio Photograph */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-xl p-7 lg:p-9 flex flex-col justify-between">
          {editingMeta ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#111827]">Edit Project Brief</h2>
                <button
                  type="button"
                  onClick={() => {
                    setDraftMeta(plan.meta);
                    setEditingMeta(false);
                  }}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#6B7280] hover:bg-slate-100 hover:text-[#111827] cursor-pointer"
                  aria-label="Cancel editing"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#4B5563]">Title</span>
                <input
                  type="text"
                  value={draftMeta.title}
                  onChange={(e) => setDraftMeta({ ...draftMeta, title: e.target.value })}
                  maxLength={120}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] bg-white focus:border-[#1E3A5F] focus:outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#4B5563]">Overview</span>
                <textarea
                  value={draftMeta.overview}
                  onChange={(e) => setDraftMeta({ ...draftMeta, overview: e.target.value })}
                  rows={2}
                  maxLength={400}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] bg-white focus:border-[#1E3A5F] focus:outline-none resize-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#4B5563]">Vision</span>
                <textarea
                  value={draftMeta.vision}
                  onChange={(e) => setDraftMeta({ ...draftMeta, vision: e.target.value })}
                  rows={3}
                  maxLength={500}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] bg-white focus:border-[#1E3A5F] focus:outline-none resize-none"
                />
              </label>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleSaveMeta}
                  className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Save Brief
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftMeta(plan.meta);
                    setEditingMeta(false);
                  }}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-[#4B5563] hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-xs font-medium text-[#6B7280]">
                    Introduction & Vision · Rogers & JARVIS
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftMeta(plan.meta);
                      setEditingMeta(true);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B5563] hover:text-[#1E3A5F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Brief</span>
                  </button>
                </div>

                <h1 className="font-display text-[clamp(1.75rem,2.6vw,2.5rem)] leading-[1.15] font-semibold tracking-tight text-[#111827] [text-wrap:balance]">
                  {plan.meta.title}
                </h1>

                <div className="space-y-3 pt-1 max-w-[60ch]">
                  <p className="text-[15px] leading-relaxed text-[#374151]">
                    <span className="font-semibold text-[#111827]">Overview: </span>
                    {plan.meta.overview}
                  </p>
                  <p className="text-[15px] leading-relaxed text-[#4B5563]">
                    <span className="font-semibold text-[#111827]">Vision: </span>
                    {plan.meta.vision}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-7 mt-7 border-t border-[#ECEFF3]">
                <button
                  type="button"
                  onClick={onOpenNewTask}
                  className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Add Task
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('roadmap')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D8DDE6] bg-white text-[#111827] text-sm font-medium hover:bg-[#F7F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>View Roadmap</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#6B7280]" />
                </button>
              </div>
            </>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-[#E2E6EC] bg-[#E5E9EF] min-h-[240px]">
          <SafeImage
            src={ASSETS.heroStudio}
            alt="Minimal architectural studio workspace desk with project sketches"
            fallbackLabel="Studio"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* 4-Column KPI Summary Strip (Single Elevation, Hairline Dividers) */}
      <section
        aria-label="Project progress summary"
        className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E6EC] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#ECEFF3]"
      >
        <div className="p-6 space-y-1.5">
          <p className="text-xs font-medium text-[#6B7280]">Overall Completion</p>
          <p className="font-mono text-2xl font-medium text-[#111827] tabular-nums">
            {overallProgress}%
          </p>
          <p className="text-xs text-[#6B7280] tabular-nums">
            {doneTasks + doneDeliverables} of {progressDenom} items complete
          </p>
        </div>

        <div className="p-6 space-y-1.5">
          <p className="text-xs font-medium text-[#6B7280]">Tasks Completed</p>
          <p className="font-mono text-2xl font-medium text-[#111827] tabular-nums">
            {doneTasks}/{totalTasks}
          </p>
          <p className="text-xs text-[#6B7280] tabular-nums">
            {totalTasks - doneTasks} remaining across phases
          </p>
        </div>

        <div className="p-6 space-y-1.5">
          <p className="text-xs font-medium text-[#6B7280]">Current Phase</p>
          <p className="font-display text-xl font-semibold text-[#111827] truncate">
            {activePhase ? activePhase.number : 'None'}
          </p>
          <p className="text-xs text-[#6B7280] truncate">
            {activePhase ? activePhase.title : 'Add a project phase'}
          </p>
        </div>

        <div className="p-6 space-y-1.5">
          <p className="text-xs font-medium text-[#6B7280]">Open Maintenance</p>
          <p className="font-mono text-2xl font-medium text-[#111827] tabular-nums">
            {openMaintenance}
          </p>
          <p className="text-xs text-[#6B7280]">Monitoring, fixes & expansion</p>
        </div>
      </section>

      {/* Lead Capture & Automated Income Engine */}
      <section
        aria-label="Lead capture and automated income workflow"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-[#ECEFF3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[#111827] tracking-tight">
              Lead Capture & Automated Income Engine
            </h2>
            <p className="text-xs text-[#6B7280] max-w-[65ch]">
              Live snapshot of your capture-to-income pipeline: capture leads, qualify automatically, follow up on schedule, and convert to steady customers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('builder')}
              className="px-3 py-1.5 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap cursor-pointer"
            >
              Funnel Builder
            </button>
            <button
              type="button"
              onClick={() => onNavigate('leads')}
              className="px-3 py-1.5 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap cursor-pointer"
            >
              Leads & Capture
            </button>
            <button
              type="button"
              onClick={() => onNavigate('monetization')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Automations & Payments</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#ECEFF3] bg-[#FAFBFC]">
          <div className="px-6 py-4 space-y-1">
            <p className="text-xs text-[#6B7280]">1. Captured Leads</p>
            <p className="font-mono text-xl font-medium text-[#111827] tabular-nums">
              {capturedLeads}
            </p>
            <p className="text-[11px] text-[#6B7280]">
              {plan.pipeline.channels.filter((c) => c.status !== 'not_started').length} active/testing channels
            </p>
          </div>
          <div className="px-6 py-4 space-y-1">
            <p className="text-xs text-[#6B7280]">2. Qualified & Booked</p>
            <p className="font-mono text-xl font-medium text-[#111827] tabular-nums">
              {qualifiedOrBooked}
            </p>
            <p className="text-[11px] text-[#6B7280]">
              {plan.funnelBuilder.surveyResponses.length} survey replies · {plan.funnelBuilder.bookings.length} calls
            </p>
          </div>
          <div className="px-6 py-4 space-y-1">
            <p className="text-xs text-[#6B7280]">3. Automated Workflows</p>
            <p className="font-mono text-xl font-medium text-[#111827] tabular-nums">
              {activeAutomations}/{totalAutomations}
            </p>
            <p className="text-[11px] text-[#6B7280]">
              {activeNurtureSteps} active follow-up scripts
            </p>
          </div>
          <div className="px-6 py-4 space-y-1">
            <p className="text-xs text-[#6B7280]">4. Paying Customers</p>
            <p className="font-mono text-xl font-medium text-[#111827] tabular-nums">
              {customerCount}
            </p>
            <p className="text-[11px] text-[#6B7280]">
              Synced from verified webhooks
            </p>
          </div>
        </div>
      </section>

      {/* Run Project with JARVIS */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[#111827] tracking-tight">
              Run Project with JARVIS
            </h2>
            <p className="text-sm text-[#6B7280] max-w-[68ch]">
              Review your details below and start a live kickoff run. JARVIS populates your Project Brief, Funnel Builder hero, Capture Page checklist, Day-0 welcome message, active workflow stages, and Day-1 action tasks automatically.
            </p>
          </div>
          <span className="font-mono text-xs text-[#6B7280] shrink-0">{selectedModel}</span>
        </div>

        <form onSubmit={handleRunProject} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <label className="md:col-span-4 block space-y-1">
            <span className="text-xs font-medium text-[#4B5563]">Project Name</span>
            <input
              type="text"
              required
              maxLength={120}
              value={launchBrand}
              onChange={(e) => setLaunchBrand(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
            />
          </label>
          <label className="md:col-span-4 block space-y-1">
            <span className="text-xs font-medium text-[#4B5563]">Target Audience</span>
            <input
              type="text"
              required
              maxLength={300}
              value={launchAudience}
              onChange={(e) => setLaunchAudience(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
            />
          </label>
          <label className="md:col-span-4 block space-y-1">
            <span className="text-xs font-medium text-[#4B5563]">Core Price</span>
            <input
              type="text"
              maxLength={60}
              value={launchPrice}
              onChange={(e) => setLaunchPrice(e.target.value)}
              placeholder="$49 / month"
              className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm font-mono text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
            />
          </label>
          <label className="md:col-span-7 block space-y-1">
            <span className="text-xs font-medium text-[#4B5563]">Core Offer</span>
            <input
              type="text"
              required
              maxLength={400}
              value={launchOffer}
              onChange={(e) => setLaunchOffer(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
            />
          </label>
          <label className="md:col-span-5 block space-y-1">
            <span className="text-xs font-medium text-[#4B5563]">Active App / Funnel URL</span>
            <input
              type="text"
              maxLength={300}
              value={launchAppUrl}
              onChange={(e) => setLaunchAppUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm font-mono text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
            />
          </label>
          <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#6B7280] max-w-[65ch]">
              Runs live inside this browser workspace. Add your external checkout URL and email/SMS provider when you are ready for automated payments and unattended sending.
            </p>
            <button
              type="submit"
              disabled={launching}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {launching ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              <span>{launching ? 'JARVIS is setting up...' : 'Start Project Run'}</span>
            </button>
          </div>
        </form>

        {launchError && (
          <div className="px-4 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]">
            {launchError}
          </div>
        )}

        {launchSummary && (
          <div className="px-4 py-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] space-y-2.5">
            <p className="text-xs font-medium text-[#065F46]">{launchSummary}</p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('builder')}
                className="text-xs font-medium text-[#1E3A5F] underline cursor-pointer"
              >
                Open Funnel Builder
              </button>
              <button
                type="button"
                onClick={() => onNavigate('leads')}
                className="text-xs font-medium text-[#1E3A5F] underline cursor-pointer"
              >
                Open Capture Page
              </button>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="text-xs font-medium text-[#1E3A5F] underline cursor-pointer"
              >
                Review Day-1 Tasks
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Core Objectives (Section 2) */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#111827] tracking-tight">
              Core Objectives & Key Features
            </h2>
            <p className="text-sm text-[#6B7280] mt-1">
              Progress updates automatically as linked tasks move to done.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="text-sm font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Manage Tasks
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plan.objectives.map((obj) => {
            const linked = plan.tasks.filter((t) => t.objectiveId === obj.id);
            const completed = linked.filter((t) => t.status === 'done').length;
            const pct = linked.length > 0 ? Math.round((completed / linked.length) * 100) : 0;

            return (
              <div
                key={obj.id}
                className="bg-white border border-[#E2E6EC] rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2">
                  <p className="text-xs text-[#6B7280]">
                    Objective {obj.number} <span aria-hidden="true">·</span> {obj.domain}
                  </p>
                  <h3 className="font-display text-base font-semibold text-[#111827]">
                    {obj.title}
                  </h3>
                  <p className="text-sm text-[#4B5563] leading-relaxed">{obj.summary}</p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#6B7280]">
                    <span className="tabular-nums">
                      {completed} of {linked.length} tasks done
                    </span>
                    <span className="font-mono tabular-nums text-[#111827]">{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#ECEFF3] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1E3A5F] transition-[width] duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Two-Column Lower Section: Next Priority Tasks + Resource Allocation & Phases */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#ECEFF3] flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-[#111827]">
              Priority Action Queue
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Task Board
            </button>
          </div>

          {priorityTasks.length === 0 ? (
            <div className="px-6 py-10 text-center space-y-2">
              <p className="text-sm font-medium text-[#111827]">All tasks are complete</p>
              <p className="text-xs text-[#6B7280]">
                Add new tasks or ask JARVIS to plan the next milestone.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#ECEFF3]">
              {priorityTasks.map((task) => {
                const phase = plan.phases.find((p) => p.id === task.phaseId);
                return (
                  <li
                    key={task.id}
                    className="px-6 py-3.5 flex items-center gap-3 hover:bg-[#F9FAFB] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTaskDone(task.id)}
                      aria-label={`Mark ${task.title} complete`}
                      className="w-5 h-5 rounded border border-[#CBD5E1] flex items-center justify-center text-transparent hover:border-[#1E3A5F] hover:text-[#1E3A5F]/40 transition-colors shrink-0 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#111827] truncate">{task.title}</p>
                      <p className="text-xs text-[#6B7280] mt-0.5 truncate">
                        <span className="font-mono tabular-nums">{task.code}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{task.owner}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{phase ? phase.number : 'Unassigned'}</span>
                        {task.dueDate && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">Due {task.dueDate}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        task.priority === 'high'
                          ? 'text-[#B45309]'
                          : task.priority === 'medium'
                            ? 'text-[#1D4ED8]'
                            : 'text-[#6B7280]'
                      }`}
                    >
                      {PRIORITY_LABEL[task.priority]}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Resource & Task Allocation */}
          <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#ECEFF3]">
              <h2 className="font-display text-base font-semibold text-[#111827]">
                Resource & Task Allocation
              </h2>
            </div>
            <div className="divide-y divide-[#ECEFF3]">
              <div className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <SafeImage
                    src={ASSETS.avatarRogers}
                    alt="Rogers"
                    fallbackLabel="R"
                    className="w-10 h-10 rounded-full object-cover border border-[#E2E6EC] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111827] truncate">Rogers (Boss)</p>
                    <p className="text-xs text-[#6B7280] truncate">Lead & Architecture</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-sm font-medium text-[#111827] tabular-nums">
                    {rogersDone}/{rogersTasks.length}
                  </p>
                  <p className="text-xs text-[#6B7280]">tasks done</p>
                </div>
              </div>

              <div className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <SafeImage
                    src={ASSETS.avatarJarvis}
                    alt="JARVIS"
                    fallbackLabel="J"
                    className="w-10 h-10 rounded-full object-cover border border-[#E2E6EC] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111827] truncate">JARVIS</p>
                    <p className="text-xs text-[#6B7280] truncate">Assistant & Execution</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-sm font-medium text-[#111827] tabular-nums">
                    {jarvisDone}/{jarvisTasks.length}
                  </p>
                  <p className="text-xs text-[#6B7280]">tasks done</p>
                </div>
              </div>
            </div>
          </div>

          {/* Phased Timeline Snapshot */}
          <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#ECEFF3] flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-[#111827]">
                Implementation Timeline
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('roadmap')}
                className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Full Timeline
              </button>
            </div>
            <ul className="divide-y divide-[#ECEFF3]">
              {plan.phases.map((phase) => {
                const done = phase.deliverables.filter((d) => d.completed).length;
                return (
                  <li
                    key={phase.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#111827] truncate">
                        {phase.number}: {phase.title}
                      </p>
                      <p className="text-xs text-[#6B7280] tabular-nums mt-0.5">
                        {done}/{phase.deliverables.length} deliverables complete
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        phase.status === 'completed'
                          ? 'text-[#047857]'
                          : phase.status === 'active'
                            ? 'text-[#1D4ED8]'
                            : 'text-[#6B7280]'
                      }`}
                    >
                      {PHASE_STATUS_LABEL[phase.status]}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Monetization & Automation Snapshot */}
          <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#ECEFF3] flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-[#111827]">
                Monetization Funnel
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('monetization')}
                className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Strategy
              </button>
            </div>
            <div className="px-6 py-4 space-y-2.5">
              <p className="text-sm font-medium text-[#111827] truncate">
                {plan.monetization.strategy.coreOffer}
              </p>
              <p className="text-xs text-[#6B7280] tabular-nums">
                {plan.monetization.stages.filter((s) => s.status === 'live').length}/
                {plan.monetization.stages.length} stages live{' '}
                <span aria-hidden="true">·</span>{' '}
                {plan.monetization.automations.filter((a) => a.status === 'active').length}/
                {plan.monetization.automations.length} workflows active{' '}
                <span aria-hidden="true">·</span>{' '}
                {plan.pipeline.leads.length} leads
              </p>
              <button
                type="button"
                onClick={() => onNavigate('leads')}
                className="text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
              >
                Open Capture Page & Leads
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
