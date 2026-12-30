import { Button, Card, Field, Flex, HStack, Input, NativeSelect, Stack, Text, Textarea } from '@chakra-ui/react';
import { useState, type FormEvent } from 'react';
import { TASK_KINDS } from '../../shared/constants';
import type { Entry, Task, TaskInput } from '../../shared/schemas';
import { useData } from '../data';
import { TASK_KIND_LABELS } from '../labels';
import { fromLocalInput, toLocalInput } from '../time';
import { ErrorAlert } from './ErrorAlert';
import { fromPeerId, NONE, PersonSelect, toPeerId } from './PersonSelect';

interface Props {
  /** Set this to edit a task. Leave it out to create one. */
  task?: Task;
  /** The discussion that led to this task. The form uses its project and peer as defaults. */
  originEntry?: Entry;
  onSave: (values: TaskInput) => Promise<void>;
  onCancel: () => void;
}

export function TaskForm({ task, originEntry, onSave, onCancel }: Props) {
  const { projects, peers } = useData();
  const [title, setTitle] = useState(task?.title ?? '');
  const [kind, setKind] = useState(task?.kind ?? 'task');
  const [projectId, setProjectId] = useState(task?.project_id ?? originEntry?.project_id ?? '');
  const [createdBy, setCreatedBy] = useState(fromPeerId(task ? task.created_by_peer_id : (originEntry?.peer_id ?? null)));
  const [createdAt, setCreatedAt] = useState(toLocalInput(task?.created_at ?? new Date()));
  // Send the time only when the user changed it. Otherwise the server uses the time of the save.
  const [createdAtTouched, setCreatedAtTouched] = useState(false);
  const [assignTo, setAssignTo] = useState(NONE);
  const [description, setDescription] = useState(task?.description ?? '');
  const [findings, setFindings] = useState(task?.findings ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSave({
        title,
        kind,
        description,
        findings,
        project_id: projectId || null,
        created_by_peer_id: toPeerId(createdBy),
        ...(createdAtTouched ? { created_at: fromLocalInput(createdAt) } : {}),
        // Only a new task can be assigned here. Later steps use the buttons on the task page.
        ...(!task && assignTo !== NONE ? { initial_assignee: { peer_id: toPeerId(assignTo) } } : {}),
        ...(!task && originEntry ? { origin_entry_id: originEntry.id } : {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the task.');
      setBusy(false);
    }
  }

  return (
    <Card.Root>
      <Card.Body>
        <form onSubmit={submit}>
          <Stack gap="4">
            {originEntry && (
              <Text fontSize="sm" color="fg.muted">
                From the discussion: {originEntry.title}
              </Text>
            )}
            <Input
              placeholder="What must be done? For example: Add pagination to the report API"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              required
              autoFocus
            />

            <Flex gap="3" wrap="wrap">
              <Field.Root flex="1" minW="140px">
                <Field.Label>Kind</Field.Label>
                <NativeSelect.Root>
                  <NativeSelect.Field value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
                    {TASK_KINDS.map((value) => (
                      <option key={value} value={value}>
                        {TASK_KIND_LABELS[value]}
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
            </Flex>

            <Flex gap="3" wrap="wrap">
              <PersonSelect label="Requested by" value={createdBy} onChange={setCreatedBy} peers={peers} />
              <Field.Root flex="1" minW="200px">
                <Field.Label>Created</Field.Label>
                <Input
                  type="datetime-local"
                  value={createdAt}
                  onChange={(e) => {
                    setCreatedAt(e.target.value);
                    setCreatedAtTouched(true);
                  }}
                />
              </Field.Root>
              {!task && (
                <PersonSelect
                  label="Assign to"
                  value={assignTo}
                  onChange={setAssignTo}
                  peers={peers}
                  noneLabel="Not assigned yet"
                />
              )}
            </Flex>

            <Field.Root>
              <Field.Label>Description</Field.Label>
              <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={10000} />
            </Field.Root>
            <Field.Root>
              <Field.Label>What I found</Field.Label>
              <Textarea rows={3} value={findings} onChange={(e) => setFindings(e.target.value)} maxLength={10000} />
            </Field.Root>

            <ErrorAlert message={error} />
            <HStack>
              <Button type="submit" colorPalette="blue" loading={busy}>
                {task ? 'Save changes' : 'Create task'}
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
