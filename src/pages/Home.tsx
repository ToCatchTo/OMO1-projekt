// Moje úkoly – vstupní stránka interních rolí
import { Button, Card, CardActionArea, Stack, Typography } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { Link } from 'react-router-dom'
import { Empty, PageTitle, Section } from '../components/common'
import { ROLE_LABEL } from '../data/content'
import { tasksForUser } from '../process/tasks'
import { useCurrentUser, useDb } from '../store/db'

export default function Home() {
  const db = useDb()
  const user = useCurrentUser()
  const tasks = tasksForUser(db, user)
  const pName = (id: string) => db.projects.find((p) => p.id === id)?.name ?? id

  return (
    <>
      <PageTitle
        title="Moje úkoly"
        subtitle={`${user.name} · ${ROLE_LABEL[user.role]}`}
        action={user.role === 'pm' && (
          <Button variant="contained" startIcon={<AddIcon />} component={Link} to="/projects/new">Nový projekt</Button>
        )}
      />
      <Section>
        {!tasks.length && <Empty>Nic na vás nečeká.</Empty>}
        <Stack sx={{ gap: 1 }}>
          {tasks.map((t) => (
            <Card key={t.key} variant="outlined" sx={{ borderLeft: 4, borderLeftColor: t.urgent ? 'error.main' : 'primary.main' }}>
              <CardActionArea component={Link} to={t.to} sx={{ p: 1.5 }}>
                <Typography sx={{ fontWeight: 600 }}>{t.title}</Typography>
                <Typography variant="body2" color="text.secondary">{pName(t.projectId)}</Typography>
              </CardActionArea>
            </Card>
          ))}
        </Stack>
      </Section>
    </>
  )
}
