// Výchozí data – jen uživatelé a klienti, projekty vznikají v aplikaci
import type { DbState } from '../types'

export const SEED_VERSION = 5

export function createSeed(): DbState {
  return {
    version: SEED_VERSION,
    clockOffset: 0,
    counters: {},
    users: [
      { id: 'u-pm', name: 'Petra Malá', role: 'pm' },
      { id: 'u-des', name: 'David Černý', role: 'designer' },
      { id: 'u-fe', name: 'Filip Novotný', role: 'frontend' },
      { id: 'u-be', name: 'Barbora Křížová', role: 'backend' },
      { id: 'u-test', name: 'Tereza Svobodová', role: 'tester' },
      { id: 'u-cl-zrnko', name: 'Jan Zrnko', role: 'client', clientId: 'c-zrnko' },
      { id: 'u-cl-novak', name: 'Karel Novák', role: 'client', clientId: 'c-novak' },
    ],
    clients: [
      { id: 'c-zrnko', name: 'Kavárna Zrnko s.r.o.' },
      { id: 'c-novak', name: 'Autoservis Novák' },
    ],
    projects: [],
    handovers: [],
    contents: [],
    reports: [],
    versions: [],
    comments: [],
    bugs: [],
    messages: [],
  }
}
