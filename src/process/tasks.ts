// Odvození „Mých úkolů" (User Tasky TO-BE modelu) z aktuálního stavu dat
import { REPORT_PHASE_LABEL } from '../data/content'
import type { DbState, User } from '../types'
import { canTest, phaseForStep } from './engine'

export interface UserTask {
  key: string
  title: string
  projectId: string
  to: string
  urgent?: boolean
}

export function tasksForUser(db: DbState, user: User): UserTask[] {
  const out: UserTask[] = []

  // UC02 – ruční kontrola reportu
  db.reports
    .filter((r) => r.state === 'manual_review' && r.reviewerId === user.id)
    .forEach((r) => out.push({
      key: `review-${r.id}`, title: `Posoudit report ${r.id} – ${REPORT_PHASE_LABEL[r.phase]}`,
      projectId: r.projectId, to: `/reports/${r.id}`,
    }))

  if (user.role === 'designer') {
    db.handovers.forEach((h) => {
      if (h.state === 'draft') out.push({
        key: `ho-${h.projectId}`, title: 'Předat design s checklistem', projectId: h.projectId, to: `/projects/${h.projectId}/handover`,
      })
      if (h.state === 'incomplete') out.push({
        key: `ho-${h.projectId}`, title: 'Doplnit chybějící položky předávky', projectId: h.projectId,
        to: `/projects/${h.projectId}/handover`, urgent: true,
      })
    })
  }

  if (user.role === 'frontend') {
    db.projects.forEach((p) => {
      const phase = phaseForStep(p)
      if (!phase) return
      const open = db.reports.find((r) => r.projectId === p.id && r.phase === phase && r.state !== 'accepted')
      if (!open) out.push({
        key: `rep-${p.id}`, title: `Odevzdat report: ${REPORT_PHASE_LABEL[phase]}`, projectId: p.id, to: `/projects/${p.id}/report`,
      })
      else if (open.state === 'returned') out.push({
        key: `rep-${open.id}`, title: `Opravit vrácený report ${open.id}`, projectId: p.id, to: `/reports/${open.id}`, urgent: true,
      })
    })
  }

  if (user.role === 'frontend' || user.role === 'backend') {
    db.bugs
      .filter((b) => b.state === 'assigned' && b.assigneeId === user.id)
      .forEach((b) => out.push({ key: `bug-${b.id}`, title: `Opravit chybu ${b.id}: ${b.description}`, projectId: b.projectId, to: '/bugs' }))
  }

  if (user.role === 'tester') {
    db.projects.filter((p) => canTest(db, p.id)).forEach((p) => out.push({
      key: `test-${p.id}`, title: 'Otestovat web a zapsat chyby', projectId: p.id, to: `/projects/${p.id}/test`,
    }))
  }

  if (user.role === 'pm') {
    db.projects.filter((p) => p.state === 'client_approval' && p.pmId === user.id).forEach((p) => {
      const final = db.versions.filter((v) => v.projectId === p.id && v.type === 'final').at(-1)
      if (final?.state === 'approved') out.push({
        key: `deploy-${p.id}`, title: 'Předat schválenou verzi k nasazení', projectId: p.id, to: `/projects/${p.id}`,
      })
    })
  }

  return out
}
