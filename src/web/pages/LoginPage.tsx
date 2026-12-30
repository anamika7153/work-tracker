import { Alert, Button, Card, Center, Field, Input, Stack } from '@chakra-ui/react';
import { useState, type FormEvent } from 'react';
import { ErrorAlert } from '../components/ErrorAlert';
import { supabase } from '../supabase';

export function LoginPage() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');

    if (mode === 'signin') {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) setError(signInError.message);
    } else {
      const { data, error: signUpError } = await supabase.auth.signUp({ email, password });
      if (signUpError) setError(signUpError.message);
      // When the project asks for email confirmation, Supabase returns no session yet.
      else if (!data.session) setInfo('Check your email and open the link to confirm your account.');
    }
    setBusy(false);
  }

  return (
    <Center minH="100vh" bg="bg.subtle" px="4">
      <Card.Root w="full" maxW="sm">
        <Card.Header>
          <Card.Title>Work Tracker</Card.Title>
          <Card.Description>{mode === 'signin' ? 'Sign in to see your log.' : 'Create an account.'}</Card.Description>
        </Card.Header>
        <Card.Body>
          <form onSubmit={submit}>
            <Stack gap="4">
              <Field.Root>
                <Field.Label>Email</Field.Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
              </Field.Root>
              <Field.Root>
                <Field.Label>Password</Field.Label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                />
              </Field.Root>
              <ErrorAlert message={error} />
              {info && (
                <Alert.Root status="info" size="sm">
                  <Alert.Indicator />
                  <Alert.Title>{info}</Alert.Title>
                </Alert.Root>
              )}
              <Button type="submit" colorPalette="blue" loading={busy}>
                {mode === 'signin' ? 'Sign in' : 'Sign up'}
              </Button>
            </Stack>
          </form>
        </Card.Body>
        <Card.Footer>
          <Button variant="plain" size="sm" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
            {mode === 'signin' ? 'Need an account? Sign up' : 'Have an account? Sign in'}
          </Button>
        </Card.Footer>
      </Card.Root>
    </Center>
  );
}
