// Model procesu – zobrazení BPMN diagramů (AS-IS, TO-BE) a DMN tabulky ze zdrojových souborů
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert, Box, Button, Stack, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, Typography,
} from '@mui/material'
import NavigatedViewer from 'bpmn-js/lib/NavigatedViewer'
import 'bpmn-js/dist/assets/diagram-js.css'
import 'bpmn-js/dist/assets/bpmn-js.css'
import asIsXml from '../models/as-is.bpmn?raw'
import toBeXml from '../models/to-be.bpmn?raw'
import dmnXml from '../models/review-path.dmn?raw'
import { PageTitle, Section } from '../components/common'

/** Diagram BPMN – posun tažením, přiblížení kolečkem myši */
function BpmnDiagram({ xml }: { xml: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const viewer = useRef<NavigatedViewer | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!ref.current) return
    const v = new NavigatedViewer({ container: ref.current })
    viewer.current = v
    v.importXML(xml)
      .then(() => (v.get('canvas') as { zoom: (z: string) => void }).zoom('fit-viewport'))
      .catch((e: Error) => setError(e.message))
    return () => v.destroy()
  }, [xml])

  const canvas = () => viewer.current?.get('canvas') as
    { zoom: (z?: number | string, c?: string) => number } | undefined
  const zoomBy = (f: number) => { const c = canvas(); if (c) c.zoom(c.zoom() * f, 'auto') }

  return (
    <>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
        <Button size="small" variant="outlined" onClick={() => canvas()?.zoom('fit-viewport')}>Celý diagram</Button>
        <Button size="small" variant="outlined" onClick={() => zoomBy(1.25)}>Přiblížit</Button>
        <Button size="small" variant="outlined" onClick={() => zoomBy(0.8)}>Oddálit</Button>
      </Stack>
      {error && <Alert severity="error" sx={{ mt: 1.5 }}>Diagram se nepodařilo načíst: {error}</Alert>}
      <Box ref={ref} sx={{
        mt: 1.5, height: 'clamp(360px, 68vh, 820px)', border: 1, borderColor: 'divider', borderRadius: 2,
        bgcolor: '#fff', overflow: 'hidden',
      }} />
      <Typography variant="caption" color="text.secondary">
        Posun tažením myší, přiblížení kolečkem. Sbalené podprocesy se otevřou ikonou v jejich pravém dolním rohu.
      </Typography>
    </>
  )
}

interface DmnTable {
  name: string
  hitPolicy: string
  description: string
  inputs: string[]
  outputs: string[]
  rules: { id: string; inputs: string[]; outputs: string[]; description: string }[]
}

/** Přečte rozhodovací tabulku ze souboru .dmn */
function parseDmn(xml: string): DmnTable {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  const byTag = (el: Element | Document, tag: string) => Array.from(el.getElementsByTagNameNS('*', tag))
  const text = (el: Element | undefined) => el?.getElementsByTagNameNS('*', 'text')[0]?.textContent?.trim() ?? ''
  const decision = byTag(doc, 'decision')[0]
  const table = byTag(doc, 'decisionTable')[0]
  return {
    name: decision?.getAttribute('name') ?? '',
    hitPolicy: table?.getAttribute('hitPolicy') ?? 'UNIQUE',
    description: byTag(decision, 'description')[0]?.textContent?.trim() ?? '',
    inputs: byTag(table, 'input').map((i) => i.getAttribute('label') ?? ''),
    outputs: byTag(table, 'output').map((o) => o.getAttribute('label') ?? o.getAttribute('name') ?? ''),
    rules: byTag(table, 'rule').map((r, i) => ({
      id: `R${i + 1}`,
      inputs: byTag(r, 'inputEntry').map(text),
      outputs: byTag(r, 'outputEntry').map(text),
      description: byTag(r, 'description')[0]?.textContent?.trim() ?? '',
    })),
  }
}

/** Hodnoty pro čtení: true/false jako ano/ne, bez uvozovek */
const show = (v: string) => (v === 'true' ? 'ano' : v === 'false' ? 'ne' : v === '-' || v === '' ? '–' : v.replace(/^"|"$/g, ''))

function DmnView({ xml }: { xml: string }) {
  const t = useMemo(() => parseDmn(xml), [xml])
  return (
    <>
      <Typography variant="h6">{t.name}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
        Hit policy: <b>{t.hitPolicy}</b> · Business Rule Task „Determine review path“ v každém podprocesu ověření reportu
      </Typography>
      <TableContainer sx={{ mt: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell rowSpan={2}>Pravidlo</TableCell>
              <TableCell colSpan={t.inputs.length} align="center" sx={{ bgcolor: 'action.hover' }}>Vstupy</TableCell>
              <TableCell colSpan={t.outputs.length} align="center" sx={{ bgcolor: 'rgba(31,79,214,0.07)' }}>Výstupy</TableCell>
              <TableCell rowSpan={2}>Zdůvodnění</TableCell>
            </TableRow>
            <TableRow>
              {t.inputs.map((i) => <TableCell key={i} sx={{ bgcolor: 'action.hover' }}>{i}</TableCell>)}
              {t.outputs.map((o) => <TableCell key={o} sx={{ bgcolor: 'rgba(31,79,214,0.07)' }}>{o}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {t.rules.map((r) => (
              <TableRow key={r.id}>
                <TableCell sx={{ fontWeight: 600 }}>{r.id}</TableCell>
                {r.inputs.map((v, i) => <TableCell key={`i${i}`}>{show(v)}</TableCell>)}
                {r.outputs.map((v, i) => <TableCell key={`o${i}`}>{show(v)}</TableCell>)}
                <TableCell sx={{ maxWidth: 360 }}><Typography variant="body2" color="text.secondary">{r.description}</Typography></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {t.description && <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>{t.description}</Typography>}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>„–“ znamená libovolnou hodnotu.</Typography>
    </>
  )
}

export default function ModelPage() {
  const [tab, setTab] = useState(1)
  return (
    <>
      <PageTitle title="Model procesu" subtitle="Diagramy a rozhodovací tabulka, podle kterých prototyp funguje" />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mt: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Tab label="AS-IS" />
        <Tab label="TO-BE" />
        <Tab label="DMN tabulka" />
      </Tabs>
      <Section>
        {tab === 0 && <BpmnDiagram key="as-is" xml={asIsXml} />}
        {tab === 1 && <BpmnDiagram key="to-be" xml={toBeXml} />}
        {tab === 2 && <DmnView xml={dmnXml} />}
      </Section>
    </>
  )
}
