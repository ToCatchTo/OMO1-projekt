// Procesní engine – přechody stavů podle TO-BE modelu
import {
  CLIENT_RESPONSE_WORKDAYS, HANDOVER_CHECKLIST, PHASE_TASK, REMINDER_AFTER_WORKDAYS, REPORT_STATE_LABEL, TASK,
} from '../data/content'
import { getDb, now, updateDb } from '../store/db'
import type { BugComponent, DbState, HistoryEntry, Project, ReportPhase, VersionType } from '../types'
import { checkContent, runAutomatedChecks, runContractTests, validateHandover } from './checks'
import { evaluateDmn } from './dmn'
import { addWorkdays, workdaysBetween } from './time'

// ---------- Pomocné funkce ----------
const nextId = (db: DbState, prefix: string) => {
  db.counters[prefix] = (db.counters[prefix] ?? 0) + 1
  return db.counters[prefix]
}

const entry = (by: string, text: string, task?: string, state?: string): HistoryEntry => ({
  at: now(), by, text, task, state,
})

const findProject = (db: DbState, id: string) => db.projects.find((x) => x.id === id)!
const userByRole = (db: DbState, role: string) => db.users.find((u) => u.role === role)!

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string }
const fail = (error: string): ActionResult => ({ ok: false, error })

// ---------- Vstup procesu: projekt s požadavky klienta ----------
export interface NewProjectInput {
  name: string
  clientId: string
  pmId: string
  figmaUrl: string
  repoUrl: string
  pages: string[]
  endpoints: { method: string; path: string }[]
}

export function createProject(input: NewProjectInput): ActionResult {
  if (!input.name.trim()) return fail('Vyplňte název projektu.')
  if (!input.pages.length) return fail('Zadejte alespoň jednu stránku.')
  let id = ''
  updateDb((db) => {
    id = `P${nextId(db, 'project')}`
    db.projects.push({
      id,
      name: input.name.trim(),
      clientId: input.clientId,
      pmId: input.pmId,
      figmaUrl: input.figmaUrl.trim(),
      repoUrl: input.repoUrl.trim(),
      pages: input.pages,
      endpoints: input.endpoints.map((e) => ({ ...e, matchesContract: true })),
      state: 'handover_check',
      devStep: 'static',
    })
    db.handovers.push({
      projectId: id,
      designerId: userByRole(db, 'designer').id,
      figmaUrl: input.figmaUrl.trim(),
      checklist: Object.fromEntries(HANDOVER_CHECKLIST.map((i) => [i.id, false])),
      missingItems: [],
      state: 'draft',
    })
    input.pages.forEach((page) => {
      db.contents.push({
        id: `C${nextId(db, 'content')}`, projectId: id, page,
        texts: '', images: '', seoKeywords: '', state: 'checking', reminderSent: false,
      })
    })
  })
  return { ok: true, id }
}

// ---------- Předávka designu (F1, F2) ----------
export function submitHandover(projectId: string, checklist: Record<string, boolean>, figmaUrl: string): ActionResult {
  updateDb((db) => {
    const h = db.handovers.find((x) => x.projectId === projectId)!
    const p = findProject(db, projectId)
    const isStart = h.state === 'draft'
    h.checklist = checklist
    h.figmaUrl = figmaUrl.trim()
    p.figmaUrl = h.figmaUrl
    h.state = 'submitted'
    // F1 – ověření proti checklistu
    h.missingItems = validateHandover(h)
    h.state = h.missingItems.length ? 'incomplete' : 'verified'
    // F3 – paralelně s ověřením předávky se kontroluje obsah od klienta
    if (isStart) checkProjectContent(db, p)
    tryStartDevelopment(db, p)
  })
  return { ok: true }
}

// ---------- Obsah od klienta (F3, F4, F5) ----------
function checkProjectContent(db: DbState, p: Project) {
  const requested: string[] = []
  db.contents
    .filter((c) => c.projectId === p.id && (c.state === 'checking' || c.state === 'delivered'))
    .forEach((c) => {
      const missing = checkContent(c)
      if (missing.length) {
        c.state = 'requested'
        c.requestedAt = now()
        c.reminderSent = false
        requested.push(`${c.page} (${missing.join(', ')})`)
      } else {
        c.state = 'complete'
      }
    })
  if (requested.length) {
    // F4 – žádost klientovi přes portál
    db.messages.push({
      id: `M${nextId(db, 'message')}`, clientId: p.clientId, projectId: p.id, kind: 'content_request',
      text: `Prosíme o doplnění obsahu: ${requested.join('; ')}.`, at: now(),
    })
  }
}

export function deliverContent(contentId: string, data: { texts: string; images: string; seoKeywords: string }): ActionResult {
  updateDb((db) => {
    const c = db.contents.find((x) => x.id === contentId)!
    Object.assign(c, data)
    c.state = 'delivered'
    const p = findProject(db, c.projectId)
    checkProjectContent(db, p) // dodaný obsah se znovu zkontroluje (F3)
    tryStartDevelopment(db, p)
  })
  return { ok: true }
}

/** F5 – urgence, když klient neodpoví do 3 pracovních dnů */
export function runReminderScheduler() {
  const due = getDb().contents.filter(
    (c) => c.state === 'requested' && !c.reminderSent && c.requestedAt &&
      workdaysBetween(c.requestedAt, now()) >= REMINDER_AFTER_WORKDAYS,
  )
  if (!due.length) return
  updateDb((d) => {
    const byProject = new Map<string, string[]>()
    d.contents.filter((c) => due.some((x) => x.id === c.id)).forEach((c) => {
      c.reminderSent = true
      byProject.set(c.projectId, [...(byProject.get(c.projectId) ?? []), c.page])
    })
    byProject.forEach((pages, projectId) => {
      const p = findProject(d, projectId)
      d.messages.push({
        id: `M${nextId(d, 'message')}`, clientId: p.clientId, projectId, kind: 'reminder',
        text: `Urgence: stále čekáme na obsah stránek ${pages.join(', ')}.`, at: now(),
      })
    })
  })
}

/** Spojení paralelních větví – vývoj začne, až je předávka ověřená a obsah úplný */
function tryStartDevelopment(db: DbState, p: Project) {
  if (p.state !== 'handover_check') return
  const h = db.handovers.find((x) => x.projectId === p.id)
  if (h?.state === 'verified' && db.contents.filter((c) => c.projectId === p.id).every((c) => c.state === 'complete')) {
    p.state = 'development'
    p.devStep = 'static'
  }
}

// ---------- Reporty (F6–F12, F24, F25) ----------
export interface ReportInput {
  prUrl: string
  previewUrl: string
  donePages: string[]
  designDeviations: string
  scopeChange: string
}

export const phaseForStep = (p: Project): ReportPhase | null =>
  p.state === 'development' && p.devStep !== 'preview' ? p.devStep : null

export function submitReport(projectId: string, input: ReportInput, by: string): ActionResult {
  const db = getDb()
  const p = db.projects.find((x) => x.id === projectId)
  const phase = p && phaseForStep(p)
  if (!phase) return fail('Projekt teď nečeká na report.')
  if (db.reports.some((r) => r.projectId === projectId && r.phase === phase && r.state !== 'accepted'))
    return fail('Pro tuto fázi už existuje rozpracovaný report.')
  let id = ''
  updateDb((d) => {
    id = `R${nextId(d, 'report')}`
    d.reports.push({
      id, projectId, phase, authorId: by, ...input,
      checks: [], state: 'submitted', submittedAt: now(),
      history: [entry(by, 'Report odevzdán.', PHASE_TASK[phase], REPORT_STATE_LABEL.submitted)],
    })
  })
  scheduleProcessing(id)
  return { ok: true, id }
}

/** Vrácený → Odevzdaný */
export function resubmitReport(reportId: string, input: ReportInput, by: string): ActionResult {
  const r = getDb().reports.find((x) => x.id === reportId)
  if (!r || r.state !== 'returned') return fail('Report nelze znovu odevzdat.')
  updateDb((d) => {
    const rep = d.reports.find((x) => x.id === reportId)!
    Object.assign(rep, input, {
      state: 'submitted', submittedAt: now(), checks: [],
      dmn: undefined, reviewerId: undefined, decision: undefined, justification: undefined,
    })
    rep.history.push(entry(by, 'Opravený report odevzdán znovu.', PHASE_TASK[rep.phase], REPORT_STATE_LABEL.submitted))
  })
  scheduleProcessing(reportId)
  return { ok: true, id: reportId }
}

const scheduled = new Set<string>()
/** Kontroly běží asynchronně – simulace zpracování na serveru (NF2) */
export function scheduleProcessing(reportId: string) {
  if (scheduled.has(reportId)) return
  scheduled.add(reportId)
  setTimeout(() => {
    updateDb((d) => {
      const r = d.reports.find((x) => x.id === reportId)
      if (!r || r.state !== 'submitted') return
      r.state = 'auto_check'
      r.history.push(entry('system', 'Spuštěny automatické kontroly.', TASK.autoChecks, REPORT_STATE_LABEL.auto_check))
    })
    setTimeout(() => {
      scheduled.delete(reportId)
      processReport(reportId)
    }, 1400)
  }, 600)
}

function processReport(reportId: string) {
  updateDb((d) => {
    const r = d.reports.find((x) => x.id === reportId)
    if (!r || (r.state !== 'auto_check' && r.state !== 'submitted')) return
    const p = findProject(d, r.projectId)

    // F24 – u napojení na API nejdřív kontraktové testy
    const failed = r.phase === 'api' ? runContractTests(p) : []
    if (r.phase === 'api') {
      r.history.push(entry('system', failed.length
        ? `Kontraktové testy: neodpovídá ${failed.join(', ')}.`
        : 'Kontraktové testy: API odpovídá kontraktu.', TASK.contractTests))
    }

    // F9 – automatické kontroly
    r.checks = runAutomatedChecks(r, p, failed)
    const passed = r.checks.every((c) => c.passed)
    r.history.push(entry('system', passed ? 'Všechny kontroly prošly.'
      : `Neprošlo ${r.checks.filter((c) => !c.passed).length} kontrol.`, TASK.autoChecks))

    // F10 – DMN
    const dmn = evaluateDmn({
      checksPassed: passed,
      scopeChange: !!r.scopeChange.trim(),
      designDeviations: !!r.designDeviations.trim(),
    })
    r.dmn = dmn
    if (dmn.path === 'return') {
      r.state = 'returned'
      r.justification = r.checks.filter((c) => !c.passed).map((c) => c.label + (c.detail ? ` – ${c.detail}` : '')).join('\n')
      r.history.push(entry('system', `${dmn.ruleId}: ${dmn.reason}.`, TASK.dmn, REPORT_STATE_LABEL.returned))
    } else if (dmn.path === 'accept') {
      r.state = 'accepted'
      r.decision = 'accepted'
      r.history.push(entry('system', `${dmn.ruleId}: ${dmn.reason}.`, TASK.dmn, REPORT_STATE_LABEL.accepted))
      onReportAccepted(d, r.projectId, r.phase, r.previewUrl)
    } else {
      r.state = 'manual_review'
      r.reviewerId = dmn.path === 'review_pm' ? p.pmId : userByRole(d, 'designer').id
      r.history.push(entry('system', `${dmn.ruleId}: ${dmn.reason}.`, TASK.dmn, REPORT_STATE_LABEL.manual_review))
    }
  })
}

/** UC02 – rozhodnutí kontrolora (F11, F12) */
export function reviewReport(reportId: string, decision: 'accepted' | 'returned', justification: string, by: string): ActionResult {
  const r = getDb().reports.find((x) => x.id === reportId)
  if (!r || r.state !== 'manual_review') return fail('Report není v ruční kontrole.')
  if (r.reviewerId !== by) return fail('Report vám není přidělen.')
  if (decision === 'returned' && !justification.trim()) return fail('Při vrácení je odůvodnění povinné.')
  updateDb((d) => {
    const rep = d.reports.find((x) => x.id === reportId)!
    rep.decision = decision
    rep.justification = justification.trim() || undefined
    rep.state = decision
    rep.history.push(entry(by, decision === 'accepted'
      ? (justification.trim() ? `Přijato: ${justification.trim()}` : 'Report přijat.')
      : `Vráceno: ${justification.trim()}`, TASK.review, REPORT_STATE_LABEL[decision]))
    if (decision === 'accepted') onReportAccepted(d, rep.projectId, rep.phase, rep.previewUrl)
  })
  return { ok: true }
}

function onReportAccepted(d: DbState, projectId: string, phase: ReportPhase, previewUrl: string) {
  const p = findProject(d, projectId)
  if (phase === 'static') p.devStep = 'responsive'
  else if (phase === 'responsive') publishVersion(d, p, 'preview', previewUrl) // F13
  else p.state = 'testing'
}

// ---------- Verze pro klienta (F13–F19) ----------
function publishVersion(d: DbState, p: Project, type: VersionType, url: string) {
  d.versions.push({
    id: `V${nextId(d, 'version')}`, projectId: p.id, type, url,
    publishedAt: now(), dueAt: addWorkdays(now(), CLIENT_RESPONSE_WORKDAYS), state: 'published',
  })
  if (type === 'preview') p.devStep = 'preview'
  else p.state = 'client_approval'
}

export function clientDecision(
  versionId: string,
  decision: 'approve' | 'comment',
  comments: { text: string; location: string }[],
  by: string,
): ActionResult {
  const db = getDb()
  const v = db.versions.find((x) => x.id === versionId)
  if (!v || v.state !== 'published') return fail('K této verzi už bylo rozhodnuto.')
  const user = db.users.find((u) => u.id === by)
  if (user?.clientId !== db.projects.find((x) => x.id === v.projectId)?.clientId) return fail('K tomuto projektu nemáte přístup.')
  const valid = comments.filter((c) => c.text.trim())
  if (decision === 'comment' && !valid.length) return fail('Napište alespoň jeden komentář.')

  updateDb((d) => {
    const ver = d.versions.find((x) => x.id === versionId)!
    const p = findProject(d, ver.projectId)
    if (decision === 'approve') {
      ver.state = 'approved'
      if (ver.type === 'preview') p.devStep = 'api'
      return
    }
    ver.state = 'commented'
    // F19 – z komentářů se automaticky založí úkoly v Jiře
    valid.forEach((c) => d.comments.push({
      id: `K${nextId(d, 'comment')}`, versionId, text: c.text.trim(), location: c.location,
      jiraKey: `WEB-${100 + nextId(d, 'jira')}`,
    }))
    // připomínky zapracuje developer v reportu příslušné fáze
    if (ver.type === 'preview') p.devStep = 'responsive'
    else { p.state = 'development'; p.devStep = 'api' }
  })
  return { ok: true }
}

// ---------- Testování (F20–F23) ----------
/** Tester může testovat, když je projekt v testování a developeři nemají rozpracované chyby */
export const canTest = (db: DbState, projectId: string) =>
  db.projects.find((p) => p.id === projectId)?.state === 'testing' &&
  !db.bugs.some((b) => b.projectId === projectId && b.state === 'assigned')

export function logBug(projectId: string, data: { description: string; steps: string; component: BugComponent | '' }): ActionResult {
  if (!canTest(getDb(), projectId)) return fail('Projekt teď není připravený k testu.')
  if (!data.description.trim()) return fail('Vyplňte popis chyby.')
  if (!data.component) return fail('Zvolte komponentu – bez ní chybu nelze uložit.')
  updateDb((d) => {
    d.bugs.push({
      id: `B${nextId(d, 'bug')}`, projectId, description: data.description.trim(), steps: data.steps.trim(),
      component: data.component as BugComponent, state: 'logged',
    })
  })
  return { ok: true }
}

export function endTest(projectId: string): ActionResult {
  if (!canTest(getDb(), projectId)) return fail('Projekt teď není připravený k testu.')
  updateDb((d) => {
    const p = findProject(d, projectId)
    const bugs = d.bugs.filter((b) => b.projectId === projectId)
    const logged = bugs.filter((b) => b.state === 'logged')
    if (logged.length) {
      // F22, F23 – chyby se přidělí developerovi podle komponenty
      logged.forEach((b) => { b.state = 'assigned'; b.assigneeId = userByRole(d, b.component).id })
      return
    }
    // test bez nových chyb – opravené chyby jsou ověřené a publikuje se finální verze (F14)
    bugs.filter((b) => b.state === 'fixed').forEach((b) => { b.state = 'verified' })
    const lastApi = d.reports.filter((r) => r.projectId === projectId && r.phase === 'api').at(-1)
    publishVersion(d, p, 'final', lastApi?.previewUrl ?? '')
  })
  return { ok: true }
}

export function fixBug(bugId: string, by: string): ActionResult {
  const b = getDb().bugs.find((x) => x.id === bugId)
  if (!b || b.state !== 'assigned' || b.assigneeId !== by) return fail('Chybu nelze označit jako opravenou.')
  updateDb((d) => { d.bugs.find((x) => x.id === bugId)!.state = 'fixed' })
  return { ok: true }
}

// ---------- Předání k nasazení (F26) ----------
export function handOverToDeployment(projectId: string, by: string): ActionResult {
  const db = getDb()
  const p = db.projects.find((x) => x.id === projectId)
  const final = db.versions.filter((v) => v.projectId === projectId && v.type === 'final').at(-1)
  if (!p || p.state !== 'client_approval' || final?.state !== 'approved') return fail('Předat lze jen verzi schválenou klientem.')
  if (p.pmId !== by) return fail('Předání zaznamenává PM projektu.')
  updateDb((d) => { findProject(d, projectId).state = 'handed_over' })
  return { ok: true }
}

// ---------- Simulace ----------
export function advanceClock(workdays: number) {
  updateDb((d) => {
    const current = Date.now() + d.clockOffset
    d.clockOffset += addWorkdays(current, workdays) - current
  })
  runReminderScheduler()
}

export function toggleEndpoint(projectId: string, index: number) {
  updateDb((d) => {
    const ep = findProject(d, projectId).endpoints[index]
    ep.matchesContract = !ep.matchesContract
  })
}

/** Po načtení dokončí zpracování reportů přerušených reloadem */
export function resumePending() {
  getDb().reports.filter((r) => r.state === 'submitted' || r.state === 'auto_check').forEach((r) => scheduleProcessing(r.id))
  runReminderScheduler()
}
