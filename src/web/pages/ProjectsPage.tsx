import { Button, Card, Flex, Heading, Input, Stack, Text } from '@chakra-ui/react';
import { useState, type FormEvent } from 'react';
import type { Project } from '../../shared/schemas';
import { api } from '../api';
import { ErrorAlert } from '../components/ErrorAlert';
import { useData } from '../data';

export function ProjectsPage() {
  const { projects, reloadProjects: onChanged } = useData();
  const [name, setName] = useState('');
  const [color, setColor] = useState('#6366f1');
  const [error, setError] = useState('');

  /** Run an API call, then reload the project list. Show any error. */
  async function run(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The request failed.');
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    await run(async () => {
      await api.createProject({ name, color });
      setName('');
    });
  }

  return (
    <Stack gap="4">
      <Heading size="lg">Projects</Heading>
      <Text color="fg.muted">A project is one repo or area of work. Its color shows as a badge on each entry.</Text>

      <Card.Root>
        <Card.Body>
          <form onSubmit={add}>
            <Flex gap="3" align="center">
              <Input placeholder="Project name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
              <ColorInput value={color} onChange={setColor} />
              <Button type="submit" colorPalette="blue">
                Add project
              </Button>
            </Flex>
          </form>
        </Card.Body>
      </Card.Root>

      <ErrorAlert message={error} />

      {projects.map((project) => (
        <ProjectRow
          key={project.id}
          project={project}
          onSave={(changes) => run(() => api.updateProject(project.id, changes))}
          onDelete={() => {
            if (window.confirm(`Delete "${project.name}"? Its entries stay, with no project.`)) {
              void run(() => api.deleteProject(project.id));
            }
          }}
        />
      ))}
      {projects.length === 0 && (
        <Text color="fg.muted" textAlign="center" py="8">
          No projects yet.
        </Text>
      )}
    </Stack>
  );
}

function ColorInput(props: { value: string; onChange: (value: string) => void }) {
  return (
    <Input
      type="color"
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
      aria-label="Color"
      w="14"
      p="1"
      flex="none"
    />
  );
}

function ProjectRow(props: {
  project: Project;
  onSave: (changes: { name: string; color: string }) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(props.project.name);
  const [color, setColor] = useState(props.project.color);
  const changed = name !== props.project.name || color !== props.project.color;

  return (
    <Card.Root>
      <Card.Body>
        <Flex gap="3" align="center">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-label="Name" />
          <ColorInput value={color} onChange={setColor} />
          <Button colorPalette="blue" disabled={!changed || !name.trim()} onClick={() => props.onSave({ name, color })}>
            Save
          </Button>
          <Button variant="ghost" colorPalette="red" onClick={props.onDelete}>
            Delete
          </Button>
        </Flex>
      </Card.Body>
    </Card.Root>
  );
}
