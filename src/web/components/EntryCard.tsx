import { Badge, Box, Button, Card, Heading, HStack, NativeSelect, Spacer, Stack, Text } from '@chakra-ui/react';
import { ENTRY_STATUSES, type EntryStatus } from '../../shared/constants';
import type { Entry, Peer, Project, Task } from '../../shared/schemas';
import { formatMinutes, STATUS_LABELS, STATUS_PALETTE, TYPE_LABELS, TYPE_PALETTE } from '../labels';

interface Props {
  entry: Entry;
  project?: Project;
  /** The peer of a discussion. */
  peer?: Peer;
  /** The task that this entry links to. */
  task?: Task;
  /** The tasks that this discussion led to. */
  followUps: Task[];
  onStatusChange: (status: EntryStatus) => void;
  onEdit: () => void;
  onDelete: () => void;
  onOpenTask: (id: string) => void;
  onAddFollowUp: () => void;
}

export function EntryCard({
  entry,
  project,
  peer,
  task,
  followUps,
  onStatusChange,
  onEdit,
  onDelete,
  onOpenTask,
  onAddFollowUp,
}: Props) {
  return (
    <Card.Root>
      <Card.Body>
        <Stack gap="2">
          <HStack wrap="wrap" gap="2">
            <Badge colorPalette={TYPE_PALETTE[entry.type]} variant="subtle">
              {TYPE_LABELS[entry.type]}
            </Badge>
            {peer && (
              <Text fontSize="sm" fontWeight="medium">
                with {peer.name}
              </Text>
            )}
            {project && (
              <Badge variant="outline">
                <Box w="2" h="2" rounded="full" style={{ background: project.color }} />
                {project.name}
              </Badge>
            )}
            {entry.duration_minutes !== null && (
              <Text fontSize="sm" color="fg.muted">
                {formatMinutes(entry.duration_minutes)}
              </Text>
            )}
            <Spacer />
            <NativeSelect.Root size="xs" width="auto" colorPalette={STATUS_PALETTE[entry.status]}>
              <NativeSelect.Field
                value={entry.status}
                onChange={(e) => onStatusChange(e.target.value as EntryStatus)}
                aria-label="Status"
              >
                {ENTRY_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {STATUS_LABELS[value]}
                  </option>
                ))}
              </NativeSelect.Field>
              <NativeSelect.Indicator />
            </NativeSelect.Root>
          </HStack>

          <Heading size="sm">{entry.title}</Heading>
          {entry.notes && (
            <Text fontSize="sm" color="fg.muted" whiteSpace="pre-wrap">
              {entry.notes}
            </Text>
          )}
          {entry.tags.length > 0 && (
            <HStack wrap="wrap" gap="2">
              {entry.tags.map((tag) => (
                <Text key={tag} fontSize="sm" color="fg.muted">
                  #{tag}
                </Text>
              ))}
            </HStack>
          )}

          {(task || followUps.length > 0) && (
            <HStack wrap="wrap" gap="2">
              {task && (
                <Button size="xs" variant="outline" onClick={() => onOpenTask(task.id)}>
                  Task: {task.title}
                </Button>
              )}
              {followUps.map((followUp) => (
                <Button key={followUp.id} size="xs" variant="outline" colorPalette="orange" onClick={() => onOpenTask(followUp.id)}>
                  Follow-up: {followUp.title}
                </Button>
              ))}
            </HStack>
          )}

          <HStack gap="1">
            <Button size="xs" variant="ghost" onClick={onEdit}>
              Edit
            </Button>
            {entry.type === 'discussion' && (
              <Button size="xs" variant="ghost" onClick={onAddFollowUp}>
                + Follow-up task
              </Button>
            )}
            <Button size="xs" variant="ghost" colorPalette="red" onClick={onDelete}>
              Delete
            </Button>
          </HStack>
        </Stack>
      </Card.Body>
    </Card.Root>
  );
}
