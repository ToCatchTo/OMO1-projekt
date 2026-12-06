// Seznam projektů a detail projektu (interní pohled)
import {
  Alert, Box, Button, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { Link, useParams } from 'react-router-dom'
import { Empty, Ext, In, PageTitle, Section, StateChip, useNotify } from '../components/common'
import {
  BUG_COMPONENT_LABEL, BUG_STATE_LABEL, CONTENT_STATE_LABEL, DEV_STEP_LABEL, HANDOVER_STATE_LABEL, JIRA_BASE,
  PROJECT_STATE_LABEL, REPORT_PHASE_LABEL, REPORT_STATE_LABEL, VERSION_STATE_LABEL, VERSION_TYPE_LABEL,
} from '../data/content'
import { canTest, handOverToDeployment, phaseForStep } from '../process/engine'
import { formatDate } from '../process/time'
import { useCurrentUser, useDb, useUserName } from '../store/db'
import type { DbState, Project, User } from '../types'

export function ProjectList() {
  const db = useDb()
  const user = useCurrentUser()
  return (
    <>
      <PageTitle title="Projekty" action={user.role === 'pm' && (
        <Button variant="contained" startIcon={<AddIcon />} component={Link} to="/projects/new">Nový projekt</Button>
      )} />
      <Section>
        {!db.projects.length ? <Empty>Zatím žádný projekt.</Empty> : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow><TableCell>Projekt</TableCell><TableCell>Klient</TableCell><TableCell>Stav</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {db.projects.map((p) => (
                  <TableRow key={p.id} hover>
                    <TableCell><In to={`/projects/${p.id}`}>{p.name}</In></TableCell>
                    <TableCell>{db.clients.find((c) => c.id === p.clientId)?.name}</TableCell>
                    <TableCell><StateChip state={p.state} label={PROJECT_STATE_LABEL[p.state]} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Section>
    </>
  )
}

/** Akce aktuálního uživatele v projektu */
function ProjectActions({ p, db, user }: { p: Project; db: DbState; user: User }) {
  const notify = useNotify()
  const h = db.handovers.find((x) => x.projectId === p.id)
  const phase = phaseForStep(p)
  const openReport = phase && db.reports.find((r) => r.projectId === p.id && r.phase === phase && r.state !== 'accepted')
  const finalV = db.versions.filter((v) => v.projectId === p.id && v.type === 'final').at(-1)

  const items: React.ReactNode[] = []
  if (user.role === 'designer' && (h?.state === 'draft' || h?.state === 'incomplete'))
    items.push(<Button key="ho" variant="contained" component={Link} to={`/projects/${p.id}/handover`}>
      {h.state === 'draft' ? 'Předat design' : 'Doplnit chybějící položky'}</Button>)
  if (user.role === 'frontend' && phase && !openReport)
    items.push(<Button key="rep" variant="contained" component={Link} to={`/projects/${p.id}/report`}>
      Odevzdat report: {REPORT_PHASE_LABEL[phase]}</Button>)
  if (openReport && (user.role === 'frontend' || openReport.reviewerId === user.id))
    items.push(<Button key="open" variant="outlined" component={Link} to={`/reports/${openReport.id}`}>
      Otevřít report {openReport.id}</Button>)
  if (user.role === 'tester' && canTest(db, p.id))
    items.push(<Button key="test" variant="contained" component={Link} to={`/projects/${p.id}/test`}>Testovat</Button>)
  if (user.id === p.pmId && p.state === 'client_approval' && finalV?.state === 'approved')
    items.push(<Button key="deploy" variant="contained" color="success" onClick={() => {
      const r = handOverToDeployment(p.id, user.id)
      notify(r.ok ? 'Projekt předán k nasazení.' : r.error, r.ok ? 'success' : 'error')
    }}>Předat k nasazení</Button>)

  if (!items.length) return null
  return <Section title="Moje akce"><Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>{items}</Stack></Section>
}

export function ProjectDetail() {
  const { id } = useParams()
  const db = useDb()
  const user = useCurrentUser()
  const name = useUserName()
  const p = db.projects.find((x) => x.id === id)
  if (!p) return <Alert severity="error">Projekt nenalezen.</Alert>

  const h = db.handovers.find((x) => x.projectId === p.id)
  const contents = db.contents.filter((c) => c.projectId === p.id)
  const reports = db.reports.filter((r) => r.projectId === p.id)
  const versions = db.versions.filter((v) => v.projectId === p.id)
  // developer vidí jen chyby své komponenty (UC03)
  const bugs = db.bugs.filter((b) => b.projectId === p.id &&
    (user.role === 'frontend' || user.role === 'backend' ? b.component === user.role : true))

  return (
    <>
      <PageTitle
        title={p.name}
        subtitle={<>{db.clients.find((c) => c.id === p.clientId)?.name} · PM {name(p.pmId)} · <Ext href={p.figmaUrl}>Figma</Ext> · <Ext href={p.repoUrl}>repozitář</Ext></>}
        action={
          <Stack direction="row" sx={{ gap: 1 }}>
            <StateChip size="medium" state={p.state} label={PROJECT_STATE_LABEL[p.state]} />
            {p.state === 'development' && <Chip label={DEV_STEP_LABEL[p.devStep]} variant="outlined" />}
          </Stack>
        }
      />
      <ProjectActions p={p} db={db} user={user} />

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: '1fr 1fr' } }}>
        <Section title="Předávka designu" action={h && <StateChip state={h.state} label={HANDOVER_STATE_LABEL[h.state]} />}>
          {h?.state === 'incomplete'
            ? <Alert severity="warning">Chybí: {h.missingItems.join(', ')}</Alert>
            : <Typography variant="body2">Designér: {h && name(h.designerId)}</Typography>}
        </Section>
        <Section title="Obsah od klienta">
          {contents.map((c) => (
            <Stack key={c.id} direction="row" sx={{ justifyContent: 'space-between', mt: 0.5 }}>
              <Typography variant="body2">{c.page}</Typography>
              <StateChip state={c.state} label={CONTENT_STATE_LABEL[c.state]} />
            </Stack>
          ))}
        </Section>
      </Box>

      <Section title="Reporty">
        {!reports.length ? <Empty>Zatím žádný report.</Empty> : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow><TableCell>ID</TableCell><TableCell>Fáze</TableCell><TableCell>Stav</TableCell><TableCell>Kontrolor</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {reports.map((r) => (
                  <TableRow key={r.id} hover>
                    <TableCell><In to={`/reports/${r.id}`}>{r.id}</In></TableCell>
                    <TableCell>{REPORT_PHASE_LABEL[r.phase]}</TableCell>
                    <TableCell><StateChip state={r.state} label={REPORT_STATE_LABEL[r.state]} /></TableCell>
                    <TableCell>{r.reviewerId ? name(r.reviewerId) : '–'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Section>

      <Section title="Verze pro klienta">
        {!versions.length && <Empty>Zatím nepublikována žádná verze.</Empty>}
        {versions.map((v) => (
          <Box key={v.id} sx={{ mt: 1.5, '&:first-of-type': { mt: 0 } }}>
            <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
              <Typography sx={{ fontWeight: 600 }}>{VERSION_TYPE_LABEL[v.type]}</Typography>
              <StateChip state={v.state} label={VERSION_STATE_LABEL[v.state]} />
              <Typography variant="caption" color="text.secondary">
                publikováno {formatDate(v.publishedAt)} · lhůta odpovědi {formatDate(v.dueAt)}
              </Typography>
            </Stack>
            {db.comments.filter((c) => c.versionId === v.id).map((c) => (
              <Typography key={c.id} variant="body2" sx={{ pl: 1.5, mt: 0.5 }}>
                „{c.text}" ({c.location}) – Jira <Ext href={JIRA_BASE + c.jiraKey}>{c.jiraKey}</Ext>
              </Typography>
            ))}
          </Box>
        ))}
      </Section>

      <Section title="Chyby z testování">
        <BugTable bugs={bugs} />
      </Section>
    </>
  )
}

export function BugTable({ bugs }: { bugs: DbState['bugs'] }) {
  const name = useUserName()
  if (!bugs.length) return <Empty>Žádné chyby.</Empty>
  return (
    <TableContainer>
      <Table size="small">
        <TableHead>
          <TableRow><TableCell>ID</TableCell><TableCell>Popis</TableCell><TableCell>Komponenta</TableCell><TableCell>Stav</TableCell><TableCell>Přiděleno</TableCell></TableRow>
        </TableHead>
        <TableBody>
          {bugs.map((b) => (
            <TableRow key={b.id}>
              <TableCell>{b.id}</TableCell>
              <TableCell sx={{ maxWidth: 360 }}>{b.description}</TableCell>
              <TableCell>{BUG_COMPONENT_LABEL[b.component]}</TableCell>
              <TableCell><StateChip state={b.state} label={BUG_STATE_LABEL[b.state]} /></TableCell>
              <TableCell>{b.assigneeId ? name(b.assigneeId) : '–'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}
