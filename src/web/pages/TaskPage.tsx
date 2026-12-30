import { Badge, Box, Button, Card, Flex, Heading, HStack, Stack, Text } from '@chakra-ui/react';
import { useEffect, useMemo, useState } from 'react';
import type { TaskEventType } from '../../shared/constants';
import type { Entry, TaskEvent, TaskEventInput, TaskInput } from '../../shared/schemas';
import { allowedEvents, summarize } from '../../shared/taskState';
import { api } from '../api';
import { ErrorAlert } from '../components/ErrorAlert';
import { TaskActionForm } from '../components/TaskActionForm';
import { TaskForm } from '../components/TaskForm';
import { TaskTimeline } from '../components/TaskTimeline';
import { useData } from '../data';
import {
  EVENT_ACTION_LABELS,
  formatMinutes,
  personName,
  TASK_KIND_LABELS,
  TASK_KIND_PALETTE,
  TASK_STATUS_LABELS,
  TASK_STATUS_PALETTE,
} from '../labels';
import { formatDateTime, formatDuration, parseDateString } from '../time';

interface Props {
  taskId: string;
  onBack: () => void;
}

export function TaskPage({ taskId, onBack }: Props) {
  const { tasks, peers, projects, upsertTask, removeTask } = useData();
  const task = tasks.find((item) => item.id === taskId);
  const [action, setAction] = useState<TaskEventType | null>(null);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    api
      .listEntries({ task_id: taskId })
      .then((rows) => !ignore && setEntries(rows))
      .catch((err: unknown) => !ignore && setError(err instanceof Error ? err.message : 'Could not load entries.'));
    return () => {
      ignore = true;
    };
  }, [taskId]);

  const summary = useMemo(() => (task ? summarize(task, task.events, new Date()) : null), [task]);

  if (!task || !summary) {
    return (
      <Stack gap="3" align="flex-start">
        <Button variant="ghost" onClick={onBack}>
          ← Back to tasks
        </Button>
        <Text color="fg.muted">The task was not found.</Text>
      </Stack>
    );
  }

  const project = projects.find((item) => item.id === task.project_id);
  const loggedMinutes = entries.reduce((sum, entry) => sum + (entry.duration_minutes ?? 0), 0);

  async function addEvent(values: TaskEventInput) {
    upsertTask(await api.addTaskEvent(taskId, values));
    setAction(null);
  }

  async function saveEvent(event: TaskEvent, values: TaskEventInput) {
    upsertTask(await api.updateTaskEvent(taskId, event.id, values));
    setEditingEventId(null);
  }

  async function deleteEvent(event: TaskEvent) {
    if (!window.confirm('Delete this step from the timeline?')) return;
    try {
      upsertTask(await api.deleteTaskEvent(taskId, event.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the step.');
    }
  }

  async function saveTask(values: TaskInput) {
    upsertTask(await api.updateTask(taskId, values));
    setEditingTask(false);
  }

  async function deleteTask() {
    if (!window.confirm(`Delete the task "${task!.title}" and its timeline?`)) return;
    try {
      await api.deleteTask(taskId);
      removeTask(taskId);
      onBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the task.');
    }
  }

  const numbers: { label: string; value: string | null }[] = [
    { label: 'Waited for pickup', value: summary.waitMs === null ? null : formatDuration(summary.waitMs) },
    { label: 'Work time', value: summary.cycleMs === null ? null : formatDuration(summary.cycleMs) },
    { label: 'Created to done', value: summary.leadMs === null ? null : formatDuration(summary.leadMs) },
    { label: 'Open for', value: summary.ageMs === null ? null : formatDuration(summary.ageMs) },
    { label: 'Time logged', value: loggedMinutes > 0 ? formatMinutes(loggedMinutes) : null },
  ];

  return (
    <Stack gap="5">
      <Button variant="ghost" alignSelf="flex-start" onClick={onBack}>
        ← Back to tasks
      </Button>

      {editingTask ? (
        <TaskForm task={task} onSave={saveTask} onCancel={() => setEditingTask(false)} />
      ) : (
        <Stack gap="2">
          <HStack gap="2" wrap="wrap">
            <Badge colorPalette={TASK_KIND_PALETTE[task.kind]} variant="subtle">
              {TASK_KIND_LABELS[task.kind]}
            </Badge>
            <Badge colorPalette={TASK_STATUS_PALETTE[summary.status]}>{TASK_STATUS_LABELS[summary.status]}</Badge>
            {project && (
              <Badge variant="outline">
                <Box w="2" h="2" rounded="full" style={{ background: project.color }} />
                {project.name}
              </Badge>
            )}
          </HStack>
          <Heading size="lg">{task.title}</Heading>
          <Text fontSize="sm" color="fg.muted">
            Requested by {personName(peers, task.created_by_peer_id)} · created {formatDateTime(task.created_at)}
            {summary.assignee && ` · assigned to ${personName(peers, summary.assignee.peer_id)}`}
            {summary.pickedUpBy && ` · picked up by ${personName(peers, summary.pickedUpBy.peer_id)}`}
            {summary.completedBy && ` · completed by ${personName(peers, summary.completedBy.peer_id)}`}
          </Text>
          {task.description && <Text whiteSpace="pre-wrap">{task.description}</Text>}
          {task.findings && (
            <Card.Root variant="subtle">
              <Card.Body py="3">
                <Text fontSize="sm" fontWeight="semibold" mb="1">
                  What I found
                </Text>
                <Text fontSize="sm" whiteSpace="pre-wrap">
                  {task.findings}
                </Text>
              </Card.Body>
            </Card.Root>
          )}
          <HStack gap="1">
            <Button size="xs" variant="ghost" onClick={() => setEditingTask(true)}>
              Edit task
            </Button>
            <Button size="xs" variant="ghost" colorPalette="red" onClick={deleteTask}>
              Delete task
            </Button>
          </HStack>
        </Stack>
      )}

      <Flex gap="6" wrap="wrap">
        {numbers
          .filter((item) => item.value !== null)
          .map((item) => (
            <Stack key={item.label} gap="0">
              <Text fontSize="xs" color="fg.muted">
                {item.label}
              </Text>
              <Text fontWeight="semibold">{item.value}</Text>
            </Stack>
          ))}
      </Flex>

      <ErrorAlert message={error} />

      <Stack gap="3">
        <HStack gap="2" wrap="wrap">
          {allowedEvents(summary.status).map((type) => (
            <Button
              key={type}
              size="sm"
              variant={action === type ? 'solid' : 'outline'}
              colorPalette={type === 'completed' ? 'green' : type === 'cancelled' || type === 'blocked' ? 'red' : 'blue'}
              onClick={() => setAction(action === type ? null : type)}
            >
              {EVENT_ACTION_LABELS[type]}
            </Button>
          ))}
        </HStack>
        {action && <TaskActionForm key={action} type={action} onSave={addEvent} onCancel={() => setAction(null)} />}
      </Stack>

      <Stack gap="3">
        <Heading size="md">Timeline</Heading>
        <TaskTimeline
          task={task}
          peers={peers}
          editingEventId={editingEventId}
          onEdit={(event) => setEditingEventId(event.id)}
          onDelete={deleteEvent}
          renderEditor={(event) => (
            <TaskActionForm
              type={event.type}
              event={event}
              onSave={(values) => saveEvent(event, values)}
              onCancel={() => setEditingEventId(null)}
            />
          )}
        />
      </Stack>

      {entries.length > 0 && (
        <Stack gap="2">
          <Heading size="md">Logged work</Heading>
          {entries.map((entry) => (
            <HStack key={entry.id} gap="3" fontSize="sm">
              <Text color="fg.muted" flex="none">
                {parseDateString(entry.entry_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
              </Text>
              <Text flex="1">{entry.title}</Text>
              {entry.duration_minutes !== null && <Text color="fg.muted">{formatMinutes(entry.duration_minutes)}</Text>}
            </HStack>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
