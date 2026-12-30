import { Button, Card, Flex, Heading, HStack, Input, Spinner, Stack, Text } from '@chakra-ui/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Entry, PeerWithStats } from '../../shared/schemas';
import { summarize } from '../../shared/taskState';
import { api } from '../api';
import { ErrorAlert } from '../components/ErrorAlert';
import { useData } from '../data';
import { formatMinutes } from '../labels';
import { parseDateString, shiftDate, toDateString } from '../time';

export function PeersPage({ onOpenTask }: { onOpenTask: (id: string) => void }) {
  const { peers, reloadPeers } = useData();
  const [name, setName] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState('');

  /** Run an API call, then reload the peers. Show any error. */
  async function run(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
      await reloadPeers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The request failed.');
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    await run(async () => {
      await api.createPeer(name);
      setName('');
    });
  }

  return (
    <Stack gap="4">
      <Heading size="lg">Peers</Heading>
      <Text color="fg.muted">
        A peer is a person you talk to or work with. Pick a peer on a discussion to count your calls and time.
      </Text>

      <Card.Root>
        <Card.Body>
          <form onSubmit={add}>
            <Flex gap="3">
              <Input placeholder="Peer name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
              <Button type="submit" colorPalette="blue">
                Add peer
              </Button>
            </Flex>
          </form>
        </Card.Body>
      </Card.Root>

      <ErrorAlert message={error} />

      {peers.map((peer) => (
        <PeerCard
          key={peer.id}
          peer={peer}
          open={openId === peer.id}
          onToggle={() => setOpenId(openId === peer.id ? null : peer.id)}
          onRename={(next) => run(() => api.updatePeer(peer.id, next))}
          onDelete={() => {
            if (window.confirm(`Delete the peer "${peer.name}"?`)) void run(() => api.deletePeer(peer.id));
          }}
          onOpenTask={onOpenTask}
        />
      ))}
      {peers.length === 0 && (
        <Text color="fg.muted" textAlign="center" py="8">
          No peers yet.
        </Text>
      )}
    </Stack>
  );
}

function PeerCard(props: {
  peer: PeerWithStats;
  open: boolean;
  onToggle: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onOpenTask: (id: string) => void;
}) {
  const { peer } = props;
  const [name, setName] = useState(peer.name);

  return (
    <Card.Root>
      <Card.Body>
        <Stack gap="3">
          <Flex align="center" gap="3" wrap="wrap">
            <Button variant="ghost" onClick={props.onToggle} aria-expanded={props.open}>
              {props.open ? '▾' : '▸'} {peer.name}
            </Button>
            <Text fontSize="sm" color="fg.muted">
              {peer.call_count} {peer.call_count === 1 ? 'call' : 'calls'}
              {peer.total_minutes > 0 && ` · ${formatMinutes(peer.total_minutes)}`}
              {peer.last_call_date &&
                ` · last on ${parseDateString(peer.last_call_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`}
            </Text>
          </Flex>
          {props.open && (
            <>
              <HStack gap="2">
                <Input size="sm" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-label="Name" />
                <Button size="sm" disabled={!name.trim() || name === peer.name} onClick={() => props.onRename(name)}>
                  Rename
                </Button>
                <Button size="sm" variant="ghost" colorPalette="red" onClick={props.onDelete}>
                  Delete
                </Button>
              </HStack>
              <PeerDetail peer={peer} onOpenTask={props.onOpenTask} />
            </>
          )}
        </Stack>
      </Card.Body>
    </Card.Root>
  );
}

function PeerDetail({ peer, onOpenTask }: { peer: PeerWithStats; onOpenTask: (id: string) => void }) {
  const { tasks } = useData();
  const [calls, setCalls] = useState<Entry[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    api
      .listEntries({ peer_id: peer.id })
      .then((rows) => !ignore && setCalls(rows))
      .catch((err: unknown) => !ignore && setError(err instanceof Error ? err.message : 'Could not load calls.'));
    return () => {
      ignore = true;
    };
  }, [peer.id, peer.call_count]);

  // The week starts on Monday.
  const weekStart = useMemo(() => {
    const today = toDateString(new Date());
    const daysSinceMonday = (parseDateString(today).getDay() + 6) % 7;
    return shiftDate(today, -daysSinceMonday);
  }, []);
  const thisWeek = (calls ?? []).filter((entry) => entry.entry_date >= weekStart);
  const weekMinutes = thisWeek.reduce((sum, entry) => sum + (entry.duration_minutes ?? 0), 0);

  const related = useMemo(() => {
    const now = new Date();
    return tasks
      .map((task) => ({ task, summary: summarize(task, task.events, now) }))
      .filter(
        ({ task, summary }) =>
          task.created_by_peer_id === peer.id ||
          (summary.assignee?.peer_id === peer.id && summary.status !== 'done' && summary.status !== 'cancelled'),
      );
  }, [tasks, peer.id]);

  return (
    <Stack gap="4">
      <ErrorAlert message={error} />
      {calls === null && !error && <Spinner size="sm" />}

      {calls !== null && (
        <Stack gap="1">
          <Text fontWeight="semibold">
            This week: {thisWeek.length} {thisWeek.length === 1 ? 'call' : 'calls'}
            {weekMinutes > 0 && `, ${formatMinutes(weekMinutes)}`}
          </Text>
          {calls.length === 0 ? (
            <Text fontSize="sm" color="fg.muted">
              No calls with this peer yet.
            </Text>
          ) : (
            calls.map((entry) => (
              <HStack key={entry.id} gap="3" fontSize="sm">
                <Text color="fg.muted" flex="none" w="16">
                  {parseDateString(entry.entry_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                </Text>
                <Text flex="1">{entry.title}</Text>
                {entry.duration_minutes !== null && (
                  <Text color="fg.muted">{formatMinutes(entry.duration_minutes)}</Text>
                )}
              </HStack>
            ))
          )}
        </Stack>
      )}

      {related.length > 0 && (
        <Stack gap="1">
          <Text fontWeight="semibold">Tasks with this peer</Text>
          {related.map(({ task, summary }) => (
            <HStack key={task.id} gap="2" fontSize="sm">
              <Button size="xs" variant="plain" onClick={() => onOpenTask(task.id)}>
                {task.title}
              </Button>
              <Text color="fg.muted">
                {task.created_by_peer_id === peer.id ? 'requested by them' : 'assigned to them'} · {summary.status.replace('_', ' ')}
              </Text>
            </HStack>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
