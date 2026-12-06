// Centrální soubor s texty, číselníky a názvy tasků z TO-BE modelu
import type {
  BugComponent, BugState, ContentState, HandoverState, ProjectState,
  ReportPhase, ReportState, Role, VersionState, VersionType, DevStep,
} from '../types'

export const ROLE_LABEL: Record<Role, string> = {
  pm: 'Projektový manažer',
  designer: 'Grafický designér',
  frontend: 'Frontend developer',
  backend: 'Backend developer',
  tester: 'Tester',
  client: 'Klient',
}

export const PROJECT_STATE_LABEL: Record<ProjectState, string> = {
  handover_check: 'Kontrola předávky',
  development: 'Vývoj',
  testing: 'Testování',
  client_approval: 'Schvalování klientem',
  handed_over: 'Předán k nasazení',
}
export const PROJECT_STATE_ORDER: ProjectState[] = [
  'handover_check', 'development', 'testing', 'client_approval', 'handed_over',
]

export const DEV_STEP_LABEL: Record<DevStep, string> = {
  static: 'Statická verze',
  responsive: 'Responzivita a SEO',
  preview: 'Náhled u klienta',
  api: 'Napojení na API',
}

export const HANDOVER_STATE_LABEL: Record<HandoverState, string> = {
  draft: 'Neodevzdaná',
  submitted: 'Odevzdaná',
  verified: 'Ověřená',
  incomplete: 'Neúplná',
}

export const CONTENT_STATE_LABEL: Record<ContentState, string> = {
  checking: 'Kontrolovaný',
  complete: 'Úplný',
  requested: 'Vyžádaný',
  delivered: 'Dodaný',
}

export const REPORT_PHASE_LABEL: Record<ReportPhase, string> = {
  static: 'Statická verze',
  responsive: 'Responzivita a SEO',
  api: 'Napojení na API',
}

export const REPORT_STATE_LABEL: Record<ReportState, string> = {
  submitted: 'Odevzdaný',
  auto_check: 'V automatické kontrole',
  accepted: 'Přijatý',
  manual_review: 'V ruční kontrole',
  returned: 'Vrácený',
}

export const VERSION_TYPE_LABEL: Record<VersionType, string> = {
  preview: 'Náhled',
  final: 'Finální verze',
}
export const VERSION_STATE_LABEL: Record<VersionState, string> = {
  published: 'Publikovaná',
  approved: 'Schválená',
  commented: 'Okomentovaná',
}

export const BUG_STATE_LABEL: Record<BugState, string> = {
  logged: 'Zapsaná',
  assigned: 'Přidělená',
  fixed: 'Opravená',
  verified: 'Ověřená',
}
export const BUG_COMPONENT_LABEL: Record<BugComponent, string> = {
  frontend: 'Frontend',
  backend: 'Backend',
}

/** Předávací checklist designu (F1, F2) */
export const HANDOVER_CHECKLIST: { id: string; label: string }[] = [
  { id: 'pages', label: 'Všechny stránky jsou ve Figmě finální' },
  { id: 'responsive', label: 'Mobilní a desktopové varianty stránek' },
  { id: 'styles', label: 'Barvy a typografie definované jako styly' },
  { id: 'components', label: 'Komponenty pojmenované a s variantami' },
  { id: 'states', label: 'Stavy prvků (hover, focus, disabled, chyba)' },
  { id: 'assets', label: 'Exportované ikony a obrázky' },
]

/** Názvy tasků TO-BE modelu – zapisují se do historie reportu (NF5) */
export const TASK = {
  submitStatic: 'Code static version and submit report',
  submitResponsive: 'Implement responsivity and SEO and submit report',
  submitApi: 'Connect frontend to API and submit report',
  contractTests: 'Run API contract tests',
  autoChecks: 'Run automated checks',
  dmn: 'Determine review path',
  review: 'Review report (assigned reviewer)',
} as const

export const PHASE_TASK: Record<ReportPhase, string> = {
  static: TASK.submitStatic,
  responsive: TASK.submitResponsive,
  api: TASK.submitApi,
}

/** Lhůty */
export const REMINDER_AFTER_WORKDAYS = 3 // F5
export const CLIENT_RESPONSE_WORKDAYS = 5 // lhůta odpovědi na verzi

export const JIRA_BASE = 'https://jira.example.com/browse/'
