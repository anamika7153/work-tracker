import { Alert, Button, Flex, Heading, HStack, Input, Spinner, Stack, Text } from '@chakra-ui/react';
import { useEffect, useState } from 'react';
import type { EntryStatus } from '../../shared/constants';
import type { Entry, EntryInput, TaskInput } from '../../shared/schemas';
import { api } from '../api';
import { EntryCard } from '../components/EntryCard';
import { EntryForm } from '../components/EntryForm';
import { ErrorAlert } from '../components/ErrorAlert';
import { TaskForm } from '../components/TaskForm';
import { useData } from '../data';
import { formatMinutes } from '../labels';
import { parseDateString, shiftDate, toDateString } from '../time';

export function DayPage({ onOpenTask }: { onOpenTask: (id: string) => void }) {
  const { projects, peers, tasks, reloadPeers, upsertTask } = useData();
  const [date, setDate] = useState(() => toDateString(new Date()));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  // The discussion for which the user adds a follow-up task.
  const [followUpFor, setFollowUpFor] = useState<Entry | null>(null);
  const [createdTask, setCreatedTask] = useState<{ id: string; title: string } | null>(null);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError('');
    api
      .listEntries({ date })
      .then((rows) => !ignore && setEntries(rows))
      .catch((err: unknown) => !ignore && setError(err instanceof Error ? err.message : 'Could not load entries.'))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, [date]);

  function changeDate(next: string) {
    setDate(next);
    setAdding(false);
    setEditingId(null);
    setFollowUpFor(null);
    setCreatedTask(null);
  }

  async function create(input: EntryInput) {
    const created = await api.createEntry(input);
    setEntries((current) => [...current, created]);
    setAdding(false);
    // The peers carry call counts, so reload them.
    if (created.peer_id) void reloadPeers();
  }

  async function save(id: string, input: EntryInput) {
    const updated = await api.updateEntry(id, input);
    setEntries((current) => current.map((entry) => (entry.id === id ? updated : entry)));
    setEditingId(null);
    void reloadPeers();
  }

  async function changeStatus(id: string, status: EntryStatus) {
    try {
      const updated = await api.updateEntry(id, { status });
      setEntries((current) => current.map((entry) => (entry.id === id ? updated : entry)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the status.');
    }
  }

  async function remove(entry: Entry) {
    if (!window.confirm(`Delete "${entry.title}"?`)) return;
    try {
      await api.deleteEntry(entry.id);
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      if (entry.peer_id) void reloadPeers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the entry.');
    }
  }

  async function createFollowUp(values: TaskInput) {
    const task = await api.createTask(values);
    upsertTask(task);
    setFollowUpFor(null);
    setCreatedTask({ id: task.id, title: task.title });
  }

  const today = toDateString(new Date());
  const totalMinutes = entries.reduce((sum, entry) => sum + (entry.duration_minutes ?? 0), 0);
  const discussions = entries.filter((entry) => entry.type === 'discussion');
  const discussionMinutes = discussions.reduce((sum, entry) => sum + (entry.duration_minutes ?? 0), 0);

  return (
    <Stack gap="4">
      <Flex align="center" gap="2" wrap="wrap">
        <Button variant="ghost" onClick={() => changeDate(shiftDate(date, -1))} aria-label="Previous day">
          ←
        </Button>
        <Heading size="lg">
          {parseDateString(date).toLocaleDateString(undefined, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </Heading>
        <Button variant="ghost" onClick={() => changeDate(shiftDate(date, 1))} aria-label="Next day">
          →
        </Button>
        {date !== today && (
          <Button variant="outline" size="sm" onClick={() => changeDate(today)}>
            Today
          </Button>
        )}
        <Input
          type="date"
          size="sm"
          w="auto"
          value={date}
          onChange={(e) => e.target.value && changeDate(e.target.value)}
          aria-label="Pick a date"
        />
      </Flex>

      <HStack gap="5" wrap="wrap" color="fg.muted" fontSize="sm">
        <Text>
          <Text as="span" fontWeight="semibold" color="fg">
            {entries.length}
          </Text>{' '}
          {entries.length === 1 ? 'entry' : 'entries'}
        </Text>
        <Text>
          <Text as="span" fontWeight="semibold" color="fg">
            {discussions.length}
          </Text>{' '}
          {discussions.length === 1 ? 'discussion' : 'discussions'}
          {discussionMinutes > 0 && ` (${formatMinutes(discussionMinutes)})`}
        </Text>
        {totalMinutes > 0 && (
          <Text>
            <Text as="span" fontWeight="semibold" color="fg">
              {formatMinutes(totalMinutes)}
            </Text>{' '}
            logged
          </Text>
        )}
      </HStack>

      <ErrorAlert message={error} />

      {createdTask && (
        <Alert.Root status="success" size="sm">
          <Alert.Indicator />
          <Alert.Title>Task created: {createdTask.title}</Alert.Title>
          <Button size="xs" variant="outline" ml="auto" onClick={() => onOpenTask(createdTask.id)}>
            Open task
          </Button>
        </Alert.Root>
      )}

      {followUpFor && (
        <TaskForm originEntry={followUpFor} onSave={createFollowUp} onCancel={() => setFollowUpFor(null)} />
      )}

      {adding ? (
        <EntryForm date={date} onSave={create} onCancel={() => setAdding(false)} />
      ) : (
        <Button colorPalette="blue" alignSelf="flex-start" onClick={() => setAdding(true)}>
          + Add entry
        </Button>
      )}

      {loading ? (
        <Spinner alignSelf="center" mt="6" />
      ) : entries.length === 0 && !adding ? (
        <Text color="fg.muted" textAlign="center" py="8">
          Nothing logged for this day yet.
        </Text>
      ) : (
        entries.map((entry) =>
          editingId === entry.id ? (
            <EntryForm
              key={entry.id}
              date={date}
              entry={entry}
              onSave={(input) => save(entry.id, input)}
              onCancel={() => setEditingId(null)}
            />
          ) : (
            <EntryCard
              key={entry.id}
              entry={entry}
              project={projects.find((project) => project.id === entry.project_id)}
              peer={peers.find((peer) => peer.id === entry.peer_id)}
              task={tasks.find((task) => task.id === entry.task_id)}
              followUps={tasks.filter((task) => task.origin_entry_id === entry.id)}
              onStatusChange={(status) => changeStatus(entry.id, status)}
              onEdit={() => setEditingId(entry.id)}
              onDelete={() => remove(entry)}
              onOpenTask={onOpenTask}
              onAddFollowUp={() => {
                setFollowUpFor(entry);
                setCreatedTask(null);
              }}
            />
          ),
        )
      )}
    </Stack>
  );
}
