// Formuláře: nový projekt (vstup procesu) a předávka designu (F1, F2)
import { useState } from 'react'
import {
  Alert, Box, Button, Checkbox, FormControlLabel, FormGroup, MenuItem, Stack, TextField, Typography,
} from '@mui/material'
import { useNavigate, useParams } from 'react-router-dom'
import { PageTitle, Section, StateChip, useNotify } from '../components/common'
import { HANDOVER_CHECKLIST, HANDOVER_STATE_LABEL } from '../data/content'
import { createProject, submitHandover } from '../process/engine'
import { getGuide, setGuide, useCurrentUser, useDb } from '../store/db'
import { GuideFill } from '../guide/GuidePanel'
import { DEMO_PROJECT, demoHandover } from '../guide/demo'

const splitLines = (v: string) => v.split(/[\n,]/).map((s) => s.trim()).filter(Boolean)

export function NewProject() {
  const db = useDb()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const notify = useNotify()
  const [f, setF] = useState({ name: '', clientId: db.clients[0].id, figmaUrl: '', repoUrl: '', pages: '', endpoints: '' })
  const [error, setError] = useState('')
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  if (user.role !== 'pm') return <Alert severity="warning">Projekt zakládá projektový manažer.</Alert>

  const submit = () => {
    const endpoints = splitLines(f.endpoints).map((line) => {
      const [method, path] = line.split(/\s+/)
      return { method: (method ?? 'GET').toUpperCase(), path: path ?? '/' }
    })
    const r = createProject({
      name: f.name, clientId: f.clientId, pmId: user.id, figmaUrl: f.figmaUrl, repoUrl: f.repoUrl,
      pages: splitLines(f.pages), endpoints,
    })
    if (!r.ok) return setError(r.error)
    if (getGuide().enabled) setGuide({ projectId: r.id ?? null })
    notify('Projekt založen.')
    navigate(`/projects/${r.id}`)
  }

  return (
    <>
      <PageTitle title="Nový projekt" subtitle="Požadavky klienta – vstup procesu" />
      <Section>
        <Stack sx={{ gap: 2, maxWidth: 640 }}>
          <TextField label="Název projektu" value={f.name} onChange={set('name')} required />
          <TextField select label="Klient" value={f.clientId} onChange={set('clientId')}>
            {db.clients.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <TextField label="Odkaz na Figmu" value={f.figmaUrl} onChange={set('figmaUrl')} placeholder="https://www.figma.com/design/…" />
          <TextField label="Odkaz na repozitář" value={f.repoUrl} onChange={set('repoUrl')} placeholder="https://github.com/…" />
          <TextField label="Stránky webu (každá na řádek)" value={f.pages} onChange={set('pages')} multiline minRows={2} />
          <TextField label="API endpointy (např. GET /api/content, každý na řádek)" value={f.endpoints} onChange={set('endpoints')} multiline minRows={2} />
          {error && <Alert severity="error">{error}</Alert>}
          <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
            <GuideFill onFill={() => { setF({ ...DEMO_PROJECT }); setError('') }} />
            <Button variant="contained" onClick={submit}>Založit projekt</Button>
          </Stack>
        </Stack>
      </Section>
    </>
  )
}

export function HandoverForm() {
  const { id } = useParams()
  const db = useDb()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const notify = useNotify()
  const p = db.projects.find((x) => x.id === id)
  const h = db.handovers.find((x) => x.projectId === id)
  const [checklist, setChecklist] = useState<Record<string, boolean>>(h?.checklist ?? {})
  const [figma, setFigma] = useState(h?.figmaUrl ?? '')

  if (!p || !h) return <Alert severity="error">Projekt nenalezen.</Alert>
  const editable = user.role === 'designer' && (h.state === 'draft' || h.state === 'incomplete')
  const missing = new Set(h.missingItems)

  const submit = () => {
    submitHandover(p.id, checklist, figma)
    notify('Předávka odevzdána a ověřena proti checklistu.', 'info')
    navigate(`/projects/${p.id}`)
  }

  return (
    <>
      <PageTitle
        title={h.state === 'incomplete' ? 'Doplnit chybějící položky předávky' : 'Předávka designu'}
        subtitle={p.name}
        action={<StateChip size="medium" state={h.state} label={HANDOVER_STATE_LABEL[h.state]} />}
      />
      {h.state === 'incomplete' && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>Chybějící položky z checklistu:</Typography>
          <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>{h.missingItems.map((m) => <li key={m}>{m}</li>)}</Box>
        </Alert>
      )}
      <Section title="Předávací checklist">
        <TextField fullWidth label="Odkaz na Figmu" value={figma} onChange={(e) => setFigma(e.target.value)}
          disabled={!editable} error={missing.has('Platný odkaz na Figmu')} />
        <FormGroup sx={{ mt: 1.5 }}>
          {HANDOVER_CHECKLIST.map((i) => (
            <FormControlLabel key={i.id} disabled={!editable}
              control={<Checkbox checked={!!checklist[i.id]} onChange={(e) => setChecklist({ ...checklist, [i.id]: e.target.checked })} />}
              label={<Typography color={missing.has(i.label) && !checklist[i.id] ? 'error' : 'inherit'}>{i.label}</Typography>} />
          ))}
        </FormGroup>
        {editable ? (
          <Stack direction="row" sx={{ gap: 1, mt: 2, flexWrap: 'wrap' }}>
            <GuideFill onFill={() => { const d = demoHandover(); setChecklist(d.checklist); setFigma(d.figmaUrl) }} />
            <Button variant="contained" onClick={submit}>{h.state === 'draft' ? 'Předat design' : 'Odevzdat doplněnou předávku'}</Button>
          </Stack>
        ) : <Alert severity="info" sx={{ mt: 2 }}>Předávku upravuje grafický designér ve stavu Neodevzdaná nebo Neúplná.</Alert>}
      </Section>
    </>
  )
}
