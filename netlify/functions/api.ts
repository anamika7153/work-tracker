import serverless from 'serverless-http';
import { createApp } from '../../src/server/app';

// Netlify runs the Express app inside this function.
export const handler = serverless(createApp());
