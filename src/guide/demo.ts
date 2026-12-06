// Ukázkové hodnoty pro tlačítko „Vyplnit ukázkově" v režimu průvodce
import { HANDOVER_CHECKLIST } from '../data/content'
import type { ReportInput } from '../process/engine'
import type { Project, ReportPhase } from '../types'

export const DEMO_PROJECT = {
  name: 'Demo web',
  clientId: 'c-zrnko',
  figmaUrl: 'https://www.figma.com/design/demo-web',
  repoUrl: 'https://github.com/studio/demo-web',
  pages: 'Úvod\nKontakt',
  endpoints: 'GET /api/content\nPOST /api/contact',
}

export const demoHandover = () => ({
  figmaUrl: DEMO_PROJECT.figmaUrl,
  checklist: Object.fromEntries(HANDOVER_CHECKLIST.map((i) => [i.id, true])),
})

export const demoContent = (page: string) => ({
  texts: `Úvodní texty pro stránku ${page}.`,
  images: `${page.toLowerCase()}-hero.jpg`,
  seoKeywords: `kavárna zrnko, ${page.toLowerCase()}`,
})

const PR_NUMBER: Record<ReportPhase, number> = { static: 1, responsive: 2, api: 3 }

export const demoReport = (p: Project, phase: ReportPhase): ReportInput => ({
  prUrl: `${p.repoUrl || DEMO_PROJECT.repoUrl}/pull/${PR_NUMBER[phase]}`,
  previewUrl: `https://${p.id.toLowerCase()}-preview.vercel.app`,
  donePages: p.pages,
  designDeviations: '',
  scopeChange: '',
})
