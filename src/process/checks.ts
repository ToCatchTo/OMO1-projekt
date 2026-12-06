// Automatické kontroly – Service Tasky F1, F3, F9, F24
import { HANDOVER_CHECKLIST } from '../data/content'
import type { CheckResult, ClientContent, Handover, Project, Report } from '../types'

const isUrl = (v: string) => /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v.trim())
const isPrUrl = (v: string) =>
  /^https:\/\/(github\.com|gitlab\.com|bitbucket\.org)\/\S+\/(pull|merge_requests|pull-requests)\/\d+\/?$/i.test(v.trim())

/** F1 – Validate handover against checklist: vrací chybějící položky */
export function validateHandover(h: Handover): string[] {
  const missing = HANDOVER_CHECKLIST.filter((i) => !h.checklist[i.id]).map((i) => i.label)
  if (!isUrl(h.figmaUrl) || !h.figmaUrl.includes('figma.com')) missing.unshift('Platný odkaz na Figmu')
  return missing
}

/** F3 – Check client content in portal: vrací chybějící části obsahu stránky */
export function checkContent(c: ClientContent): string[] {
  const missing: string[] = []
  if (!c.texts.trim()) missing.push('texty')
  if (!c.images.trim()) missing.push('obrázky')
  if (!c.seoKeywords.trim()) missing.push('SEO klíčová slova')
  return missing
}

/** F24 – Run API contract tests: vrací endpointy, které neodpovídají kontraktu (F25) */
export function runContractTests(project: Project): string[] {
  return project.endpoints.filter((e) => !e.matchesContract).map((e) => `${e.method} ${e.path}`)
}

/** F9 – Run automated checks nad odevzdaným reportem */
export function runAutomatedChecks(report: Report, project: Project, failedEndpoints: string[]): CheckResult[] {
  const missingPages = project.pages.filter((p) => !report.donePages.includes(p))
  const checks: CheckResult[] = [
    {
      id: 'pr',
      label: 'Odkaz na pull request má platný formát',
      passed: isPrUrl(report.prUrl),
      detail: isPrUrl(report.prUrl) ? undefined : 'Očekává se URL pull requestu (GitHub / GitLab / Bitbucket).',
    },
    { id: 'preview', label: 'URL náhledu je vyplněná a platná', passed: isUrl(report.previewUrl) },
    {
      id: 'pages',
      label: 'Hotové všechny stránky z designu',
      passed: missingPages.length === 0,
      detail: missingPages.length ? `Chybí: ${missingPages.join(', ')}` : undefined,
    },
  ]
  if (report.phase === 'api') {
    checks.push({
      id: 'contract',
      label: 'API odpovídá kontraktu',
      passed: failedEndpoints.length === 0,
      detail: failedEndpoints.length ? `Neodpovídá: ${failedEndpoints.join(', ')}` : undefined,
    })
  }
  return checks
}
