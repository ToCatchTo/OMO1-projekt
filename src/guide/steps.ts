// Výpočet aktuálního kroku průvodce z reálného stavu projektu
import type { DbState, Report, ReportPhase } from '../types'

export const MILESTONES = [
  'Založit projekt',
  'Předat design',
  'Dodat obsah',
  'Report statické verze',
  'Report responzivity a SEO',
  'Schválit náhled',
  'Report napojení na API',
  'Otestovat web',
  'Schválit finální verzi',
  'Předat k nasazení',
]

export interface GuideAction {
  milestone: number // index do MILESTONES, MILESTONES.length = hotovo
  userId?: string
  route?: string
  text: string
  waiting?: boolean
}

const PHASE_MILESTONE: Record<ReportPhase, number> = { static: 3, responsive: 4, api: 6 }
const PHASE_LABEL: Record<ReportPhase, string> = {
  static: 'statické verze', responsive: 'responzivity a SEO', api: 'napojení na API',
}

function reportAction(phase: ReportPhase, projectId: string, r: Report | undefined): GuideAction {
  const milestone = PHASE_MILESTONE[phase]
  if (!r) return {
    milestone, userId: 'u-fe', route: `/projects/${projectId}/report`,
    text: `Frontend developer odevzdá report ${PHASE_LABEL[phase]}. Klikni na „Vyplnit ukázkově" a pak „Odevzdat report".`,
  }
  if (r.state === 'submitted' || r.state === 'auto_check') return {
    milestone, userId: 'u-fe', route: `/reports/${r.id}`, waiting: true,
    text: 'Systém spouští automatické kontroly a vyhodnocuje DMN tabulku. Počkej pár sekund.',
  }
  if (r.state === 'returned') return {
    milestone, userId: 'u-fe', route: `/reports/${r.id}`,
    text: 'Report byl vrácen. V části „Opravit a odevzdat znovu" klikni na „Vyplnit ukázkově" a odevzdej znovu.',
  }
  return {
    milestone, userId: r.reviewerId, route: `/reports/${r.id}`,
    text: `DMN poslala report k ruční kontrole (${r.dmn?.reason.toLowerCase()}). Kontrolor klikne na „Přijmout".`,
  }
}

export function guideAction(db: DbState, projectId: string | null): GuideAction {
  const p = projectId ? db.projects.find((x) => x.id === projectId) : undefined
  if (!p) return {
    milestone: 0, userId: 'u-pm', route: '/projects/new',
    text: 'Projektový manažer založí projekt s požadavky klienta. Klikni na „Vyplnit ukázkově" a pak „Založit projekt".',
  }
  const h = db.handovers.find((x) => x.projectId === p.id)
  const clientUser = db.users.find((u) => u.clientId === p.clientId)?.id

  if (p.state === 'handover_check') {
    if (h?.state === 'draft' || h?.state === 'incomplete') return {
      milestone: 1, userId: 'u-des', route: `/projects/${p.id}/handover`,
      text: h.state === 'draft'
        ? 'Designér předá design s checklistem. Klikni na „Vyplnit ukázkově" a pak „Předat design". Systém předávku ověří a od klienta vyžádá obsah.'
        : 'Kontrola našla chybějící položky. Designér je doplní – „Vyplnit ukázkově" a odevzdat znovu.',
    }
    return {
      milestone: 2, userId: clientUser, route: `/portal/${p.id}`,
      text: 'Klient v portálu dodá chybějící obsah. U každé stránky klikni na „Vyplnit ukázkově" a „Odeslat obsah".',
    }
  }

  if (p.state === 'development') {
    if (p.devStep === 'preview') return {
      milestone: 5, userId: clientUser, route: `/portal/${p.id}`,
      text: 'Náhled je v klientském portálu. Klient klikne na „Schválit náhled".',
    }
    const phase = p.devStep as ReportPhase
    const r = db.reports.filter((x) => x.projectId === p.id && x.phase === phase && x.state !== 'accepted').at(-1)
    return reportAction(phase, p.id, r)
  }

  if (p.state === 'testing') {
    const assigned = db.bugs.find((b) => b.projectId === p.id && b.state === 'assigned')
    if (assigned) return {
      milestone: 7, userId: assigned.assigneeId, route: '/bugs',
      text: 'Developer opraví přidělenou chybu tlačítkem „Označit jako opravenou". Pak tester testuje znovu.',
    }
    return {
      milestone: 7, userId: 'u-test', route: `/projects/${p.id}/test`,
      text: 'Tester klikne na „Ukončit test". Bez zapsaných chyb se klientovi publikuje finální verze.',
    }
  }

  if (p.state === 'client_approval') {
    const final = db.versions.filter((v) => v.projectId === p.id && v.type === 'final').at(-1)
    if (final?.state === 'approved') return {
      milestone: 9, userId: p.pmId, route: `/projects/${p.id}`,
      text: 'Klient schválil. PM v „Moje akce" klikne na „Předat k nasazení".',
    }
    return { milestone: 8, userId: clientUser, route: `/portal/${p.id}`, text: 'Klient klikne na „Schválit finální verzi".' }
  }

  return {
    milestone: MILESTONES.length, userId: p.pmId, route: `/projects/${p.id}`,
    text: 'Proces je dokončený – projekt je předán k nasazení.',
  }
}
