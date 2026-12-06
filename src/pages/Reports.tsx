// Reporty – odevzdání (UC01: F6–F8), výsledky kontrol a DMN (F9, F10, F24, F25), posouzení (UC02: F11, F12)
import { useState } from 'react'
import {
  Alert, Box, Button, Checkbox, FormControlLabel, FormGroup, LinearProgress, Stack, TextField, Typography,
} from '@mui/material'
import { useNavigate, useParams } from 'react-router-dom'
import { ChecksList, Ext, Field, HistoryList, In, PageTitle, Section, StateChip, useNotify } from '../components/common'
import { REPORT_PHASE_LABEL, REPORT_STATE_LABEL } from '../data/content'
import { DMN_PATH_LABEL } from '../process/dmn'
import { phaseForStep, resubmitReport, reviewReport, submitReport, type ReportInput } from '../process/engine'
import { formatDateTime } from '../process/time'
import { useCurrentUser, useDb, useUserName } from '../store/db'
import { GuideFill } from '../guide/GuidePanel'
import { demoReport } from '../guide/demo'
import type { Project, ReportPhase } from '../types'

/** Formulář reportu – stejný pro všechny fáze, nové i opakované odevzdání */
function ReportFormFields({ project, phase, initial, onSubmit, submitLabel }: {
  project: Project
  phase: ReportPhase
  initial: ReportInput
  onSubmit: (v: ReportInput) => void
  submitLabel: string
}) {
  const [v, setV] = useState<ReportInput>(initial)
  const set = <K extends keyof ReportInput>(k: K, val: ReportInput[K]) => setV({ ...v, [k]: val })

  return (
    <Stack sx={{ gap: 2 }}>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: '1fr 1fr' } }}>
        <TextField label="Odkaz na pull request" value={v.prUrl} onChange={(e) => set('prUrl', e.target.value)} required
          helperText="např. https://github.com/studio/projekt/pull/42" />
        <TextField label="URL náhledu" value={v.previewUrl} onChange={(e) => set('previewUrl', e.target.value)} required
          helperText="např. https://projekt-preview.vercel.app" />
      </Box>
      <Box>
        <Typography variant="subtitle2">Hotové stránky</Typography>
        <FormGroup row>
          {project.pages.map((pg) => (
            <FormControlLabel key={pg} label={pg} control={
              <Checkbox checked={v.donePages.includes(pg)}
                onChange={(e) => set('donePages', e.target.checked ? [...v.donePages, pg] : v.donePages.filter((x) => x !== pg))} />
            } />
          ))}
        </FormGroup>
      </Box>
      <TextField label="Odchylky od designu" value={v.designDeviations} onChange={(e) => set('designDeviations', e.target.value)}
        multiline minRows={2} helperText="Nechte prázdné, pokud žádné nejsou." />
      <TextField label="Změna rozsahu" value={v.scopeChange} onChange={(e) => set('scopeChange', e.target.value)}
        multiline minRows={2} helperText="Nechte prázdné, pokud žádná není." />
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
        <GuideFill onFill={() => setV(demoReport(project, phase))} />
        <Button variant="contained" size="large" onClick={() => onSubmit(v)}>{submitLabel}</Button>
      </Stack>
    </Stack>
  )
}

/** UC01 – nový report */
export function NewReport() {
  const { id } = useParams()
  const db = useDb()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const notify = useNotify()
  const p = db.projects.find((x) => x.id === id)
  if (!p) return <Alert severity="error">Projekt nenalezen.</Alert>
  const phase = phaseForStep(p)
  if (user.role !== 'frontend') return <Alert severity="warning">Report odevzdává frontend developer.</Alert>
  if (!phase) return <Alert severity="info">Projekt teď nečeká na žádný report.</Alert>

  return (
    <>
      <PageTitle title={`Report: ${REPORT_PHASE_LABEL[phase]}`} subtitle={p.name} />
      <Section>
        <ReportFormFields project={p} phase={phase} submitLabel="Odevzdat report"
          initial={{ prUrl: '', previewUrl: '', donePages: [], designDeviations: '', scopeChange: '' }}
          onSubmit={(v) => {
            const r = submitReport(p.id, v, user.id)
            if (!r.ok) return notify(r.error, 'error')
            navigate(`/reports/${r.id}`)
          }} />
      </Section>
    </>
  )
}

export function ReportDetail() {
  const { id } = useParams()
  const db = useDb()
  const user = useCurrentUser()
  const name = useUserName()
  const notify = useNotify()
  const r = db.reports.find((x) => x.id === id)
  const [justification, setJustification] = useState('')
  const [justError, setJustError] = useState(false)
  if (!r) return <Alert severity="error">Report nenalezen.</Alert>
  const p = db.projects.find((x) => x.id === r.projectId)!
  const running = r.state === 'submitted' || r.state === 'auto_check'
  const isReviewer = r.state === 'manual_review' && r.reviewerId === user.id

  const decide = (decision: 'accepted' | 'returned') => {
    if (decision === 'returned' && !justification.trim()) { setJustError(true); return }
    const res = reviewReport(r.id, decision, justification, user.id)
    if (!res.ok) return notify(res.error, 'error')
    notify(decision === 'accepted' ? 'Report přijat.' : 'Report vrácen developerovi.')
    setJustification('')
  }

  return (
    <>
      <PageTitle
        title={`Report ${r.id} – ${REPORT_PHASE_LABEL[r.phase]}`}
        subtitle={<><In to={`/projects/${p.id}`}>{p.name}</In> · {name(r.authorId)} · {formatDateTime(r.submittedAt)}</>}
        action={<StateChip size="medium" state={r.state} label={REPORT_STATE_LABEL[r.state]} />}
      />

      {running && (
        <Alert severity="info" sx={{ mt: 2 }}>
          Probíhají automatické kontroly…
          <LinearProgress sx={{ mt: 1 }} />
        </Alert>
      )}
      {r.state === 'returned' && (
        <Alert severity="error" sx={{ mt: 2 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>Report vrácen k opravě{r.reviewerId ? ` (${name(r.reviewerId)})` : ''}:</Typography>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-line', mt: 0.5 }}>{r.justification}</Typography>
        </Alert>
      )}

      {isReviewer && (
        <Section title="Posouzení reportu">
          <Alert severity="warning" icon={false}><b>Důvod ruční kontroly:</b> {r.dmn?.reason}</Alert>
          <TextField fullWidth multiline minRows={2} sx={{ mt: 2 }} label="Odůvodnění"
            value={justification} onChange={(e) => { setJustification(e.target.value); setJustError(false) }}
            error={justError} helperText={justError ? 'Při vrácení je odůvodnění povinné.' : 'Povinné při vrácení.'} />
          <Stack direction="row" sx={{ gap: 1, mt: 2 }}>
            <Button variant="contained" color="success" onClick={() => decide('accepted')}>Přijmout</Button>
            <Button variant="outlined" color="error" onClick={() => decide('returned')}>Vrátit s odůvodněním</Button>
          </Stack>
        </Section>
      )}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: '1fr 1fr' } }}>
        <Section title="Obsah reportu">
          <Field label="Pull request"><Ext href={r.prUrl} /></Field>
          <Field label="Náhled"><Ext href={r.previewUrl} /></Field>
          <Field label="Hotové stránky">{r.donePages.join(', ') || '–'}</Field>
          <Field label="Odchylky od designu"><Box sx={{ whiteSpace: 'pre-line' }}>{r.designDeviations || '–'}</Box></Field>
          <Field label="Změna rozsahu"><Box sx={{ whiteSpace: 'pre-line' }}>{r.scopeChange || '–'}</Box></Field>
        </Section>
        <Section title="Výsledek kontrol">
          {running ? <Typography color="text.secondary">Probíhá…</Typography> : <ChecksList checks={r.checks} />}
          {r.dmn && (
            <Box sx={{ mt: 2 }}>
              <Field label="Další postup (DMN)">{DMN_PATH_LABEL[r.dmn.path]}{r.reviewerId ? ` – ${name(r.reviewerId)}` : ''}</Field>
            </Box>
          )}
        </Section>
      </Box>

      {r.state === 'returned' && user.role === 'frontend' && (
        <Section title="Opravit a odevzdat znovu">
          <ReportFormFields key={r.history.length} project={p} phase={r.phase} submitLabel="Odevzdat opravený report"
            initial={{ prUrl: r.prUrl, previewUrl: r.previewUrl, donePages: r.donePages, designDeviations: r.designDeviations, scopeChange: r.scopeChange }}
            onSubmit={(v) => {
              const res = resubmitReport(r.id, v, user.id)
              if (!res.ok) notify(res.error, 'error')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }} />
        </Section>
      )}

      <Section title="Historie stavů"><HistoryList items={r.history} /></Section>
    </>
  )
}
