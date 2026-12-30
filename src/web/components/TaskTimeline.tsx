import { Box, Button, Flex, HStack, Stack, Text } from '@chakra-ui/react';
import type { ReactNode } from 'react';
import type { Peer, Task, TaskEvent } from '../../shared/schemas';
import { sortEvents } from '../../shared/taskState';
import { describeEvent, personName } from '../labels';
import { formatDateTime, formatDuration } from '../time';

interface Props {
  task: Task;
  peers: readonly Peer[];
  editingEventId: string | null;
  onEdit: (event: TaskEvent) => void;
  onDelete: (event: TaskEvent) => void;
  /** Show the form for the step that the user edits. */
  renderEditor: (event: TaskEvent) => ReactNode;
}

interface Row {
  key: string;
  text: string;
  at: string;
  originalAt: string;
  note: string;
  event?: TaskEvent;
}

export function TaskTimeline({ task, peers, editingEventId, onEdit, onDelete, renderEditor }: Props) {
  const rows: Row[] = [
    {
      key: 'created',
      text: `Created by ${task.created_by_peer_id === null ? 'you' : personName(peers, task.created_by_peer_id)}`,
      at: task.created_at,
      originalAt: task.original_created_at,
      note: '',
    },
    ...sortEvents(task.events).map((event) => ({
      key: event.id,
      text: describeEvent(event, peers),
      at: event.occurred_at,
      originalAt: event.original_occurred_at,
      note: event.note,
      event,
    })),
  ];

  return (
    <Stack gap="0">
      {rows.map((row, index) => {
        const previous = rows[index - 1];
        const gap = previous ? Date.parse(row.at) - Date.parse(previous.at) : null;
        const edited = Date.parse(row.at) !== Date.parse(row.originalAt);
        const isLast = index === rows.length - 1;
        const editing = row.event !== undefined && editingEventId === row.event.id;

        return (
          <Flex key={row.key} gap="3">
            <Flex direction="column" align="center" flex="none" w="3">
              <Box w="3" h="3" mt="1.5" rounded="full" bg={index === 0 ? 'fg.muted' : 'blue.solid'} />
              {!isLast && <Box flex="1" w="2px" bg="border" my="1" />}
            </Flex>
            <Stack gap="1" pb={isLast ? '0' : '5'} flex="1" minW="0">
              <HStack gap="2" wrap="wrap">
                <Text fontWeight="medium">{row.text}</Text>
                {gap !== null && (
                  <Text fontSize="sm" color="fg.muted">
                    {gap > 0 ? `after ${formatDuration(gap)}` : 'at the same time'}
                  </Text>
                )}
              </HStack>
              <Text fontSize="sm" color="fg.muted">
                {formatDateTime(row.at)}
                {edited && ` · edited, was ${formatDateTime(row.originalAt)}`}
              </Text>
              {row.note && (
                <Text fontSize="sm" whiteSpace="pre-wrap">
                  {row.note}
                </Text>
              )}
              {row.event && !editing && (
                <HStack gap="1">
                  <Button size="xs" variant="ghost" onClick={() => onEdit(row.event!)}>
                    Edit
                  </Button>
                  <Button size="xs" variant="ghost" colorPalette="red" onClick={() => onDelete(row.event!)}>
                    Delete
                  </Button>
                </HStack>
              )}
              {row.event && editing && renderEditor(row.event)}
            </Stack>
          </Flex>
        );
      })}
    </Stack>
  );
}
