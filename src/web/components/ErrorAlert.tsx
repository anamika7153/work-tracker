import { Alert } from '@chakra-ui/react';

/** Show an error message. It shows nothing when the message is empty. */
export function ErrorAlert({ message }: { message: string }) {
  if (!message) return null;
  return (
    <Alert.Root status="error" size="sm">
      <Alert.Indicator />
      <Alert.Title>{message}</Alert.Title>
    </Alert.Root>
  );
}
