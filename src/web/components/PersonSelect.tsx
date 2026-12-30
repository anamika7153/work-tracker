import { Field, NativeSelect } from '@chakra-ui/react';
import type { Peer } from '../../shared/schemas';

// The select works with strings. "me" means you, and "none" means nobody. Any other value is a peer id.
export const ME = 'me';
export const NONE = 'none';

/** Turn the select value into the id that the API uses. A null id means you. */
export function toPeerId(value: string): string | null {
  return value === ME ? null : value;
}

export function fromPeerId(id: string | null): string {
  return id ?? ME;
}

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  peers: readonly Peer[];
  /** Add a first option with the value NONE, for a field that can stay empty. */
  noneLabel?: string;
}

export function PersonSelect({ label, value, onChange, peers, noneLabel }: Props) {
  return (
    <Field.Root flex="1" minW="140px">
      <Field.Label>{label}</Field.Label>
      <NativeSelect.Root>
        <NativeSelect.Field value={value} onChange={(e) => onChange(e.target.value)}>
          {noneLabel && <option value={NONE}>{noneLabel}</option>}
          <option value={ME}>You</option>
          {peers.map((peer) => (
            <option key={peer.id} value={peer.id}>
              {peer.name}
            </option>
          ))}
        </NativeSelect.Field>
        <NativeSelect.Indicator />
      </NativeSelect.Root>
    </Field.Root>
  );
}
