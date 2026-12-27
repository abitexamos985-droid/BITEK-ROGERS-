import type { ChatMessage, ProjectPlanState } from '../types';

const PLAN_STORAGE_KEY = 'jarvis_workspace_plan_v1';
const CHAT_STORAGE_KEY = 'jarvis_workspace_chat_v1';

export function loadProjectPlan(fallback: ProjectPlanState): ProjectPlanState {
  try {
    const raw = window.localStorage.getItem(PLAN_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ProjectPlanState>;
    if (
      !parsed ||
      !parsed.meta ||
      !Array.isArray(parsed.objectives) ||
      !Array.isArray(parsed.phases) ||
      !Array.isArray(parsed.tasks) ||
      !Array.isArray(parsed.maintenance)
    ) {
      return fallback;
    }
    const monetization =
      parsed.monetization &&
      parsed.monetization.strategy &&
      Array.isArray(parsed.monetization.stages) &&
      Array.isArray(parsed.monetization.tiers) &&
      Array.isArray(parsed.monetization.automations)
        ? parsed.monetization
        : fallback.monetization;

    const pipeline =
      parsed.pipeline &&
      parsed.pipeline.capturePage &&
      Array.isArray(parsed.pipeline.channels) &&
      Array.isArray(parsed.pipeline.nurtureSteps) &&
      parsed.pipeline.fulfillment &&
      Array.isArray(parsed.pipeline.leads)
        ? parsed.pipeline
        : fallback.pipeline;

    const funnelBuilder =
      parsed.funnelBuilder &&
      Array.isArray(parsed.funnelBuilder.pages) &&
      parsed.funnelBuilder.pages.length > 0 &&
      Array.isArray(parsed.funnelBuilder.surveyQuestions) &&
      Array.isArray(parsed.funnelBuilder.bookings) &&
      parsed.funnelBuilder.calendar
        ? {
            ...fallback.funnelBuilder,
            ...parsed.funnelBuilder,
            funnelName:
              typeof parsed.funnelBuilder.funnelName === 'string' &&
              parsed.funnelBuilder.funnelName.trim() !== '' &&
              parsed.funnelBuilder.funnelName !== 'Apex-Style Lead & Booking Funnel'
                ? parsed.funnelBuilder.funnelName
                : fallback.funnelBuilder.funnelName,
            customDomain:
              typeof parsed.funnelBuilder.customDomain === 'string' &&
              parsed.funnelBuilder.customDomain.trim().length > 0
                ? parsed.funnelBuilder.customDomain
                : fallback.funnelBuilder.customDomain,
            surveyResponses: Array.isArray(parsed.funnelBuilder.surveyResponses)
              ? parsed.funnelBuilder.surveyResponses
              : [],
            reminders: Array.isArray(parsed.funnelBuilder.reminders)
              ? parsed.funnelBuilder.reminders
              : fallback.funnelBuilder.reminders,
          }
        : fallback.funnelBuilder;

    const isLegacyUntouchedPlan =
      parsed.phases.length === 3 &&
      parsed.phases[0]?.id === 'phase-1' &&
      parsed.phases[0]?.title === 'Foundation & Setup' &&
      parsed.phases[2]?.id === 'phase-3';

    const hydratedMeta = {
      ...parsed.meta,
      title:
        parsed.meta.title === 'JARVIS Funnel & Project Execution Workspace'
          ? fallback.meta.title
          : parsed.meta.title,
      overview: parsed.meta.overview.includes('an Apex-style funnel builder')
        ? parsed.meta.overview.replace('an Apex-style funnel builder', 'the Apex Funnel builder')
        : parsed.meta.overview,
    };

    return {
      meta: hydratedMeta,
      objectives: isLegacyUntouchedPlan ? fallback.objectives : parsed.objectives,
      phases: isLegacyUntouchedPlan ? fallback.phases : parsed.phases,
      tasks: isLegacyUntouchedPlan ? fallback.tasks : parsed.tasks,
      maintenance: parsed.maintenance,
      monetization,
      pipeline,
      funnelBuilder,
    };
  } catch {
    return fallback;
  }
}

export function saveProjectPlan(plan: ProjectPlanState): void {
  try {
    window.localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(plan));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

const MODEL_STORAGE_KEY = 'jarvis_workspace_model_v1';

export function loadSelectedModel(fallback: string): string {
  try {
    const raw = window.localStorage.getItem(MODEL_STORAGE_KEY);
    if (!raw || typeof raw !== 'string') return fallback;
    const trimmed = raw.trim();
    return trimmed.length > 0 && trimmed.length <= 80 ? trimmed : fallback;
  } catch {
    return fallback;
  }
}

export function saveSelectedModel(model: string): void {
  try {
    window.localStorage.setItem(MODEL_STORAGE_KEY, model.trim().slice(0, 80));
  } catch {
    // Ignore storage errors
  }
}

export function loadChatHistory(): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is ChatMessage =>
          Boolean(m) &&
          typeof m.id === 'string' &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          typeof m.createdAt === 'string'
      )
      .map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        createdAt: m.createdAt,
        ...(typeof m.model === 'string' ? { model: m.model } : {}),
      }))
      .slice(-30);
  } catch {
    return [];
  }
}

export function saveChatHistory(messages: ChatMessage[]): void {
  try {
    window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-30)));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearChatHistory(): void {
  try {
    window.localStorage.removeItem(CHAT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function buildProjectContext(plan: ProjectPlanState): string {
  const phaseLines = plan.phases.map((p) => {
    const done = p.deliverables.filter((d) => d.completed).length;
    return `- ${p.number}: ${p.title} (${p.status}, ${done}/${p.deliverables.length} deliverables done)`;
  });

  const activeTasks = plan.tasks
    .filter((t) => t.status !== 'done')
    .slice(0, 18)
    .map((t) => `- [${t.code}] ${t.title} (Owner: ${t.owner}, Priority: ${t.priority}, Status: ${t.status}, Phase: ${t.phaseId}, Due: ${t.dueDate || 'unset'})`);

  const doneCount = plan.tasks.filter((t) => t.status === 'done').length;

  const openMaintenance = plan.maintenance
    .filter((m) => m.status !== 'resolved')
    .slice(0, 10)
    .map((m) => `- ${m.title} (${m.category}, ${m.status}, ${m.priority}, Owner: ${m.owner})`);

  const activeAutomations = plan.monetization.automations.filter((a) => a.status === 'active').length;
  const stageSummary = plan.monetization.stages
    .map((s) => `${s.name} (${s.conversionRate}% conv, ${s.status})`)
    .join(' -> ');

  const tierSummary = plan.monetization.tiers
    .map((t) => `${t.name}: $${t.price} ${t.cadence}`)
    .join('; ');

  const activeChannels = plan.pipeline.channels.filter((c) => c.status === 'active').length;
  const totalLeads = plan.pipeline.leads.length;
  const totalCustomers = plan.pipeline.leads.filter((l) => l.status === 'customer').length;

  return [
    `Project: ${plan.meta.title}`,
    `Overview: ${plan.meta.overview}`,
    `Vision: ${plan.meta.vision}`,
    `Team: Lead & Architecture = Rogers (Boss); Assistant & Execution = JARVIS.`,
    `Task completion: ${doneCount}/${plan.tasks.length} tasks done.`,
    'Phases:',
    ...phaseLines,
    'Open Tasks:',
    ...(activeTasks.length ? activeTasks : ['- None']),
    `Monetization Funnel: ${stageSummary}`,
    `Pricing Tiers: ${tierSummary}`,
    `Target Audience: ${plan.monetization.strategy.targetAudience}`,
    `Workflow Automations: ${activeAutomations} active / ${plan.monetization.automations.length} total`,
    `Pipeline: ${totalLeads} leads, ${totalCustomers} customers, ${activeChannels} active acquisition channels`,
    `Funnel Builder: ${plan.funnelBuilder.funnelName} (${plan.funnelBuilder.pages.length} steps, ${plan.funnelBuilder.bookings.length} bookings, ${plan.funnelBuilder.surveyResponses.length} survey responses)`,
    'Open Maintenance & Expansion:',
    ...(openMaintenance.length ? openMaintenance : ['- None']),
  ].join('\n');
}

export function exportPlanAsJson(plan: ProjectPlanState): void {
  const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `jarvis-project-plan-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function escapeCsvCell(value: unknown): string {
  const str = value == null ? '' : typeof value === 'string' ? value : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportLeadsAsCsv(leads: ProjectPlanState['pipeline']['leads']): void {
  const headers = ['Name', 'Contact', 'Type', 'Source', 'Status', 'Goal', 'Created At'];
  const rows = leads.map((l) => [
    escapeCsvCell(l.name),
    escapeCsvCell(l.contact),
    escapeCsvCell(l.contactType),
    escapeCsvCell(l.source),
    escapeCsvCell(l.status),
    escapeCsvCell(l.goalNote),
    escapeCsvCell(l.createdAt),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `jarvis-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadStarterChecklist(plan: ProjectPlanState): void {
  const { capturePage, nurtureSteps, channels } = plan.pipeline;
  const content = [
    capturePage.leadMagnetTitle,
    '='.repeat(capturePage.leadMagnetTitle.length),
    '',
    `Offer: ${plan.monetization.strategy.coreOffer}`,
    `Audience: ${plan.monetization.strategy.targetAudience}`,
    '',
    '1. Key Checklist Highlights',
    ...capturePage.leadMagnetBullets.map((b) => `- [ ] ${b}`),
    '',
    '2. Customer Acquisition Channels',
    ...channels.map((c) => `- ${c.name} (${c.weeklyCadence}): ${c.summary}`),
    '',
    '3. Follow-Up Sequence Templates',
    ...nurtureSteps.map((s) => `\n[${s.dayLabel}] ${s.title} (${s.channel})\nSubject: ${s.subject}\n${s.body}`),
    '',
  ].join('\n');

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'starter-monetization-checklist.txt';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function isSafeHttpUrl(value: string, allowEmpty = false): boolean {
  const trimmed = value.trim();
  if (!trimmed) return allowEmpty;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function nextTaskCode(tasks: ProjectPlanState['tasks']): string {
  const maxNum = tasks.reduce((max, t) => {
    const match = t.code.match(/(\d+)$/);
    const n = match ? Number.parseInt(match[1], 10) : 0;
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  return `PRJ-${String(maxNum + 1).padStart(2, '0')}`;
}
