import { Button, Card, Field, Flex, HStack, Input, Stack, Textarea } from '@chakra-ui/react';
import { useState, type FormEvent } from 'react';
import type { TaskEventType } from '../../shared/constants';
import type { TaskEvent, TaskEventInput } from '../../shared/schemas';
import { useData } from '../data';
import { EVENT_ACTION_LABELS, EVENT_ACTOR_LABELS } from '../labels';
import { fromLocalInput, toLocalInput } from '../time';
import { ErrorAlert } from './ErrorAlert';
import { fromPeerId, PersonSelect, toPeerId } from './PersonSelect';

interface Props {
  type: TaskEventType;
  /** Set this to edit a step. Leave it out to add a new step. */
  event?: TaskEvent;
  onSave: (values: TaskEventInput) => Promise<void>;
  onCancel: () => void;
}

/** The form for one step of a task: who, when and a note. */
export function TaskActionForm({ type, event, onSave, onCancel }: Props) {
  const { peers } = useData();
  const [actor, setActor] = useState(fromPeerId(event?.actor_peer_id ?? null));
  const [assignee, setAssignee] = useState(fromPeerId(event?.assignee_peer_id ?? null));
  const [when, setWhen] = useState(toLocalInput(event?.occurred_at ?? new Date()));
  // Send the time only when the user changed it. Otherwise the server uses the time of the save.
  const [whenTouched, setWhenTouched] = useState(false);
  const [note, setNote] = useState(event?.note ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSave({
        type,
        ...(whenTouched ? { occurred_at: fromLocalInput(when) } : {}),
        actor_peer_id: toPeerId(actor),
        assignee_peer_id: type === 'assigned' ? toPeerId(assignee) : null,
        note,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the step.');
      setBusy(false);
    }
  }

  return (
    <Card.Root variant="outline">
      <Card.Body>
        <form onSubmit={submit}>
          <Stack gap="3">
            <Flex gap="3" wrap="wrap">
              <PersonSelect label={EVENT_ACTOR_LABELS[type]} value={actor} onChange={setActor} peers={peers} />
              {type === 'assigned' && (
                <PersonSelect label="Assigned to" value={assignee} onChange={setAssignee} peers={peers} />
              )}
              <Field.Root flex="1" minW="200px">
                <Field.Label>When</Field.Label>
                <Input
                  type="datetime-local"
                  value={when}
                  onChange={(e) => {
                    setWhen(e.target.value);
                    setWhenTouched(true);
                  }}
                />
              </Field.Root>
            </Flex>
            <Field.Root>
              <Field.Label>Note (optional)</Field.Label>
              <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
            </Field.Root>
            <ErrorAlert message={error} />
            <HStack>
              <Button type="submit" size="sm" colorPalette="blue" loading={busy}>
                {event ? 'Save changes' : EVENT_ACTION_LABELS[type]}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={onCancel} disabled={busy}>
                Cancel
              </Button>
            </HStack>
          </Stack>
        </form>
      </Card.Body>
    </Card.Root>
  );
}
