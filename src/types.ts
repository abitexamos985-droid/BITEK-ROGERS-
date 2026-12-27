export type Owner = 'Rogers' | 'JARVIS';

export type TaskPriority = 'high' | 'medium' | 'low';

export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type PhaseStatus = 'upcoming' | 'active' | 'completed';

export type MaintenanceCategory = 'monitoring' | 'bug_fix' | 'feedback' | 'expansion';

export type MaintenanceStatus = 'open' | 'in_review' | 'resolved';

export type WorkspaceView =
  | 'overview'
  | 'website'
  | 'roadmap'
  | 'tasks'
  | 'monetization'
  | 'builder'
  | 'leads'
  | 'docs'
  | 'maintenance'
  | 'assistant';

export type FunnelBlockType =
  | 'hero'
  | 'benefits'
  | 'form'
  | 'survey'
  | 'calendar'
  | 'offer'
  | 'faq';

export interface FunnelBlockItem {
  id: string;
  title: string;
  detail: string;
}

export interface FunnelBlock {
  id: string;
  type: FunnelBlockType;
  visible: boolean;
  eyebrow: string;
  headline: string;
  subheadline: string;
  ctaText: string;
  ctaUrl: string;
  priceLabel: string;
  items: FunnelBlockItem[];
}

export interface FunnelStepPage {
  id: string;
  name: string;
  slug: string;
  blocks: FunnelBlock[];
}

export interface SurveyQuestion {
  id: string;
  prompt: string;
  options: string[];
}

export interface SurveyResponseRecord {
  id: string;
  leadName: string;
  contact: string;
  answers: Array<{ question: string; answer: string }>;
  submittedAt: string;
}

export type BookingStatus = 'scheduled' | 'confirmed' | 'completed' | 'no_show';

export interface CalendarConfig {
  title: string;
  durationMinutes: number;
  days: string[];
  timeSlots: string[];
}

export interface BookingRecord {
  id: string;
  leadName: string;
  contact: string;
  day: string;
  timeSlot: string;
  notes: string;
  status: BookingStatus;
  createdAt: string;
}

export interface ReminderTemplate {
  id: string;
  triggerLabel: string;
  channel: 'email' | 'sms' | 'whatsapp';
  subject: string;
  body: string;
  enabled: boolean;
}

export interface FunnelBuilderState {
  activeTemplateId: string;
  funnelName: string;
  customDomain: string;
  pages: FunnelStepPage[];
  surveyQuestions: SurveyQuestion[];
  surveyResponses: SurveyResponseRecord[];
  calendar: CalendarConfig;
  bookings: BookingRecord[];
  reminders: ReminderTemplate[];
}

export type LeadStatus = 'new' | 'nurturing' | 'qualified' | 'customer';

export type AcquisitionChannelStatus = 'not_started' | 'testing' | 'active';

export interface LeadRecord {
  id: string;
  name: string;
  contact: string;
  contactType: 'email' | 'whatsapp';
  source: string;
  goalNote: string;
  status: LeadStatus;
  createdAt: string;
}

export interface CapturePageConfig {
  eyebrow: string;
  headline: string;
  subheadline: string;
  leadMagnetTitle: string;
  leadMagnetBullets: string[];
  ctaText: string;
  paymentLinkUrl: string;
  bookingLinkUrl: string;
}

export interface AcquisitionChannel {
  id: string;
  name: string;
  summary: string;
  weeklyCadence: string;
  status: AcquisitionChannelStatus;
  actions: Array<{ id: string; text: string; done: boolean }>;
}

export interface NurtureStep {
  id: string;
  dayLabel: string;
  title: string;
  channel: 'email' | 'whatsapp';
  subject: string;
  body: string;
  active: boolean;
}

export interface FulfillmentConfig {
  welcomeMessage: string;
  steps: Array<{ id: string; text: string; done: boolean }>;
}

export interface CustomerPipelineState {
  capturePage: CapturePageConfig;
  channels: AcquisitionChannel[];
  nurtureSteps: NurtureStep[];
  fulfillment: FulfillmentConfig;
  leads: LeadRecord[];
}

export type FunnelStageStatus = 'planned' | 'building' | 'live';

export type AutomationStatus = 'planned' | 'active' | 'paused';

export interface MonetizationStrategy {
  targetAudience: string;
  coreOffer: string;
  positioning: string;
  monthlyTraffic: number;
  monthlyChurnPct: number;
}

export interface FunnelStage {
  id: string;
  order: number;
  name: string;
  goal: string;
  channel: string;
  owner: Owner;
  status: FunnelStageStatus;
  conversionRate: number;
  automationNote: string;
}

export interface PricingTier {
  id: string;
  name: string;
  audience: string;
  price: number;
  cadence: string;
  description: string;
  limitNote: string;
}

export interface WorkflowAutomation {
  id: string;
  name: string;
  trigger: string;
  action: string;
  channel: string;
  stageId: string;
  owner: Owner;
  status: AutomationStatus;
}

export interface MonetizationPlan {
  strategy: MonetizationStrategy;
  stages: FunnelStage[];
  tiers: PricingTier[];
  automations: WorkflowAutomation[];
}

export interface FunnelDraftResponse {
  strategyNote: string;
  stages: Array<{
    name: string;
    goal: string;
    channel: string;
    owner: Owner;
    conversionRate: number;
    automationNote: string;
  }>;
  automations: Array<{
    name: string;
    trigger: string;
    action: string;
    channel: string;
    owner: Owner;
  }>;
}

export interface ProjectMeta {
  title: string;
  overview: string;
  vision: string;
}

export interface CoreObjective {
  id: string;
  number: string;
  title: string;
  summary: string;
  domain: string;
}

export interface PhaseDeliverable {
  id: string;
  text: string;
  completed: boolean;
}

export interface ProjectPhase {
  id: string;
  number: string;
  title: string;
  summary: string;
  status: PhaseStatus;
  deliverables: PhaseDeliverable[];
}

export interface ProjectTask {
  id: string;
  code: string;
  title: string;
  description: string;
  owner: Owner;
  priority: TaskPriority;
  status: TaskStatus;
  phaseId: string;
  objectiveId: string;
  dueDate: string;
  createdAt: string;
}

export interface MaintenanceItem {
  id: string;
  title: string;
  category: MaintenanceCategory;
  status: MaintenanceStatus;
  priority: TaskPriority;
  owner: Owner;
  notes: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  model?: string;
}

export interface ProjectPlanState {
  meta: ProjectMeta;
  objectives: CoreObjective[];
  phases: ProjectPhase[];
  tasks: ProjectTask[];
  maintenance: MaintenanceItem[];
  monetization: MonetizationPlan;
  pipeline: CustomerPipelineState;
  funnelBuilder: FunnelBuilderState;
}

export interface ModelOption {
  id: string;
  label: string;
  description: string;
  tier: 'standard' | 'paid' | 'custom';
}

export interface ApiStatus {
  configured: boolean;
  model: string;
  models: ModelOption[];
}

export interface SuggestedTaskDraft {
  title: string;
  description: string;
  priority: TaskPriority;
  owner: Owner;
  phaseId: string;
  objectiveId: string;
}

export interface ProjectLaunchResponse {
  summary: string;
  meta: ProjectMeta;
  capturePage: {
    headline: string;
    subheadline: string;
    leadMagnetTitle: string;
    leadMagnetBullets: string[];
    ctaText: string;
  };
  funnelHero: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    ctaText: string;
  };
  welcomeSubject: string;
  welcomeBody: string;
  tasks: Array<{
    title: string;
    description: string;
    owner: Owner;
    priority: TaskPriority;
  }>;
  model: string;
}

export interface StripePaymentRecord {
  id: string;
  eventId: string;
  sessionId: string;
  customerEmail: string;
  customerName: string;
  amount: number;
  currency: string;
  status: 'captured';
  eventType: string;
  createdAt: string;
}

export interface PaymentsSummaryResponse {
  webhookConfigured: boolean;
  secretKeyConfigured: boolean;
  webhookPath: string;
  totalAmountUsd: number;
  count: number;
  payments: StripePaymentRecord[];
}

export interface EnvironmentVariableStatus {
  name: string;
  scope: 'public' | 'secret';
  configured: boolean;
  value: string | null;
}

export interface IntegrationsStatusResponse {
  geminiConfigured: boolean;
  stripeSecretConfigured: boolean;
  stripeWebhookConfigured: boolean;
  lemonSqueezyConfigured?: boolean;
  paypalConfigured?: boolean;
  resendConfigured?: boolean;
  calComConfigured: boolean;
  calComUrl: string;
  outreachConfigured: boolean;
  variables?: EnvironmentVariableStatus[];
}

export type FulfillmentProvider = 'stripe' | 'lemonsqueezy' | 'paypal';

export interface FulfillmentRecordView {
  id: string;
  provider: FulfillmentProvider;
  mode: 'live' | 'sandbox';
  eventId: string;
  eventType: string;
  customerEmail: string;
  customerName: string;
  amount: number;
  currency: string;
  assetName: string;
  emailStatus: 'sent' | 'preview_only' | 'queued_no_provider' | 'failed';
  emailNote: string;
  tokenPreview: string;
  accessPath: string;
  accessUrl: string;
  createdAt: string;
}

export interface FulfillmentSummaryResponse {
  baseUrl: string;
  providers: Record<FulfillmentProvider, { configured: boolean; webhookUrl: string }>;
  emailConfigured: boolean;
  totalLiveUsd: number;
  liveCount: number;
  sandboxCount: number;
  records: FulfillmentRecordView[];
}

export interface SandboxTestResponse {
  ok: boolean;
  checks: Array<{ step: string; passed: boolean; detail: string }>;
  record: FulfillmentRecordView;
}

export type TriggerEventKey =
  | 'lead.captured'
  | 'survey.submitted'
  | 'booking.created'
  | 'booking.no_show'
  | 'payment.verified'
  | 'customer.day30';

export interface AutomationTriggerRule {
  id: string;
  eventKey: TriggerEventKey;
  name: string;
  delayLabel: string;
  channel: string;
  actionSummary: string;
  enabled: boolean;
  runCount: number;
  lastFiredAt: string | null;
}

export interface AutomationTriggerLog {
  id: string;
  eventKey: TriggerEventKey;
  ruleName: string;
  mode: 'live' | 'test';
  target: string;
  detail: string;
  status: 'executed' | 'skipped_disabled' | 'queued_no_email' | 'failed';
  createdAt: string;
}

export type FollowUpJobStatus =
  | 'scheduled'
  | 'sent'
  | 'cancelled_paid'
  | 'queued_no_email'
  | 'failed';

export interface ScheduledFollowUpJob {
  id: string;
  recipient: string;
  stepLabel: string;
  subject: string;
  kind: 'sales_drip' | 'retention';
  eventKey: TriggerEventKey;
  dueAt: string;
  status: FollowUpJobStatus;
  createdAt: string;
}

export interface TriggersResponse {
  emailConfigured: boolean;
  rules: AutomationTriggerRule[];
  logs: AutomationTriggerLog[];
  queue?: ScheduledFollowUpJob[];
}

