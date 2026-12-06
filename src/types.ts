// Datové entity podle kapitoly 4 zadání

export type Role = 'pm' | 'designer' | 'frontend' | 'backend' | 'tester' | 'client'

export interface User {
  id: string
  name: string
  role: Role
  clientId?: string // jen pro roli klient
}

export interface Client {
  id: string
  name: string
}

/** Záznam historie stavů reportu – kdo, kdy, co (NF5) */
export interface HistoryEntry {
  at: number
  by: string // id uživatele nebo 'system'
  state?: string
  text: string
  task?: string // název tasku z TO-BE modelu
}

// ---------- Projekt ----------
export type ProjectState =
  | 'handover_check' // Kontrola předávky
  | 'development' // Vývoj
  | 'testing' // Testování
  | 'client_approval' // Schvalování klientem
  | 'handed_over' // Předán k nasazení

/** Kde se proces uvnitř vývoje právě nachází */
export type DevStep = 'static' | 'responsive' | 'preview' | 'api'

/** Endpoint API kontraktu – vstup pro kontraktové testy (F24) */
export interface ApiEndpoint {
  method: string
  path: string
  /** Simulace backendu – zda endpoint odpovídá kontraktu */
  matchesContract: boolean
}

export interface Project {
  id: string
  name: string
  clientId: string
  pmId: string
  figmaUrl: string
  repoUrl: string
  pages: string[] // stránky z designu
  endpoints: ApiEndpoint[]
  state: ProjectState
  devStep: DevStep
}

// ---------- Předávka designu ----------
export type HandoverState = 'draft' | 'submitted' | 'verified' | 'incomplete'

export interface Handover {
  projectId: string
  designerId: string
  figmaUrl: string
  checklist: Record<string, boolean>
  missingItems: string[]
  state: HandoverState
}

// ---------- Obsah od klienta ----------
export type ContentState = 'checking' | 'complete' | 'requested' | 'delivered'

export interface ClientContent {
  id: string
  projectId: string
  page: string
  texts: string
  images: string
  seoKeywords: string
  state: ContentState
  requestedAt?: number // pro urgenci F5
  reminderSent: boolean
}

// ---------- Report ----------
export type ReportPhase = 'static' | 'responsive' | 'api'
export type ReportState = 'submitted' | 'auto_check' | 'accepted' | 'manual_review' | 'returned'

export interface CheckResult {
  id: string
  label: string
  passed: boolean
  detail?: string
}

export interface DmnResult {
  ruleId: string
  path: 'return' | 'accept' | 'review_designer' | 'review_pm'
  reason: string
}

export interface Report {
  id: string
  projectId: string
  phase: ReportPhase
  authorId: string
  prUrl: string
  previewUrl: string
  donePages: string[]
  designDeviations: string
  scopeChange: string
  checks: CheckResult[]
  dmn?: DmnResult
  reviewerId?: string
  decision?: 'accepted' | 'returned'
  justification?: string
  state: ReportState
  submittedAt: number
  history: HistoryEntry[]
}

// ---------- Verze pro klienta ----------
export type VersionType = 'preview' | 'final'
export type VersionState = 'published' | 'approved' | 'commented'

export interface ClientVersion {
  id: string
  projectId: string
  type: VersionType
  url: string
  publishedAt: number
  dueAt: number // lhůta odpovědi
  state: VersionState
}

export interface ClientComment {
  id: string
  versionId: string
  text: string
  location: string // místo na stránce
  jiraKey: string
}

// ---------- Chyba ----------
export type BugComponent = 'frontend' | 'backend'
export type BugState = 'logged' | 'assigned' | 'fixed' | 'verified'

export interface Bug {
  id: string
  projectId: string
  description: string
  steps: string
  component: BugComponent
  assigneeId?: string
  state: BugState
}

/** Zpráva v klientském portálu – žádost o obsah (F4) a urgence (F5) */
export interface PortalMessage {
  id: string
  clientId: string
  projectId: string
  kind: 'content_request' | 'reminder'
  text: string
  at: number
}

export interface DbState {
  version: number
  clockOffset: number // posun simulovaného času v ms
  counters: Record<string, number>
  users: User[]
  clients: Client[]
  projects: Project[]
  handovers: Handover[]
  contents: ClientContent[]
  reports: Report[]
  versions: ClientVersion[]
  comments: ClientComment[]
  bugs: Bug[]
  messages: PortalMessage[]
}
