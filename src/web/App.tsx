import { Box, Button, Container, Flex, Heading, HStack, Spacer, Text } from '@chakra-ui/react';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { ErrorAlert } from './components/ErrorAlert';
import { DataProvider, useData } from './data';
import { DayPage } from './pages/DayPage';
import { LoginPage } from './pages/LoginPage';
import { PeersPage } from './pages/PeersPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { TaskPage } from './pages/TaskPage';
import { TasksPage } from './pages/TasksPage';
import { supabase } from './supabase';

type Tab = 'day' | 'tasks' | 'peers' | 'projects';

const TABS: { id: Tab; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'peers', label: 'Peers' },
  { id: 'projects', label: 'Projects' },
];

export function App() {
  // undefined means the app is still checking for a saved session.
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return null;
  if (!session) return <LoginPage />;

  // The key gives each user a fresh DataProvider, so one user never sees the data of the last user.
  return (
    <DataProvider key={session.user.id}>
      <Shell email={session.user.email ?? ''} />
    </DataProvider>
  );
}

function Shell({ email }: { email: string }) {
  const { loadError } = useData();
  const [tab, setTab] = useState<Tab>('day');
  const [taskId, setTaskId] = useState<string | null>(null);

  function openTask(id: string) {
    setTab('tasks');
    setTaskId(id);
  }

  function openTab(next: Tab) {
    setTab(next);
    setTaskId(null);
  }

  return (
    <Box minH="100vh" bg="bg.subtle">
      <Flex as="header" align="center" gap="3" px="5" py="2.5" bg="bg" borderBottomWidth="1px" wrap="wrap">
        <Heading size="md">Work Tracker</Heading>
        <HStack gap="1">
          {TABS.map((item) => (
            <Button key={item.id} size="sm" variant={tab === item.id ? 'subtle' : 'ghost'} onClick={() => openTab(item.id)}>
              {item.label}
            </Button>
          ))}
        </HStack>
        <Spacer />
        <Text fontSize="sm" color="fg.muted">
          {email}
        </Text>
        <Button size="sm" variant="ghost" onClick={() => supabase.auth.signOut()}>
          Sign out
        </Button>
      </Flex>
      <Container maxW="3xl" py="6" pb="16">
        <ErrorAlert message={loadError} />
        {tab === 'day' && <DayPage onOpenTask={openTask} />}
        {tab === 'tasks' &&
          (taskId ? (
            <TaskPage taskId={taskId} onBack={() => setTaskId(null)} />
          ) : (
            <TasksPage onOpenTask={openTask} />
          ))}
        {tab === 'peers' && <PeersPage onOpenTask={openTask} />}
        {tab === 'projects' && <ProjectsPage />}
      </Container>
    </Box>
  );
}
