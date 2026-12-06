// Klientský portál – obsah (F4, F5), schválení a komentáře verzí (F15–F18), NF1
import { useState } from 'react'
import {
  Alert, Box, Button, Card, CardActionArea, Chip, IconButton, MenuItem, Stack, TextField, Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import LockIcon from '@mui/icons-material/Lock'
import { Link, useParams } from 'react-router-dom'
import { Empty, PageTitle, Section, StateChip, useNotify } from '../components/common'
import { PROJECT_STATE_LABEL } from '../data/content'
import { checkContent } from '../process/checks'
import { clientDecision, deliverContent } from '../process/engine'
import { formatDate, formatDateTime } from '../process/time'
import { useCurrentUser, useDb } from '../store/db'
import { GuideFill } from '../guide/GuidePanel'
import { demoContent } from '../guide/demo'
import type { ClientContent, ClientVersion, Project } from '../types'

export function PortalHome() {
  const db = useDb()
  const user = useCurrentUser()
  if (user.role !== 'client') return <Alert severity="info">Klientský portál je určen klientům.</Alert>
  // NF1 – klient vidí jen své projekty
  const projects = db.projects.filter((p) => p.clientId === user.clientId)
  const messages = db.messages.filter((m) => m.clientId === user.clientId).sort((a, b) => b.at - a.at)

  return (
    <>
      <PageTitle title="Moje projekty" subtitle={db.clients.find((c) => c.id === user.clientId)?.name} />
      <Section>
        {!projects.length && <Empty>Zatím nemáte žádný projekt.</Empty>}
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}>
          {projects.map((p) => (
            <Card key={p.id} variant="outlined">
              <CardActionArea component={Link} to={`/portal/${p.id}`} sx={{ p: 2 }}>
                <Typography sx={{ fontWeight: 600 }}>{p.name}</Typography>
                <Box sx={{ mt: 1 }}><StateChip state={p.state} label={PROJECT_STATE_LABEL[p.state]} /></Box>
              </CardActionArea>
            </Card>
          ))}
        </Box>
      </Section>
      {messages.length > 0 && (
        <Section title="Zprávy">
          {messages.map((m) => (
            <Box key={m.id} sx={{ mt: 1.5, '&:first-of-type': { mt: 0 } }}>
              <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
                <Typography variant="caption" color="text.secondary">{formatDateTime(m.at)}</Typography>
                {m.kind === 'reminder' && <Chip size="small" color="error" label="Urgence" />}
              </Stack>
              <Typography variant="body2">{m.text} <Link to={`/portal/${m.projectId}`}>Otevřít</Link></Typography>
            </Box>
          ))}
        </Section>
      )}
    </>
  )
}

export function PortalProject() {
  const { id } = useParams()
  const db = useDb()
  const user = useCurrentUser()
  const p = db.projects.find((x) => x.id === id)

  if (user.role !== 'client') return <Alert severity="info">Klientský portál je určen klientům.</Alert>
  // NF1 – přístup jen k vlastním projektům
  if (!p || p.clientId !== user.clientId) {
    return (
      <Alert severity="error" icon={<LockIcon />} sx={{ mt: 2 }}>
        <Typography sx={{ fontWeight: 600 }}>Přístup odepřen</Typography>
        Tento projekt nepatří vašemu účtu. <Link to="/portal">Zpět na moje projekty</Link>
      </Alert>
    )
  }

  const requested = db.contents.filter((c) => c.projectId === p.id && c.state === 'requested')
  const open = db.versions.filter((v) => v.projectId === p.id && v.state === 'published')

  return (
    <>
      <PageTitle title={p.name} subtitle={<Link to="/portal">← Moje projekty</Link>}
        action={<StateChip size="medium" state={p.state} label={PROJECT_STATE_LABEL[p.state]} />} />
      {open.map((v) => <VersionDecision key={v.id} version={v} project={p} />)}
      {requested.length > 0 && (
        <Section title="Potřebujeme od vás obsah">
          <Stack sx={{ gap: 2 }}>{requested.map((c) => <ContentForm key={c.id} content={c} />)}</Stack>
        </Section>
      )}
      {!open.length && !requested.length && <Section><Empty>Momentálně od vás nic nepotřebujeme.</Empty></Section>}
    </>
  )
}

function ContentForm({ content }: { content: ClientContent }) {
  const notify = useNotify()
  const [f, setF] = useState({ texts: content.texts, images: content.images, seoKeywords: content.seoKeywords })
  return (
    <Card variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography sx={{ fontWeight: 600 }}>Stránka: {content.page}</Typography>
        {content.reminderSent && <Chip size="small" color="error" label="Urgence" />}
      </Stack>
      <Typography variant="body2" color="warning.main">Chybí: {checkContent(content).join(', ')}</Typography>
      <Stack sx={{ gap: 1.5, mt: 1.5 }}>
        <TextField label="Texty" multiline minRows={2} value={f.texts} onChange={(e) => setF({ ...f, texts: e.target.value })} />
        <TextField label="Obrázky" value={f.images} onChange={(e) => setF({ ...f, images: e.target.value })} />
        <TextField label="SEO klíčová slova" value={f.seoKeywords} onChange={(e) => setF({ ...f, seoKeywords: e.target.value })} />
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
          <GuideFill onFill={() => setF(demoContent(content.page))} />
          <Button variant="contained" color="secondary" onClick={() => { deliverContent(content.id, f); notify('Obsah odeslán.') }}>Odeslat obsah</Button>
        </Stack>
      </Stack>
    </Card>
  )
}

/** Schválení / komentáře k náhledu nebo finální verzi (NF3 – vše na jedné kartě) */
function VersionDecision({ version, project }: { version: ClientVersion; project: Project }) {
  const user = useCurrentUser()
  const notify = useNotify()
  const [rows, setRows] = useState([{ location: project.pages[0], text: '' }])
  const [error, setError] = useState('')
  const isFinal = version.type === 'final'

  const send = (decision: 'approve' | 'comment') => {
    const r = clientDecision(version.id, decision, rows, user.id)
    if (!r.ok) return setError(r.error)
    notify(decision === 'approve' ? 'Děkujeme za schválení.' : 'Komentáře odeslány.')
  }

  return (
    <Section title={isFinal ? 'Finální verze ke schválení' : 'Náhled ke schválení'}>
      <Typography variant="body2">
        Odkaz: <a href={version.url} target="_blank" rel="noreferrer">{version.url}</a> · odpověď prosíme do <b>{formatDate(version.dueAt)}</b>
      </Typography>
      <Button variant="contained" color="success" sx={{ mt: 2 }} onClick={() => send('approve')}>
        {isFinal ? 'Schválit finální verzi' : 'Schválit náhled'}
      </Button>
      <Typography variant="subtitle2" sx={{ mt: 3 }}>Nebo napište, co upravit:</Typography>
      {rows.map((row, i) => (
        <Stack key={i} direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1, mt: 1.5 }}>
          <TextField select size="small" label="Kde" value={row.location} sx={{ minWidth: 150 }}
            onChange={(e) => setRows(rows.map((r, j) => j === i ? { ...r, location: e.target.value } : r))}>
            {project.pages.map((l) => <MenuItem key={l} value={l}>{l}</MenuItem>)}
          </TextField>
          <TextField size="small" fullWidth label="Co upravit" value={row.text}
            onChange={(e) => { setError(''); setRows(rows.map((r, j) => j === i ? { ...r, text: e.target.value } : r)) }} />
          {rows.length > 1 && <IconButton aria-label="Odebrat komentář" onClick={() => setRows(rows.filter((_, j) => j !== i))}><DeleteIcon /></IconButton>}
        </Stack>
      ))}
      {error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
      <Stack direction="row" sx={{ gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
        <Button startIcon={<AddIcon />} onClick={() => setRows([...rows, { location: project.pages[0], text: '' }])}>Další komentář</Button>
        <Button variant="contained" color="secondary" onClick={() => send('comment')}>Odeslat komentáře</Button>
      </Stack>
    </Section>
  )
}
