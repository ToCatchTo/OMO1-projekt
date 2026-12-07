import { useEffect, type ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Alert } from '@mui/material'
import Layout from './components/Layout'
import { NotifyProvider } from './components/common'
import { resumePending, runReminderScheduler } from './process/engine'
import { useCurrentUser } from './store/db'
import Home from './pages/Home'
import ModelPage from './pages/Model'
import { HandoverForm, NewProject } from './pages/Forms'
import { PortalHome, PortalProject } from './pages/Portal'
import { ProjectDetail, ProjectList } from './pages/Projects'
import { NewReport, ReportDetail } from './pages/Reports'
import { MyBugs, TestPage } from './pages/Testing'

/** Interní stránky – klient je přesměrován do portálu (NF1) */
function Internal({ children }: { children: ReactNode }) {
  const user = useCurrentUser()
  if (user.role === 'client') return <Navigate to="/portal" replace />
  return <>{children}</>
}

export default function App() {
  useEffect(() => {
    resumePending()
    // plánovač urgencí běží i průběžně (F5)
    const t = setInterval(runReminderScheduler, 30_000)
    return () => clearInterval(t)
  }, [])

  return (
    <NotifyProvider>
      <HashRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Internal><Home /></Internal>} />
            <Route path="/projects" element={<Internal><ProjectList /></Internal>} />
            <Route path="/projects/new" element={<Internal><NewProject /></Internal>} />
            <Route path="/projects/:id" element={<Internal><ProjectDetail /></Internal>} />
            <Route path="/projects/:id/handover" element={<Internal><HandoverForm /></Internal>} />
            <Route path="/projects/:id/report" element={<Internal><NewReport /></Internal>} />
            <Route path="/projects/:id/test" element={<Internal><TestPage /></Internal>} />
            <Route path="/reports/:id" element={<Internal><ReportDetail /></Internal>} />
            <Route path="/bugs" element={<Internal><MyBugs /></Internal>} />
            <Route path="/model" element={<Internal><ModelPage /></Internal>} />
            <Route path="/portal" element={<PortalHome />} />
            <Route path="/portal/:id" element={<PortalProject />} />
            <Route path="*" element={<Alert severity="warning">Stránka neexistuje.</Alert>} />
          </Routes>
        </Layout>
      </HashRouter>
    </NotifyProvider>
  )
}
