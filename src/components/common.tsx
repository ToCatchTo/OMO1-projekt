// Sdílené drobné komponenty
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import {
  Alert, Box, Card, CardContent, Chip, Link as MuiLink, Snackbar, Stack, Typography,
  type ChipProps,
} from '@mui/material'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import CancelIcon from '@mui/icons-material/Cancel'
import { Link as RouterLink } from 'react-router-dom'
import { formatDateTime } from '../process/time'
import { useUserName } from '../store/db'
import type { CheckResult, HistoryEntry } from '../types'

// ---------- Barvy stavů ----------
const STATE_COLOR: Record<string, ChipProps['color']> = {
  // obecné
  accepted: 'success', verified: 'success', complete: 'success', approved: 'success', handed_over: 'success',
  returned: 'error', incomplete: 'error', commented: 'warning',
  manual_review: 'warning', requested: 'warning', assigned: 'warning', logged: 'default',
  auto_check: 'info', submitted: 'info', published: 'info', delivered: 'info', fixed: 'info', checking: 'info',
  development: 'primary', testing: 'secondary', client_approval: 'warning', handover_check: 'default',
  draft: 'default',
}

export function StateChip({ state, label, size = 'small' }: { state: string; label: string; size?: ChipProps['size'] }) {
  return <Chip size={size} label={label} color={STATE_COLOR[state] ?? 'default'} variant={STATE_COLOR[state] ? 'filled' : 'outlined'} />
}

// ---------- Sekce / karta ----------
export function Section({ title, action, children }: { title?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <Card variant="outlined" sx={{ mt: 2 }}>
      <CardContent>
        {(title || action) && (
          <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
            {title && <Typography variant="h6" sx={{ fontSize: 'clamp(1rem, 0.9rem + 0.4vw, 1.15rem)' }}>{title}</Typography>}
            {action}
          </Stack>
        )}
        <Box sx={{ mt: title || action ? 1.5 : 0 }}>{children}</Box>
      </CardContent>
    </Card>
  )
}

export function PageTitle({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 1 }}>
      <Box>
        <Typography variant="h4" component="h1" sx={{ fontSize: 'clamp(1.4rem, 1.1rem + 1.2vw, 2rem)', fontWeight: 700 }}>{title}</Typography>
        {subtitle && <Typography color="text.secondary" sx={{ mt: 0.5 }}>{subtitle}</Typography>}
      </Box>
      {action}
    </Stack>
  )
}

/** Tag s názvem tasku z TO-BE modelu */
export function TaskTag({ task }: { task?: string }) {
  if (!task) return null
  return (
    <Typography component="span" variant="caption" sx={{
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', bgcolor: 'action.hover',
      px: 0.75, py: 0.25, borderRadius: 1, color: 'text.secondary', whiteSpace: 'nowrap',
    }}>
      {task}
    </Typography>
  )
}

// ---------- Historie (NF5) ----------
export function HistoryList({ items, empty = 'Zatím žádné záznamy.' }: { items: HistoryEntry[]; empty?: string }) {
  const name = useUserName()
  if (!items.length) return <Typography color="text.secondary">{empty}</Typography>
  // nejnovější nahoře; při stejném čase rozhoduje pořadí vložení
  const sorted = items.map((e, i) => ({ e, i })).sort((a, b) => b.e.at - a.e.at || b.i - a.i).map((x) => x.e)
  return (
    <Stack component="ol" sx={{ listStyle: 'none', p: 0, m: 0 }}>
      {sorted.map((e, i) => (
        <Box component="li" key={i} sx={{
          mt: i ? 1.25 : 0, pl: 2, borderLeft: 3,
          borderColor: e.by === 'system' ? 'info.light' : 'primary.main',
        }}>
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography variant="caption" color="text.secondary">{formatDateTime(e.at)}</Typography>
            <Typography variant="caption" sx={{ fontWeight: 600 }}>{name(e.by)}</Typography>
            {e.state && <Chip size="small" label={`→ ${e.state}`} variant="outlined" sx={{ height: 20 }} />}
            <TaskTag task={e.task} />
          </Stack>
          <Typography variant="body2" sx={{ mt: 0.25, whiteSpace: 'pre-line' }}>{e.text}</Typography>
        </Box>
      ))}
    </Stack>
  )
}

// ---------- Výsledky kontrol ----------
export function ChecksList({ checks }: { checks: CheckResult[] }) {
  if (!checks.length) return <Typography color="text.secondary">Kontroly zatím neproběhly.</Typography>
  return (
    <Stack>
      {checks.map((c, i) => (
        <Stack key={c.id} direction="row" sx={{ gap: 1, mt: i ? 1 : 0, alignItems: 'flex-start' }}>
          {c.passed ? <CheckCircleIcon color="success" fontSize="small" /> : <CancelIcon color="error" fontSize="small" />}
          <Box>
            <Typography variant="body2">{c.label}</Typography>
            {c.detail && <Typography variant="caption" color={c.passed ? 'text.secondary' : 'error'}>{c.detail}</Typography>}
          </Box>
        </Stack>
      ))}
    </Stack>
  )
}

export function Ext({ href, children }: { href: string; children?: ReactNode }) {
  if (!href) return <span>–</span>
  return <MuiLink href={href} target="_blank" rel="noreferrer" sx={{ wordBreak: 'break-all' }}>{children ?? href}</MuiLink>
}

export function In({ to, children }: { to: string; children: ReactNode }) {
  return <MuiLink component={RouterLink} to={to}>{children}</MuiLink>
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ mt: 1.25, '&:first-of-type': { mt: 0 } }}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Box sx={{ typography: 'body2' }}>{children}</Box>
    </Box>
  )
}

// ---------- Notifikace ----------
type Notify = (msg: string, severity?: 'success' | 'error' | 'info' | 'warning') => void
const NotifyCtx = createContext<Notify>(() => {})
export const useNotify = () => useContext(NotifyCtx)

export function NotifyProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ text: string; severity: 'success' | 'error' | 'info' | 'warning'; key: number } | null>(null)
  const notify = useCallback<Notify>((text, severity = 'success') => setMsg({ text, severity, key: Date.now() }), [])
  return (
    <NotifyCtx.Provider value={notify}>
      {children}
      <Snackbar key={msg?.key} open={!!msg} autoHideDuration={3500} onClose={() => setMsg(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        {msg ? <Alert severity={msg.severity} variant="filled" onClose={() => setMsg(null)}>{msg.text}</Alert> : undefined}
      </Snackbar>
    </NotifyCtx.Provider>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <Typography color="text.secondary" sx={{ py: 1 }}>{children}</Typography>
}
