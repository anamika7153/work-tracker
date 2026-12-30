import { Button, Card, Field, Flex, HStack, Input, NativeSelect, Stack, Textarea } from '@chakra-ui/react';
import { useMemo, useState, type FormEvent } from 'react';
import { ENTRY_STATUSES, ENTRY_TYPES } from '../../shared/constants';
import type { Entry, EntryInput } from '../../shared/schemas';
import { summarize } from '../../shared/taskState';
import { useData } from '../data';
import { DEFAULT_STATUS, STATUS_LABELS, TYPE_LABELS } from '../labels';
import { ErrorAlert } from './ErrorAlert';

interface Props {
  date: string;
  /** Set this to edit an entry. Leave it out to add a new one. */
  entry?: Entry;
  onSave: (input: EntryInput) => Promise<void>;
  onCancel: () => void;
}

export function EntryForm({ date, entry, onSave, onCancel }: Props) {
  const { projects, peers, tasks } = useData();
  const [type, setType] = useState(entry?.type ?? 'task');
  const [status, setStatus] = useState(entry?.status ?? DEFAULT_STATUS.task);
  const [statusTouched, setStatusTouched] = useState(Boolean(entry));
  const [title, setTitle] = useState(entry?.title ?? '');
  const [projectId, setProjectId] = useState(entry?.project_id ?? '');
  const [peerId, setPeerId] = useState(entry?.peer_id ?? '');
  const [taskId, setTaskId] = useState(entry?.task_id ?? '');
  const [minutes, setMinutes] = useState(entry?.duration_minutes?.toString() ?? '');
  const [tags, setTags] = useState(entry?.tags.join(', ') ?? '');
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Offer the tasks that are still open, and the task that this entry already links to.
  const linkableTasks = useMemo(() => {
    const now = new Date();
    return tasks.filter((task) => {
      if (task.id === entry?.task_id) return true;
      const { status: taskStatus } = summarize(task, task.events, now);
      return taskStatus !== 'done' && taskStatus !== 'cancelled';
    });
  }, [tasks, entry?.task_id]);

  function chooseType(next: (typeof ENTRY_TYPES)[number]) {
    setType(next);
    // Keep the status that fits the type, unless the user already chose one.
    if (!statusTouched) setStatus(DEFAULT_STATUS[next]);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSave({
        entry_date: entry?.entry_date ?? date,
        type,
        status,
        title,
        notes,
        project_id: projectId || null,
        // Only a discussion has a peer.
        peer_id: type === 'discussion' ? peerId || null : null,
        task_id: taskId || null,
        duration_minutes: minutes === '' ? null : Number(minutes),
        tags: [...new Set(tags.split(',').map((tag) => tag.trim()).filter(Boolean))],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the entry.');
      setBusy(false);
    }
  }

  return (
    <Card.Root>
      <Card.Body>
        <form onSubmit={submit}>
          <Stack gap="4">
            <HStack wrap="wrap" gap="2" role="radiogroup" aria-label="Entry type">
              {ENTRY_TYPES.map((value) => (
                <Button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={type === value}
                  size="sm"
                  rounded="full"
                  colorPalette="blue"
                  variant={type === value ? 'solid' : 'outline'}
                  onClick={() => chooseType(value)}
                >
                  {TYPE_LABELS[value]}
                </Button>
              ))}
            </HStack>

            <Input
              placeholder={type === 'discussion' ? 'What did you discuss? For example: The report API pagination' : 'What did you work on?'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              required
              autoFocus
            />

            <Flex gap="3" wrap="wrap">
              <Field.Root flex="1" minW="140px">
                <Field.Label>Status</Field.Label>
                <NativeSelect.Root>
                  <NativeSelect.Field
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value as typeof status);
                      setStatusTouched(true);
                    }}
                  >
                    {ENTRY_STATUSES.map((value) => (
                      <option key={value} value={value}>
                        {STATUS_LABELS[value]}
                      </option>
                    ))}
                  </NativeSelect.Field>
                  <NativeSelect.Indicator />
                </NativeSelect.Root>
              </Field.Root>
              <Field.Root flex="1" minW="140px">
                <Field.Label>Project</Field.Label>
                <NativeSelect.Root>
                  <NativeSelect.Field value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                    <option value="">No project</option>
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </NativeSelect.Field>
                  <NativeSelect.Indicator />
                </NativeSelect.Root>
              </Field.Root>
              <Field.Root flex="1" minW="140px">
                <Field.Label>Minutes</Field.Label>
                <Input type="number" min={0} max={1440} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
              </Field.Root>
            </Flex>

            <Flex gap="3" wrap="wrap">
              {type === 'discussion' && (
                <Field.Root flex="1" minW="140px">
                  <Field.Label>Talked with</Field.Label>
                  <NativeSelect.Root>
                    <NativeSelect.Field value={peerId} onChange={(e) => setPeerId(e.target.value)}>
                      <option value="">No peer</option>
                      {peers.map((peer) => (
                        <option key={peer.id} value={peer.id}>
                          {peer.name}
                        </option>
                      ))}
                    </NativeSelect.Field>
                    <NativeSelect.Indicator />
                  </NativeSelect.Root>
                </Field.Root>
              )}
              <Field.Root flex="1" minW="140px">
                <Field.Label>Linked task</Field.Label>
                <NativeSelect.Root>
                  <NativeSelect.Field value={taskId} onChange={(e) => setTaskId(e.target.value)}>
                    <option value="">No task</option>
                    {linkableTasks.map((task) => (
                      <option key={task.id} value={task.id}>
                        {task.title}
                      </option>
                    ))}
                  </NativeSelect.Field>
                  <NativeSelect.Indicator />
                </NativeSelect.Root>
              </Field.Root>
            </Flex>

            <Field.Root>
              <Field.Label>Tags (separate with commas)</Field.Label>
              <Input value={tags} onChange={(e) => setTags(e.target.value)} />
            </Field.Root>

            <Field.Root>
              <Field.Label>Notes</Field.Label>
              <Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={10000} />
            </Field.Root>

            <ErrorAlert message={error} />
            <HStack>
              <Button type="submit" colorPalette="blue" loading={busy}>
                {entry ? 'Save changes' : 'Add entry'}
              </Button>
              <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
                Cancel
              </Button>
            </HStack>
          </Stack>
        </form>
      </Card.Body>
    </Card.Root>
  );
}
