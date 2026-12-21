import type { CreatorsConfig } from '../config';
import type { Backend } from './types';

/** Loads the backend the build was configured for. Demo builds never load the Firebase SDK and the reverse. */
export async function loadBackend(config: CreatorsConfig): Promise<Backend> {
  if (config.demo) return (await import('./demo')).createDemoBackend();
  if (!config.firebase) throw new Error('The creator pages were built without a Firebase configuration.');
  return (await import('./firebase')).createFirebaseBackend(config, config.firebase);
}
