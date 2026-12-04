import { startTestHost } from './test-host.mjs';

export default async function globalSetup() {
  return startTestHost();
}
