// Hlavní rozvržení – horní lišta, přepínání uživatele (simulace přihlášení) a panel simulace
import { useState, type ReactNode } from 'react'
import {
  AppBar, Box, Button, Container, Divider, Drawer, IconButton, ListSubheader, MenuItem, Select,
  Stack, Switch, Toolbar, Tooltip, Typography,
} from '@mui/material'
import ScienceIcon from '@mui/icons-material/Science'
import AccountTreeIcon from '@mui/icons-material/AccountTree'
import ExploreIcon from '@mui/icons-material/Explore'
import SlideshowIcon from '@mui/icons-material/Slideshow'
import { downloadPresentation } from './download'
import GuidePanel from '../guide/GuidePanel'
import { NavLink, useNavigate } from 'react-router-dom'
import { ROLE_LABEL } from '../data/content'
import { advanceClock, toggleEndpoint } from '../process/engine'
import { formatDate, formatDateTime } from '../process/time'
import { getDb, now, resetDb, setCurrentUser, setGuide, useCurrentUser, useDb, useGuide } from '../store/db'
import { useNotify } from './common'

const NAV: Record<string, { to: string; label: string }[]> = {
  internal: [
    { to: '/', label: 'Moje úkoly' },
    { to: '/projects', label: 'Projekty' },
    { to: '/model', label: 'Model procesu' },
  ],
  frontend: [
    { to: '/', label: 'Moje úkoly' },
    { to: '/projects', label: 'Projekty' },
    { to: '/bugs', label: 'Moje chyby' },
    { to: '/model', label: 'Model procesu' },
  ],
  backend: [
    { to: '/', label: 'Moje úkoly' },
    { to: '/bugs', label: 'Moje chyby' },
    { to: '/model', label: 'Model procesu' },
  ],
  client: [{ to: '/portal', label: 'Moje projekty' }],
}

export default function Layout({ children }: { children: ReactNode }) {
  const db = useDb()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const [simOpen, setSimOpen] = useState(false)
  const guide = useGuide()
  const notify = useNotify()
  const nav = NAV[user.role] ?? NAV.internal
  const isClient = user.role === 'client'

  const switchUser = (id: string) => {
    setCurrentUser(id)
    const u = db.users.find((x) => x.id === id)
    navigate(u?.role === 'client' ? '/portal' : '/')
  }

  const internal = db.users.filter((u) => u.role !== 'client')
  const clients = db.users.filter((u) => u.role === 'client')

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="sticky" elevation={0} color={isClient ? 'secondary' : 'primary'}>
        <Toolbar sx={{ gap: 1, flexWrap: 'wrap', py: { xs: 1, md: 0 } }}>
          <AccountTreeIcon />
          <Typography sx={{ fontWeight: 700, mr: 2 }}>
            {isClient ? 'Klientský portál' : 'Realizace frontendu'}
          </Typography>
          <Stack direction="row" sx={{ gap: 0.5, flexGrow: 1, flexWrap: 'wrap' }}>
            {nav.map((n) => (
              <Button key={n.to} component={NavLink} to={n.to} end={n.to === '/'} color="inherit" size="small"
                sx={{ opacity: 0.85, '&.active': { opacity: 1, bgcolor: 'rgba(255,255,255,0.16)' } }}>
                {n.label}
              </Button>
            ))}
          </Stack>
          <Select
            size="small"
            value={user.id}
            onChange={(e) => switchUser(e.target.value)}
            aria-label="Přihlášený uživatel"
            renderValue={() => `${user.name} · ${ROLE_LABEL[user.role]}`}
            sx={{ bgcolor: 'rgba(255,255,255,0.15)', color: 'inherit', minWidth: 230, '.MuiSvgIcon-root': { color: 'inherit' }, fieldset: { border: 0 } }}
          >
            <ListSubheader>Interní tým</ListSubheader>
            {internal.map((u) => (
              <MenuItem key={u.id} value={u.id}>{u.name} — {ROLE_LABEL[u.role]}</MenuItem>
            ))}
            <ListSubheader>Klienti</ListSubheader>
            {clients.map((u) => (
              <MenuItem key={u.id} value={u.id}>
                {u.name} — {db.clients.find((c) => c.id === u.clientId)?.name}
              </MenuItem>
            ))}
          </Select>
          <Button color="inherit" size="small" startIcon={<ExploreIcon />} onClick={() => setGuide({ enabled: !guide.enabled, collapsed: false })}
            sx={{ bgcolor: guide.enabled ? 'rgba(255,255,255,0.22)' : 'transparent' }}>
            Průvodce
          </Button>
          <Tooltip title="Stáhnout prezentaci k obhajobě (PPTX)">
            <IconButton color="inherit" aria-label="Stáhnout prezentaci" onClick={async () => {
              const err = await downloadPresentation()
              if (err) notify(err, 'info')
            }}>
              <SlideshowIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Simulace (čas, externí systémy)">
            <IconButton color="inherit" onClick={() => setSimOpen(true)} aria-label="Simulace">
              <ScienceIcon />
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>

      <Box sx={{ display: 'flex', alignItems: 'flex-start' }}>
        <Container maxWidth="lg" sx={{ pt: 'clamp(16px, 3vw, 32px)', pb: 6, flexGrow: 1, minWidth: 0 }}>{children}</Container>
        <GuidePanel />
      </Box>

      <SimulationDrawer open={simOpen} onClose={() => setSimOpen(false)} />
    </Box>
  )
}

function SimulationDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const db = useDb()
  const notify = useNotify()
  const withEndpoints = db.projects.filter((p) => p.endpoints.length)

  const advance = (days: number) => {
    const count = () => getDb().messages.filter((m) => m.kind === 'reminder').length
    const before = count()
    advanceClock(days)
    // po posunu času mohl plánovač odeslat urgence (F5)
    const sent = count() - before
    notify(sent ? `Čas posunut. Plánovač odeslal ${sent} urgenci klientovi.` : 'Čas posunut, žádná urgence nebyla potřeba.', sent ? 'warning' : 'info')
  }

  return (
    <Drawer anchor="right" open={open} onClose={onClose}>
      <Box sx={{ width: 'min(380px, 100vw)', p: 3 }}>
        <Typography variant="h6">Simulace</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Prototyp nemá backend. Tady se simulují čas a externí systémy, aby šly projít všechny větve procesu.
        </Typography>

        <Divider sx={{ mt: 2 }} />
        <Typography variant="subtitle2" sx={{ mt: 2 }}>Simulovaný čas</Typography>
        <Typography variant="body2" sx={{ mt: 0.5 }}>{formatDate(now())} · {formatDateTime(now()).split(' ').at(-1)}</Typography>
        <Typography variant="caption" color="text.secondary">
          Posun času spouští plánovač urgencí (F5 – po 3 pracovních dnech bez odpovědi).
        </Typography>
        <Stack direction="row" sx={{ gap: 1, mt: 1 }}>
          <Button variant="outlined" size="small" onClick={() => advance(1)}>+1 pracovní den</Button>
          <Button variant="outlined" size="small" onClick={() => advance(3)}>+3 pracovní dny</Button>
        </Stack>

        <Divider sx={{ mt: 2 }} />
        <Typography variant="subtitle2" sx={{ mt: 2 }}>Backend API – shoda s kontraktem</Typography>
        <Typography variant="caption" color="text.secondary">
          Vstup pro kontraktové testy (F24, F25).
        </Typography>
        {withEndpoints.map((p) => (
          <Box key={p.id} sx={{ mt: 1.5 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{p.name}</Typography>
            {p.endpoints.map((e, i) => (
              <Stack key={i} direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{e.method} {e.path}</Typography>
                <Switch size="small" checked={e.matchesContract} onChange={() => toggleEndpoint(p.id, i)}
                  slotProps={{ input: { 'aria-label': `${e.method} ${e.path} odpovídá kontraktu` } }} />
              </Stack>
            ))}
          </Box>
        ))}

        <Divider sx={{ mt: 2 }} />
        <Typography variant="subtitle2" sx={{ mt: 2 }}>Data</Typography>
        <Button color="error" variant="outlined" size="small" sx={{ mt: 1 }}
          onClick={() => { resetDb(); notify('Data obnovena do výchozího stavu.', 'info') }}>
          Obnovit ukázková data
        </Button>
      </Box>
    </Drawer>
  )
}
