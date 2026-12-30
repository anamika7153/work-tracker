import { Box, Code, Heading, Text } from '@chakra-ui/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Provider } from './provider';
import { isConfigured } from './supabase';

function SetupMessage() {
  return (
    <Box maxW="md" mx="auto" mt="20" p="6" borderWidth="1px" rounded="lg">
      <Heading size="lg" mb="2">
        Setup is not finished
      </Heading>
      <Text>
        Copy <Code>.env.example</Code> to <Code>.env</Code>. Add your Supabase URL and anon key. Then restart the dev
        server.
      </Text>
    </Box>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider>{isConfigured ? <App /> : <SetupMessage />}</Provider>
  </StrictMode>,
);
