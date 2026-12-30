import { Badge, Box, Button, Card, Flex, Heading, HStack, Stack, Text } from '@chakra-ui/react';
import { useMemo, useState } from 'react';
import type { TaskStatus } from '../../shared/constants';
import type { Peer, Project, Task, TaskInput } from '../../shared/schemas';
import { summarize, type TaskSummary } from '../../shared/taskState';
import { api } from '../api';
import { TaskForm } from '../components/TaskForm';
import { useData } from '../data';
import { personName, TASK_KIND_LABELS, TASK_KIND_PALETTE, TASK_STATUS_LABELS, TASK_STATUS_PALETTE } from '../labels';
import { formatDuration } from '../time';

const SECTIONS: { title: string; statuses: TaskStatus[] }[] = [
  { title: 'Waiting for pickup', statuses: ['open', 'assigned'] },
  { title: 'In progress', statuses: ['in_progress'] },
  { title: 'Blocked', statuses: ['blocked'] },
  { title: 'Done', statuses: ['done'] },
  { title: 'Cancelled', statuses: ['cancelled'] },
];

/** One line about the state of the task, for example "Assigned to Priya · waiting 22 h". */
function stateLine(summary: TaskSummary, peers: readonly Peer[]): string {
  const person = (ref: TaskSummary['assignee']) => (ref ? personName(peers, ref.peer_id) : 'nobody');
  const age = formatDuration(summary.ageMs ?? 0);
  switch (summary.status) {
    case 'open':
      return `Not assigned · open for ${age}`;
    case 'assigned':
      return `Assigned to ${person(summary.assignee)} · waiting ${formatDuration(summary.waitingMs ?? 0)}`;
    case 'in_progress':
      return `In progress with ${person(summary.pickedUpBy)} · open for ${age}`;
    case 'blocked':
      return `Blocked · open for ${age}`;
    case 'done':
      return `Done by ${person(summary.completedBy)} · took ${formatDuration(summary.leadMs ?? 0)} in total`;
    case 'cancelled':
      return 'Cancelled';
  }
}

export function TasksPage({ onOpenTask }: { onOpenTask: (id: string) => void }) {
  const { tasks, peers, projects, upsertTask } = useData();
  const [creating, setCreating] = useState(false);

  const rows = useMemo(() => {
    const now = new Date();
    return tasks.map((task) => ({ task, summary: summarize(task, task.events, now) }));
  }, [tasks]);

  async function create(values: TaskInput) {
    const task = await api.createTask(values);
    upsertTask(task);
    setCreating(false);
    onOpenTask(task.id);
  }

  return (
    <Stack gap="5">
      <Flex align="center" gap="3">
        <Heading size="lg">Tasks</Heading>
        {!creating && (
          <Button colorPalette="blue" ml="auto" onClick={() => setCreating(true)}>
            + New task
          </Button>
        )}
      </Flex>

      {creating && <TaskForm onSave={create} onCancel={() => setCreating(false)} />}

      {tasks.length === 0 && !creating && (
        <Text color="fg.muted" textAlign="center" py="8">
          No tasks yet. Add one here, or add a follow-up task to a discussion.
        </Text>
      )}

      {SECTIONS.map((section) => {
        const sectionRows = rows.filter((row) => section.statuses.includes(row.summary.status));
        if (sectionRows.length === 0) return null;
        return (
          <Stack key={section.title} gap="2">
            <Text fontWeight="semibold" color="fg.muted">
              {section.title} ({sectionRows.length})
            </Text>
            {sectionRows.map(({ task, summary }) => (
              <TaskRow
                key={task.id}
                task={task}
                summary={summary}
                project={projects.find((project) => project.id === task.project_id)}
                peers={peers}
                onOpen={() => onOpenTask(task.id)}
              />
            ))}
          </Stack>
        );
      })}
    </Stack>
  );
}

function TaskRow(props: {
  task: Task;
  summary: TaskSummary;
  project?: Project;
  peers: readonly Peer[];
  onOpen: () => void;
}) {
  const { task, summary, project } = props;
  return (
    <Card.Root
      role="button"
      tabIndex={0}
      cursor="pointer"
      _hover={{ bg: 'bg.muted' }}
      onClick={props.onOpen}
      onKeyDown={(e) => e.key === 'Enter' && props.onOpen()}
    >
      <Card.Body py="3">
        <Stack gap="1">
          <HStack gap="2" wrap="wrap">
            <Badge colorPalette={TASK_KIND_PALETTE[task.kind]} variant="subtle">
              {TASK_KIND_LABELS[task.kind]}
            </Badge>
            {project && (
              <Badge variant="outline">
                <Box w="2" h="2" rounded="full" style={{ background: project.color }} />
                {project.name}
              </Badge>
            )}
            <Badge colorPalette={TASK_STATUS_PALETTE[summary.status]} variant="subtle" ml="auto">
              {TASK_STATUS_LABELS[summary.status]}
            </Badge>
          </HStack>
          <Heading size="sm">{task.title}</Heading>
          <Text fontSize="sm" color="fg.muted">
            {stateLine(summary, props.peers)}
          </Text>
        </Stack>
      </Card.Body>
    </Card.Root>
  );
}
