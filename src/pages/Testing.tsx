// Testování (UC03: F20, F21) a chyby pro developery (F22, F23)
import { useState } from 'react'
import {
  Alert, Box, Button, Card, CardContent, Chip, FormControl, FormControlLabel, FormHelperText, FormLabel,
  Radio, RadioGroup, Stack, TextField, Typography,
} from '@mui/material'
import { useParams } from 'react-router-dom'
import { Empty, Ext, In, PageTitle, Section, StateChip, useNotify } from '../components/common'
import { BUG_COMPONENT_LABEL, BUG_STATE_LABEL, ROLE_LABEL } from '../data/content'
import { canTest, endTest, fixBug, logBug } from '../process/engine'
import { useCurrentUser, useDb } from '../store/db'
import type { BugComponent } from '../types'
import { BugTable } from './Projects'

export function TestPage() {
  const { id } = useParams()
  const db = useDb()
  const user = useCurrentUser()
  const notify = useNotify()
  const [form, setForm] = useState<{ description: string; steps: string; component: BugComponent | '' }>({ description: '', steps: '', component: '' })
  const [errors, setErrors] = useState<{ description?: boolean; component?: boolean }>({})
  const p = db.projects.find((x) => x.id === id)
  if (!p) return <Alert severity="error">Projekt nenalezen.</Alert>
  if (user.role !== 'tester') return <Alert severity="warning">Testování provádí tester.</Alert>

  const ready = canTest(db, p.id)
  const bugs = db.bugs.filter((b) => b.projectId === p.id)
  const logged = bugs.filter((b) => b.state === 'logged')
  const lastApi = db.reports.filter((r) => r.projectId === p.id && r.phase === 'api').at(-1)

  const save = () => {
    setErrors({ description: !form.description.trim(), component: !form.component })
    const r = logBug(p.id, form)
    if (!r.ok) return
    setForm({ description: '', steps: '', component: '' })
  }

  const finish = () => {
    const r = endTest(p.id)
    if (!r.ok) return notify(r.error, 'error')
    notify(logged.length ? 'Chyby předány developerům.' : 'Test bez chyb – finální verze publikována klientovi.')
  }

  return (
    <>
      <PageTitle title={`Testování – ${p.name}`} subtitle={<>Verze k testu: <Ext href={lastApi?.previewUrl ?? ''} /></>} />

      {!ready && (
        <Alert severity="info" sx={{ mt: 2 }}>
          {p.state === 'testing' ? 'Čeká se na opravy developerů.' : 'Projekt není ve fázi testování.'}
        </Alert>
      )}

      {ready && (
        <>
          <Section title="Zapsat chybu">
            <Stack sx={{ gap: 2 }}>
              <TextField label="Popis chyby" value={form.description} required error={errors.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })} />
              <TextField label="Kroky k reprodukci" value={form.steps} multiline minRows={2}
                onChange={(e) => setForm({ ...form, steps: e.target.value })} />
              <FormControl error={errors.component} required>
                <FormLabel>Komponenta</FormLabel>
                <RadioGroup row value={form.component} onChange={(e) => setForm({ ...form, component: e.target.value as BugComponent })}>
                  <FormControlLabel value="frontend" control={<Radio />} label="Frontend" />
                  <FormControlLabel value="backend" control={<Radio />} label="Backend" />
                </RadioGroup>
                {errors.component && <FormHelperText>Bez komponenty chybu nelze uložit.</FormHelperText>}
              </FormControl>
              <Box><Button variant="contained" onClick={save}>Uložit chybu</Button></Box>
            </Stack>
          </Section>

          <Section title={`Zapsané chyby (${logged.length})`}
            action={<Button variant="contained" color={logged.length ? 'warning' : 'success'} onClick={finish}>Ukončit test</Button>}>
            {logged.length ? <BugTable bugs={logged} /> : <Empty>Zatím žádná chyba. Ukončením testu bez chyb se publikuje finální verze klientovi.</Empty>}
          </Section>
        </>
      )}

      <Section title="Všechny chyby projektu"><BugTable bugs={bugs} /></Section>
    </>
  )
}

/** Chyby přidělené přihlášenému developerovi – vidí jen svou komponentu */
export function MyBugs() {
  const db = useDb()
  const user = useCurrentUser()
  const notify = useNotify()
  if (user.role !== 'frontend' && user.role !== 'backend') return <Alert severity="warning">Stránka je pro developery.</Alert>
  const open = db.bugs.filter((b) => b.state === 'assigned' && b.assigneeId === user.id)

  return (
    <>
      <PageTitle title="Moje chyby" subtitle={`${ROLE_LABEL[user.role]} · jen chyby komponenty ${BUG_COMPONENT_LABEL[user.role]}`} />
      <Section>
        {!open.length && <Empty>Žádné chyby k opravě.</Empty>}
        <Stack sx={{ gap: 1.5 }}>
          {open.map((b) => {
            const p = db.projects.find((x) => x.id === b.projectId)
            return (
              <Card key={b.id} variant="outlined">
                <CardContent>
                  <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Typography sx={{ fontWeight: 600 }}>{b.id}</Typography>
                    <StateChip state={b.state} label={BUG_STATE_LABEL[b.state]} />
                    <Chip size="small" variant="outlined" label={BUG_COMPONENT_LABEL[b.component]} />
                    {p && <In to={`/projects/${p.id}`}>{p.name}</In>}
                  </Stack>
                  <Typography sx={{ mt: 1 }}>{b.description}</Typography>
                  {b.steps && <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-line', mt: 0.5 }}>{b.steps}</Typography>}
                  <Button variant="contained" sx={{ mt: 1.5 }} onClick={() => {
                    const r = fixBug(b.id, user.id)
                    notify(r.ok ? `Chyba ${b.id} opravena.` : r.error, r.ok ? 'success' : 'error')
                  }}>Označit jako opravenou</Button>
                </CardContent>
              </Card>
            )
          })}
        </Stack>
      </Section>
    </>
  )
}
