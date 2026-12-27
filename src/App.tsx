import { useEffect, useState, useCallback, useRef } from 'react';
import { Globe, Menu, MessageSquare } from 'lucide-react';
import type {
  AcquisitionChannelStatus,
  ApiStatus,
  AutomationStatus,
  CapturePageConfig,
  ChatMessage,
  FunnelBuilderState,
  FunnelDraftResponse,
  FunnelStage,
  LeadRecord,
  LeadStatus,
  MaintenanceItem,
  MaintenanceStatus,
  MonetizationStrategy,
  NurtureStep,
  Owner,
  PhaseStatus,
  PricingTier,
  ProjectMeta,
  ProjectLaunchResponse,
  ProjectPlanState,
  ProjectTask,
  StripePaymentRecord,
  SuggestedTaskDraft,
  TaskStatus,
  WorkflowAutomation,
  WorkspaceView,
} from './types';
import {
  INITIAL_PROJECT_PLAN,
  MONETIZATION_ROADMAP_OBJECTIVES,
  MONETIZATION_ROADMAP_PHASES,
  MONETIZATION_ROADMAP_TASKS,
} from './data/initialPlan';
import {
  clearChatHistory,
  exportPlanAsJson,
  loadChatHistory,
  loadProjectPlan,
  loadSelectedModel,
  nextTaskCode,
  saveChatHistory,
  saveProjectPlan,
  saveSelectedModel,
} from './lib/storage';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { RoadmapView } from './components/RoadmapView';
import { TasksView } from './components/TasksView';
import { MonetizationView } from './components/MonetizationView';
import { FunnelBuilderView } from './components/FunnelBuilderView';
import { LeadsFunnelView } from './components/LeadsFunnelView';
import { GoogleDocsView } from './components/GoogleDocsView';
import { MaintenanceView } from './components/MaintenanceView';
import { JarvisChat } from './components/JarvisChat';
import { TaskModal, type TaskFormPayload } from './components/TaskModal';
import { ApexFunnelWebsite } from './components/ApexFunnelWebsite';
import { WebsiteHubView } from './components/WebsiteHubView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { UsdUgxConverter } from './components/UsdUgxConverter';

const VIEW_LABEL: Record<WorkspaceView, string> = {
  overview: 'Overview',
  website: 'Website & Link',
  roadmap: 'Roadmap',
  tasks: 'Task Board',
  monetization: 'Monetization',
  builder: 'Funnel Builder',
  leads: 'Leads & Capture',
  docs: 'Google Docs',
  maintenance: 'Maintenance',
  assistant: 'Assistant',
};

type PublicRouteMode = 'workspace' | 'apex' | 'converter';

function getPublicRouteMode(): PublicRouteMode {
  if (typeof window === 'undefined') return 'workspace';
  const params = new URLSearchParams(window.location.search);
  const site = params.get('site');
  if (site === 'converter' || window.location.pathname === '/converter') return 'converter';
  if (site === 'apex' || window.location.pathname === '/website') return 'apex';
  return 'workspace';
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const [plan, setPlan] = useState<ProjectPlanState>(() =>
    loadProjectPlan(INITIAL_PROJECT_PLAN)
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatHistory());
  const [activeView, setActiveView] = useState<WorkspaceView>('overview');
  const [publicSiteMode, setPublicSiteMode] = useState<PublicRouteMode>(() => getPublicRouteMode());
  const [publicLeads, setPublicLeads] = useState<LeadRecord[]>([]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [assistantDrawerOpen, setAssistantDrawerOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState<ApiStatus | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>(() =>
    loadSelectedModel('gemini-helium')
  );

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ProjectTask | null>(null);
  const [modalDefaultPhase, setModalDefaultPhase] = useState<string | undefined>(undefined);
  const [roadmapPhaseFilter, setRoadmapPhaseFilter] = useState<string>('');

  useEffect(() => {
    saveProjectPlan(plan);
  }, [plan]);

  useEffect(() => {
    saveChatHistory(messages);
  }, [messages]);

  useEffect(() => {
    saveSelectedModel(selectedModel);
  }, [selectedModel]);

  useEffect(() => {
    let active = true;
    fetch('/api/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.configured === 'boolean') {
          const defaultModel = typeof data.model === 'string' ? data.model : 'gemini-helium';
          const models = Array.isArray(data.models) ? data.models : [];
          setApiStatus({
            configured: data.configured,
            model: defaultModel,
            models,
          });
        } else if (active) {
          setApiStatus({ configured: false, model: 'gemini-helium', models: [] });
        }
      })
      .catch(() => {
        if (active) setApiStatus({ configured: false, model: 'gemini-helium', models: [] });
      });

    fetch('/api/integrations').catch(() => {
      // Non-blocking boot check so environment status is visible on initial load
    });

    fetch('/api/public/leads')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.leads)) return;
        const incoming = data.leads as LeadRecord[];
        setPublicLeads(incoming);
        if (incoming.length > 0) {
          setPlan((prev) => {
            const existingIds = new Set(prev.pipeline.leads.map((l) => l.id));
            const newOnes = incoming.filter((l) => !existingIds.has(l.id));
            if (newOnes.length === 0) return prev;
            return {
              ...prev,
              pipeline: {
                ...prev.pipeline,
                leads: [...newOnes, ...prev.pipeline.leads],
              },
            };
          });
        }
      })
      .catch(() => {
        // Non-blocking public lead sync
      });

    const handlePopState = () => {
      setPublicSiteMode(getPublicRouteMode());
    };
    window.addEventListener('popstate', handlePopState);

    return () => {
      active = false;
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const handleOpenFullWebsite = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/?site=apex');
    }
    setPublicSiteMode('apex');
  }, []);

  const handleCloseFullWebsite = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/');
    }
    setPublicSiteMode('workspace');
  }, []);

  const handleCapturePublicLead = useCallback((lead: LeadRecord) => {
    setPublicLeads((prev) => [lead, ...prev.filter((item) => item.id !== lead.id)]);
    setPlan((prev) => {
      if (prev.pipeline.leads.some((l) => l.id === lead.id)) return prev;
      return {
        ...prev,
        pipeline: { ...prev.pipeline, leads: [lead, ...prev.pipeline.leads] },
      };
    });
  }, []);

  const handleUpdateMeta = useCallback((meta: ProjectMeta) => {
    setPlan((prev) => ({ ...prev, meta }));
  }, []);

  const handleUpdatePhaseStatus = useCallback((phaseId: string, status: PhaseStatus) => {
    setPlan((prev) => ({
      ...prev,
      phases: prev.phases.map((p) => (p.id === phaseId ? { ...p, status } : p)),
    }));
  }, []);

  const handleToggleDeliverable = useCallback((phaseId: string, deliverableId: string) => {
    setPlan((prev) => ({
      ...prev,
      phases: prev.phases.map((p) =>
        p.id === phaseId
          ? {
              ...p,
              deliverables: p.deliverables.map((d) =>
                d.id === deliverableId ? { ...d, completed: !d.completed } : d
              ),
            }
          : p
      ),
    }));
  }, []);

  const handleAddDeliverable = useCallback((phaseId: string, text: string) => {
    setPlan((prev) => ({
      ...prev,
      phases: prev.phases.map((p) =>
        p.id === phaseId
          ? {
              ...p,
              deliverables: [
                ...p.deliverables,
                { id: makeId('del'), text, completed: false },
              ],
            }
          : p
      ),
    }));
  }, []);

  const handleDeleteDeliverable = useCallback((phaseId: string, deliverableId: string) => {
    setPlan((prev) => ({
      ...prev,
      phases: prev.phases.map((p) =>
        p.id === phaseId
          ? { ...p, deliverables: p.deliverables.filter((d) => d.id !== deliverableId) }
          : p
      ),
    }));
  }, []);

  const handleOpenNewTask = useCallback((phaseId?: string) => {
    setEditingTask(null);
    setModalDefaultPhase(phaseId);
    setTaskModalOpen(true);
  }, []);

  const handleEditTask = useCallback((task: ProjectTask) => {
    setEditingTask(task);
    setModalDefaultPhase(undefined);
    setTaskModalOpen(true);
  }, []);

  const handleSaveTask = useCallback((payload: TaskFormPayload, taskId?: string) => {
    setPlan((prev) => {
      if (taskId) {
        return {
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, ...payload } : t)),
        };
      }
      const newTask: ProjectTask = {
        id: makeId('task'),
        code: nextTaskCode(prev.tasks),
        createdAt: new Date().toISOString(),
        ...payload,
      };
      return { ...prev, tasks: [newTask, ...prev.tasks] };
    });
  }, []);

  const handleDeleteTask = useCallback((taskId: string) => {
    setPlan((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  }, []);

  const handleMoveTask = useCallback((taskId: string, status: TaskStatus) => {
    setPlan((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
    }));
  }, []);

  const handleToggleTaskDone = useCallback((taskId: string) => {
    setPlan((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, status: t.status === 'done' ? 'todo' : 'done' } : t
      ),
    }));
  }, []);

  const handleAddSuggestedTasks = useCallback((drafts: SuggestedTaskDraft[]) => {
    setPlan((prev) => {
      let runningTasks = [...prev.tasks];
      const added: ProjectTask[] = drafts.map((d) => {
        const created: ProjectTask = {
          id: makeId('task'),
          code: nextTaskCode(runningTasks),
          title: d.title,
          description: d.description,
          owner: d.owner,
          priority: d.priority,
          status: 'todo',
          phaseId: d.phaseId,
          objectiveId: d.objectiveId,
          dueDate: '',
          createdAt: new Date().toISOString(),
        };
        runningTasks = [created, ...runningTasks];
        return created;
      });
      return { ...prev, tasks: [...added, ...prev.tasks] };
    });
  }, []);

  const handleAddMaintenance = useCallback(
    (item: Omit<MaintenanceItem, 'id' | 'updatedAt'>) => {
      const created: MaintenanceItem = {
        ...item,
        id: makeId('mnt'),
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      setPlan((prev) => ({ ...prev, maintenance: [created, ...prev.maintenance] }));
    },
    []
  );

  const handleUpdateMaintenanceStatus = useCallback(
    (id: string, status: MaintenanceStatus) => {
      const today = new Date().toISOString().slice(0, 10);
      setPlan((prev) => ({
        ...prev,
        maintenance: prev.maintenance.map((m) =>
          m.id === id ? { ...m, status, updatedAt: today } : m
        ),
      }));
    },
    []
  );

  const handleDeleteMaintenance = useCallback((id: string) => {
    setPlan((prev) => ({
      ...prev,
      maintenance: prev.maintenance.filter((m) => m.id !== id),
    }));
  }, []);

  const handleAddMessage = useCallback(
    (role: 'user' | 'assistant', content: string, model?: string) => {
      const msg: ChatMessage = {
        id: makeId('msg'),
        role,
        content,
        createdAt: new Date().toISOString(),
        ...(model ? { model } : {}),
      };
      setMessages((prev) => [...prev, msg].slice(-30));
    },
    []
  );

  const handleClearMessages = useCallback(() => {
    setMessages([]);
    clearChatHistory();
  }, []);

  const handleResetPlan = useCallback(() => {
    setPlan(INITIAL_PROJECT_PLAN);
    setRoadmapPhaseFilter('');
  }, []);

  const handleViewPhaseTasks = useCallback((phaseId: string) => {
    setRoadmapPhaseFilter(phaseId);
    setActiveView('tasks');
  }, []);

  const handleLoadMonetizationPlan = useCallback(() => {
    setPlan((prev) => ({
      ...prev,
      objectives: MONETIZATION_ROADMAP_OBJECTIVES.map((o) => ({ ...o })),
      phases: MONETIZATION_ROADMAP_PHASES.map((p) => ({
        ...p,
        deliverables: p.deliverables.map((d) => ({ ...d })),
      })),
      tasks: MONETIZATION_ROADMAP_TASKS.map((t) => ({ ...t })),
    }));
    setRoadmapPhaseFilter('');
  }, []);

  const handleUpdateMonetizationStrategy = useCallback((strategy: MonetizationStrategy) => {
    setPlan((prev) => ({
      ...prev,
      monetization: { ...prev.monetization, strategy },
    }));
  }, []);

  const handleUpdateFunnelStage = useCallback((stageId: string, patch: Partial<FunnelStage>) => {
    setPlan((prev) => ({
      ...prev,
      monetization: {
        ...prev.monetization,
        stages: prev.monetization.stages.map((s) => (s.id === stageId ? { ...s, ...patch } : s)),
      },
    }));
  }, []);

  const handleUpdatePricingTier = useCallback((tierId: string, patch: Partial<PricingTier>) => {
    setPlan((prev) => ({
      ...prev,
      monetization: {
        ...prev.monetization,
        tiers: prev.monetization.tiers.map((t) => (t.id === tierId ? { ...t, ...patch } : t)),
      },
    }));
  }, []);

  const handleAddAutomation = useCallback((automation: Omit<WorkflowAutomation, 'id'>) => {
    const created: WorkflowAutomation = { ...automation, id: makeId('auto') };
    setPlan((prev) => ({
      ...prev,
      monetization: {
        ...prev.monetization,
        automations: [created, ...prev.monetization.automations],
      },
    }));
  }, []);

  const handleUpdateAutomationStatus = useCallback((id: string, status: AutomationStatus) => {
    setPlan((prev) => ({
      ...prev,
      monetization: {
        ...prev.monetization,
        automations: prev.monetization.automations.map((a) =>
          a.id === id ? { ...a, status } : a
        ),
      },
    }));
  }, []);

  const handleDeleteAutomation = useCallback((id: string) => {
    setPlan((prev) => ({
      ...prev,
      monetization: {
        ...prev.monetization,
        automations: prev.monetization.automations.filter((a) => a.id !== id),
      },
    }));
  }, []);

  const handleApplyFunnelDraft = useCallback((draft: FunnelDraftResponse) => {
    setPlan((prev) => {
      const nextStages: FunnelStage[] = draft.stages.length
        ? draft.stages.map((s, idx) => ({
            id: makeId('stg'),
            order: idx + 1,
            name: s.name,
            goal: s.goal,
            channel: s.channel,
            owner: s.owner,
            status: 'planned',
            conversionRate: s.conversionRate,
            automationNote: s.automationNote,
          }))
        : prev.monetization.stages;

      const defaultStageId = nextStages[1]?.id || nextStages[0]?.id || 'stg-1';
      const nextAutomations: WorkflowAutomation[] = draft.automations.length
        ? draft.automations.map((a) => ({
            id: makeId('auto'),
            name: a.name,
            trigger: a.trigger,
            action: a.action,
            channel: a.channel,
            stageId: defaultStageId,
            owner: a.owner,
            status: 'planned',
          }))
        : prev.monetization.automations;

      return {
        ...prev,
        monetization: {
          ...prev.monetization,
          strategy: draft.strategyNote
            ? { ...prev.monetization.strategy, positioning: draft.strategyNote }
            : prev.monetization.strategy,
          stages: nextStages,
          automations: nextAutomations,
        },
      };
    });
  }, []);

  const handleCreateTaskFromMonetization = useCallback(
    (title: string, description: string, owner: Owner) => {
      setPlan((prev) => {
        const newTask: ProjectTask = {
          id: makeId('task'),
          code: nextTaskCode(prev.tasks),
          title,
          description,
          owner,
          priority: 'medium',
          status: 'todo',
          phaseId: 'phase-2',
          objectiveId: 'obj-3',
          dueDate: '',
          createdAt: new Date().toISOString(),
        };
        return { ...prev, tasks: [newTask, ...prev.tasks] };
      });
    },
    []
  );

  const handleUpdateCapturePage = useCallback((capturePage: CapturePageConfig) => {
    setPlan((prev) => ({ ...prev, pipeline: { ...prev.pipeline, capturePage } }));
  }, []);

  const handleAddLead = useCallback((lead: Omit<LeadRecord, 'id' | 'createdAt'>) => {
    const created: LeadRecord = {
      ...lead,
      id: makeId('lead'),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setPlan((prev) => ({
      ...prev,
      pipeline: { ...prev.pipeline, leads: [created, ...prev.pipeline.leads] },
    }));
    void fetch('/api/triggers/fire', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventKey: 'lead.captured',
        mode: 'live',
        target: created.contact || created.name,
        detail: `Captured new lead "${created.name}" (${created.source || 'capture page'}).`,
      }),
    }).catch(() => {
      // Non-blocking trigger dispatch
    });
  }, []);

  const handleUpdateLeadStatus = useCallback((id: string, status: LeadStatus) => {
    setPlan((prev) => ({
      ...prev,
      pipeline: {
        ...prev.pipeline,
        leads: prev.pipeline.leads.map((l) => (l.id === id ? { ...l, status } : l)),
      },
    }));
  }, []);

  const handleDeleteLead = useCallback((id: string) => {
    setPlan((prev) => ({
      ...prev,
      pipeline: {
        ...prev.pipeline,
        leads: prev.pipeline.leads.filter((l) => l.id !== id),
      },
    }));
  }, []);

  const handleUpdateChannelStatus = useCallback(
    (id: string, status: AcquisitionChannelStatus) => {
      setPlan((prev) => ({
        ...prev,
        pipeline: {
          ...prev.pipeline,
          channels: prev.pipeline.channels.map((c) => (c.id === id ? { ...c, status } : c)),
        },
      }));
    },
    []
  );

  const handleToggleChannelAction = useCallback((channelId: string, actionId: string) => {
    setPlan((prev) => ({
      ...prev,
      pipeline: {
        ...prev.pipeline,
        channels: prev.pipeline.channels.map((c) =>
          c.id === channelId
            ? {
                ...c,
                actions: c.actions.map((a) =>
                  a.id === actionId ? { ...a, done: !a.done } : a
                ),
              }
            : c
        ),
      },
    }));
  }, []);

  const handleUpdateNurtureStep = useCallback((id: string, patch: Partial<NurtureStep>) => {
    setPlan((prev) => ({
      ...prev,
      pipeline: {
        ...prev.pipeline,
        nurtureSteps: prev.pipeline.nurtureSteps.map((s) =>
          s.id === id ? { ...s, ...patch } : s
        ),
      },
    }));
  }, []);

  const handleUpdateFulfillmentMessage = useCallback((welcomeMessage: string) => {
    setPlan((prev) => ({
      ...prev,
      pipeline: {
        ...prev.pipeline,
        fulfillment: { ...prev.pipeline.fulfillment, welcomeMessage },
      },
    }));
  }, []);

  const handleToggleFulfillmentStep = useCallback((stepId: string) => {
    setPlan((prev) => ({
      ...prev,
      pipeline: {
        ...prev.pipeline,
        fulfillment: {
          ...prev.pipeline.fulfillment,
          steps: prev.pipeline.fulfillment.steps.map((s) =>
            s.id === stepId ? { ...s, done: !s.done } : s
          ),
        },
      },
    }));
  }, []);

  const handleUpdateFunnelBuilder = useCallback(
    (updater: (prev: FunnelBuilderState) => FunnelBuilderState) => {
      setPlan((prev) => ({ ...prev, funnelBuilder: updater(prev.funnelBuilder) }));
    },
    []
  );

  // StrictMode-safe event watcher for real Funnel Builder automation triggers
  const seenSurveyIdsRef = useRef<Set<string> | null>(null);
  const seenBookingIdsRef = useRef<Set<string> | null>(null);
  const seenNoShowIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    const surveys = plan.funnelBuilder.surveyResponses;
    const bookings = plan.funnelBuilder.bookings;

    if (seenSurveyIdsRef.current === null) {
      seenSurveyIdsRef.current = new Set(surveys.map((s) => s.id));
      seenBookingIdsRef.current = new Set(bookings.map((b) => b.id));
      seenNoShowIdsRef.current = new Set(
        bookings.filter((b) => b.status === 'no_show').map((b) => b.id)
      );
      return;
    }

    for (const sr of surveys) {
      if (!seenSurveyIdsRef.current.has(sr.id)) {
        seenSurveyIdsRef.current.add(sr.id);
        void fetch('/api/triggers/fire', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventKey: 'survey.submitted',
            mode: 'live',
            target: sr.contact || sr.leadName,
            detail: `Qualifying survey completed by ${sr.leadName}.`,
          }),
        }).catch(() => {});
      }
    }

    for (const bk of bookings) {
      if (seenBookingIdsRef.current && !seenBookingIdsRef.current.has(bk.id)) {
        seenBookingIdsRef.current.add(bk.id);
        void fetch('/api/triggers/fire', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventKey: 'booking.created',
            mode: 'live',
            target: bk.contact || bk.leadName,
            detail: `Booked ${bk.day} at ${bk.timeSlot} for ${bk.leadName}.`,
          }),
        }).catch(() => {});
      }
      if (
        bk.status === 'no_show' &&
        seenNoShowIdsRef.current &&
        !seenNoShowIdsRef.current.has(bk.id)
      ) {
        seenNoShowIdsRef.current.add(bk.id);
        void fetch('/api/triggers/fire', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventKey: 'booking.no_show',
            mode: 'live',
            target: bk.contact || bk.leadName,
            detail: `No-show recovery queued for ${bk.leadName} (${bk.day} ${bk.timeSlot}).`,
          }),
        }).catch(() => {});
      }
    }
  }, [plan.funnelBuilder.surveyResponses, plan.funnelBuilder.bookings]);

  const handleApplyProjectLaunch = useCallback(
    (launch: ProjectLaunchResponse, appUrl: string) => {
      setPlan((prev) => {
        let runningTasks = [...prev.tasks];
        const newTasks: ProjectTask[] = launch.tasks.map((t) => {
          const created: ProjectTask = {
            id: makeId('task'),
            code: nextTaskCode(runningTasks),
            title: t.title,
            description: t.description,
            owner: t.owner,
            priority: t.priority,
            status: 'todo',
            phaseId: 'phase-2',
            objectiveId: 'obj-3',
            dueDate: '',
            createdAt: new Date().toISOString(),
          };
          runningTasks = [created, ...runningTasks];
          return created;
        });

        const updatedPages = prev.funnelBuilder.pages.map((pg, idx) =>
          idx === 0
            ? {
                ...pg,
                blocks: pg.blocks.map((b) =>
                  b.type === 'hero'
                    ? {
                        ...b,
                        eyebrow: launch.funnelHero.eyebrow || b.eyebrow,
                        headline: launch.funnelHero.headline || b.headline,
                        subheadline: launch.funnelHero.subheadline || b.subheadline,
                        ctaText: launch.funnelHero.ctaText || b.ctaText,
                      }
                    : b
                ),
              }
            : pg
        );

        const updatedNurture = prev.pipeline.nurtureSteps.map((s, idx) =>
          idx === 0
            ? {
                ...s,
                subject: launch.welcomeSubject || s.subject,
                body: launch.welcomeBody || s.body,
                active: true,
              }
            : s
        );

        const updatedStages = prev.monetization.stages.map((st, idx) =>
          idx <= 1 ? { ...st, status: 'live' as const } : st
        );

        const updatedAutomations = prev.monetization.automations.map((a, idx) =>
          idx <= 1 ? { ...a, status: 'active' as const } : a
        );

        const updatedChannels = prev.pipeline.channels.map((ch, idx) =>
          idx === 0 || idx === 3 ? { ...ch, status: 'active' as const } : ch
        );

        return {
          ...prev,
          meta: {
            title: launch.meta.title || prev.meta.title,
            overview: launch.meta.overview || prev.meta.overview,
            vision: launch.meta.vision || prev.meta.vision,
          },
          tasks: [...newTasks, ...prev.tasks],
          monetization: {
            ...prev.monetization,
            stages: updatedStages,
            automations: updatedAutomations,
          },
          pipeline: {
            ...prev.pipeline,
            capturePage: {
              ...prev.pipeline.capturePage,
              headline: launch.capturePage.headline || prev.pipeline.capturePage.headline,
              subheadline: launch.capturePage.subheadline || prev.pipeline.capturePage.subheadline,
              leadMagnetTitle:
                launch.capturePage.leadMagnetTitle || prev.pipeline.capturePage.leadMagnetTitle,
              leadMagnetBullets:
                launch.capturePage.leadMagnetBullets.length > 0
                  ? launch.capturePage.leadMagnetBullets
                  : prev.pipeline.capturePage.leadMagnetBullets,
              ctaText: launch.capturePage.ctaText || prev.pipeline.capturePage.ctaText,
            },
            channels: updatedChannels,
            nurtureSteps: updatedNurture,
          },
          funnelBuilder: {
            ...prev.funnelBuilder,
            customDomain: appUrl || prev.funnelBuilder.customDomain,
            pages: updatedPages,
          },
        };
      });
    },
    []
  );

  const handleSyncStripePayments = useCallback(
    (payments: StripePaymentRecord[]) => {
      const paidEmails = new Set(
        payments
          .map((p) => p.customerEmail.trim().toLowerCase())
          .filter((email) => email.length > 0)
      );
      if (paidEmails.size === 0) return;

      setPlan((prev) => {
        let changed = false;
        const nextLeads = prev.pipeline.leads.map((lead) => {
          if (
            lead.status !== 'customer' &&
            paidEmails.has(lead.contact.trim().toLowerCase())
          ) {
            changed = true;
            return { ...lead, status: 'customer' as const };
          }
          return lead;
        });
        if (!changed) return prev;
        return {
          ...prev,
          pipeline: { ...prev.pipeline, leads: nextLeads },
        };
      });
    },
    []
  );

  const openTaskCount = plan.tasks.filter((t) => t.status !== 'done').length;
  const openMaintenanceCount = plan.maintenance.filter((m) => m.status !== 'resolved').length;
  const activeAutomationCount = plan.monetization.automations.filter(
    (a) => a.status === 'active'
  ).length;
  const funnelStepCount = plan.funnelBuilder.pages.length;
  const leadCount = plan.pipeline.leads.length;

  if (publicSiteMode === 'converter') {
    return (
      <>
        <UsdUgxConverter standalone onOpenWorkspace={handleCloseFullWebsite} />
        <OfflineIndicator />
      </>
    );
  }

  if (publicSiteMode === 'apex') {
    return (
      <>
        <ApexFunnelWebsite
          plan={plan}
          onCapturePublicLead={handleCapturePublicLead}
          onOpenWorkspace={handleCloseFullWebsite}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] text-[#111827]">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        openTaskCount={openTaskCount}
        openMaintenanceCount={openMaintenanceCount}
        activeAutomationCount={activeAutomationCount}
        funnelStepCount={funnelStepCount}
        leadCount={leadCount}
        onExportPlan={() => exportPlanAsJson(plan)}
        onResetPlan={handleResetPlan}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Contextual Header */}
        <header className="h-16 bg-white border-b border-[#E2E6EC] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#4B5563] hover:bg-slate-100 hover:text-[#111827] transition-colors shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#6B7280] whitespace-nowrap">Project Plan</span>
              <span className="text-[#CBD5E1]" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-[#111827] truncate">
                {VIEW_LABEL[activeView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={handleOpenFullWebsite}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] bg-white text-[#111827] text-xs sm:text-sm font-medium hover:bg-[#F7F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#1E3A5F]" />
              <span className="hidden sm:inline">Live Website</span>
            </button>
            {activeView !== 'assistant' && (
              <button
                type="button"
                onClick={() => setAssistantDrawerOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs sm:text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Ask JARVIS</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-8 py-8">
          {activeView === 'overview' && (
            <OverviewView
              plan={plan}
              selectedModel={selectedModel}
              onUpdateMeta={handleUpdateMeta}
              onNavigate={setActiveView}
              onOpenNewTask={() => handleOpenNewTask()}
              onToggleTaskDone={handleToggleTaskDone}
              onApplyProjectLaunch={handleApplyProjectLaunch}
            />
          )}

          {activeView === 'website' && (
            <WebsiteHubView
              plan={plan}
              publicLeadsCount={publicLeads.length}
              recentWebsiteLeads={publicLeads}
              onOpenFullWebsite={handleOpenFullWebsite}
              onNavigateToLeads={() => setActiveView('leads')}
            />
          )}

          {activeView === 'roadmap' && (
            <RoadmapView
              plan={plan}
              onUpdatePhaseStatus={handleUpdatePhaseStatus}
              onToggleDeliverable={handleToggleDeliverable}
              onAddDeliverable={handleAddDeliverable}
              onDeleteDeliverable={handleDeleteDeliverable}
              onViewPhaseTasks={handleViewPhaseTasks}
              onLoadMonetizationPlan={handleLoadMonetizationPlan}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'tasks' && (
            <TasksView
              plan={plan}
              selectedModel={selectedModel}
              initialPhaseFilter={roadmapPhaseFilter}
              onClearInitialPhaseFilter={() => setRoadmapPhaseFilter('')}
              onOpenNewTask={handleOpenNewTask}
              onEditTask={handleEditTask}
              onMoveTask={handleMoveTask}
              onAddSuggestedTasks={handleAddSuggestedTasks}
            />
          )}

          {activeView === 'monetization' && (
            <MonetizationView
              monetization={plan.monetization}
              selectedModel={selectedModel}
              onUpdateStrategy={handleUpdateMonetizationStrategy}
              onUpdateStage={handleUpdateFunnelStage}
              onUpdateTier={handleUpdatePricingTier}
              onAddAutomation={handleAddAutomation}
              onUpdateAutomationStatus={handleUpdateAutomationStatus}
              onDeleteAutomation={handleDeleteAutomation}
              onApplyDraft={handleApplyFunnelDraft}
              onCreateTaskFromItem={handleCreateTaskFromMonetization}
              customerEmails={plan.pipeline.leads
                .filter((l) => l.status === 'customer')
                .map((l) => l.contact.trim().toLowerCase())}
              onPaymentsSynced={handleSyncStripePayments}
            />
          )}

          {activeView === 'builder' && (
            <FunnelBuilderView
              builder={plan.funnelBuilder}
              leads={plan.pipeline.leads}
              onUpdateBuilder={handleUpdateFunnelBuilder}
              onAddLead={handleAddLead}
              onUpdateLeadStatus={handleUpdateLeadStatus}
              onDeleteLead={handleDeleteLead}
            />
          )}

          {activeView === 'leads' && (
            <LeadsFunnelView
              plan={plan}
              selectedModel={selectedModel}
              onUpdateCapturePage={handleUpdateCapturePage}
              onAddLead={handleAddLead}
              onUpdateLeadStatus={handleUpdateLeadStatus}
              onDeleteLead={handleDeleteLead}
              onUpdateChannelStatus={handleUpdateChannelStatus}
              onToggleChannelAction={handleToggleChannelAction}
              onUpdateNurtureStep={handleUpdateNurtureStep}
              onUpdateFulfillmentMessage={handleUpdateFulfillmentMessage}
              onToggleFulfillmentStep={handleToggleFulfillmentStep}
            />
          )}

          {activeView === 'docs' && <GoogleDocsView plan={plan} />}

          {activeView === 'maintenance' && (
            <MaintenanceView
              items={plan.maintenance}
              onAddItem={handleAddMaintenance}
              onUpdateStatus={handleUpdateMaintenanceStatus}
              onDeleteItem={handleDeleteMaintenance}
            />
          )}

          {activeView === 'assistant' && (
            <JarvisChat
              plan={plan}
              messages={messages}
              apiStatus={apiStatus}
              selectedModel={selectedModel}
              onSelectModel={setSelectedModel}
              onAddMessage={handleAddMessage}
              onClearMessages={handleClearMessages}
            />
          )}
        </main>
      </div>

      {/* Task Create/Edit Modal */}
      <TaskModal
        open={taskModalOpen}
        editingTask={editingTask}
        phases={plan.phases}
        objectives={plan.objectives}
        defaultPhaseId={modalDefaultPhase}
        onClose={() => setTaskModalOpen(false)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />

      {/* Slide-over JARVIS Assistant Drawer */}
      {assistantDrawerOpen && activeView !== 'assistant' && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close assistant drawer backdrop"
            onClick={() => setAssistantDrawerOpen(false)}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] cursor-pointer"
          />
          <div className="relative w-full max-w-md h-full bg-white shadow-2xl border-l border-[#E2E6EC]">
            <JarvisChat
              plan={plan}
              messages={messages}
              apiStatus={apiStatus}
              selectedModel={selectedModel}
              onSelectModel={setSelectedModel}
              onAddMessage={handleAddMessage}
              onClearMessages={handleClearMessages}
              compact
              onClose={() => setAssistantDrawerOpen(false)}
            />
          </div>
        </div>
      )}
      <OfflineIndicator />
    </div>
  );
}
