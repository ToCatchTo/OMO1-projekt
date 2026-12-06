// Panel režimu průvodce – provede jedním projektem od založení po předání k nasazení
import { useEffect, useRef, useState } from 'react'
import {
  Box, Button, Chip, Collapse, IconButton, LinearProgress, Paper, Stack, Tooltip, Typography, useMediaQuery,
} from '@mui/material'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import CloseIcon from '@mui/icons-material/Close'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ReplayIcon from '@mui/icons-material/Replay'
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh'
import { useLocation, useNavigate } from 'react-router-dom'
import { ROLE_LABEL } from '../data/content'
import { resetDb, setCurrentUser, setGuide, useCurrentUser, useDb, useGuide } from '../store/db'
import { guideAction, MILESTONES } from './steps'

export const GUIDE_WIDTH = 360

/** Tlačítko „Vyplnit ukázkově" – zobrazí se jen v režimu průvodce */
export function GuideFill({ onFill }: { onFill: () => void }) {
  const g = useGuide()
  if (!g.enabled) return null
  return (
    <Button variant="outlined" color="secondary" size="small" startIcon={<AutoFixHighIcon />} onClick={onFill}>
      Vyplnit ukázkově
    </Button>
  )
}

function GuideContent({ compact }: { compact: boolean }) {
  const db = useDb()
  const g = useGuide()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const location = useLocation()
  const [showAll, setShowAll] = useState(!compact)
  const action = guideAction(db, g.projectId)
  const done = action.milestone >= MILESTONES.length
  const actor = db.users.find((u) => u.id === action.userId)
  const inPlace = user.id === action.userId && location.pathname === action.route
  const project = db.projects.find((p) => p.id === g.projectId)

  const go = () => {
    if (action.userId && action.userId !== user.id) setCurrentUser(action.userId)
    if (action.route) navigate(action.route)
  }

  return (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
        <Typography sx={{ fontWeight: 700, flexGrow: 1 }}>
          Průvodce{project ? ` · ${project.name}` : ''}
        </Typography>
        <Tooltip title="Začít znovu s čistými daty">
          <IconButton size="small" aria-label="Začít znovu" onClick={() => { resetDb(); setCurrentUser('u-pm'); navigate('/projects/new') }}>
            <ReplayIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        {compact && (
          <IconButton size="small" aria-label={g.collapsed ? 'Rozbalit průvodce' : 'Sbalit průvodce'} onClick={() => setGuide({ collapsed: !g.collapsed })}>
            {g.collapsed ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
          </IconButton>
        )}
        <Tooltip title="Vypnout průvodce">
          <IconButton size="small" aria-label="Vypnout průvodce" onClick={() => setGuide({ enabled: false })}><CloseIcon fontSize="small" /></IconButton>
        </Tooltip>
      </Stack>
      <LinearProgress variant="determinate" value={(Math.min(action.milestone, MILESTONES.length) / MILESTONES.length) * 100}
        sx={{ mt: 1, height: 6, borderRadius: 3 }} />
      <Typography variant="caption" color="text.secondary">
        {done ? 'Hotovo' : `Krok ${action.milestone + 1} z ${MILESTONES.length}: ${MILESTONES[action.milestone]}`}
      </Typography>

      <Collapse in={!(compact && g.collapsed)}>
        <Box sx={{ mt: 1.5, p: 1.5, borderRadius: 2, bgcolor: done ? 'rgba(46,125,50,0.08)' : 'action.hover', border: 1, borderColor: done ? 'success.light' : 'divider' }}>
          {actor && (
            <Chip size="small" color="primary" label={`${actor.name} · ${ROLE_LABEL[actor.role]}`} sx={{ mb: 1 }} />
          )}
          <Typography variant="body2">{action.text}</Typography>
          {action.waiting && <LinearProgress sx={{ mt: 1 }} />}
          {!inPlace && !action.waiting && (
            <Button fullWidth variant="contained" startIcon={<PlayArrowIcon />} sx={{ mt: 1.5 }} onClick={go}>
              {actor && actor.id !== user.id ? `Přepnout na ${actor.name.split(' ')[0]} a otevřít` : 'Otevřít'}
            </Button>
          )}
          {inPlace && !done && (
            <Typography variant="caption" color="success.main" sx={{ display: 'block', mt: 1 }}>✔ Jsi na správném místě.</Typography>
          )}
        </Box>

        <Button size="small" sx={{ mt: 1 }} onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Skrýt přehled kroků' : 'Zobrazit přehled kroků'}
        </Button>
        <Collapse in={showAll}>
          <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0 }}>
            {MILESTONES.map((m, i) => (
              <Stack component="li" key={m} direction="row" sx={{ gap: 1, alignItems: 'center', mt: 0.5 }}>
                {i < action.milestone
                  ? <CheckCircleIcon color="success" sx={{ fontSize: 18 }} />
                  : <RadioButtonUncheckedIcon color={i === action.milestone ? 'primary' : 'disabled'} sx={{ fontSize: 18 }} />}
                <Typography variant="body2" sx={{ fontWeight: i === action.milestone ? 700 : 400, color: i > action.milestone ? 'text.secondary' : 'text.primary' }}>
                  {i + 1}. {m}
                </Typography>
              </Stack>
            ))}
          </Box>
        </Collapse>
      </Collapse>
    </>
  )
}

/** Na širokých obrazovkách boční panel, na úzkých panel u spodního okraje */
export default function GuidePanel() {
  const g = useGuide()
  const wide = useMediaQuery('(min-width: 1100px)')
  const ref = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(0)

  useEffect(() => {
    if (wide || !ref.current) return
    const ro = new ResizeObserver(([e]) => setHeight(e.contentRect.height))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [wide, g.enabled])

  // rezerva pod obsahem, aby spodní panel nepřekrýval konec stránky
  useEffect(() => {
    document.body.style.paddingBottom = !wide && g.enabled ? `${height + 32}px` : ''
    return () => { document.body.style.paddingBottom = '' }
  }, [wide, g.enabled, height])

  if (!g.enabled) return null

  if (wide) {
    return (
      <Box component="aside" sx={{ width: GUIDE_WIDTH, flexShrink: 0, position: 'sticky', top: 64, alignSelf: 'flex-start', maxHeight: 'calc(100vh - 64px)', overflowY: 'auto', p: 2 }}>
        <Paper variant="outlined" sx={{ p: 2, borderColor: 'primary.main', borderWidth: 2 }}>
          <GuideContent compact={false} />
        </Paper>
      </Box>
    )
  }

  return (
    <Paper ref={ref} elevation={8} sx={{
        position: 'fixed', left: 8, right: 8, bottom: 8, zIndex: 1200, p: 1.5, maxHeight: '60vh', overflowY: 'auto',
        borderTop: 3, borderColor: 'primary.main', maxWidth: 560, mx: 'auto',
      }}>
        <GuideContent compact />
      </Paper>
  )
}
