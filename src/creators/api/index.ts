import type { CreatorsConfig } from '../config';
import type { Backend } from './types';

/**
 * Loads the backend the build was configured for. The build variable is read here as well, so that the bundler leaves
 * the sample data out of every build that is not a demo.
 */
export async function loadBackend(config: CreatorsConfig): Promise<Backend> {
  if (import.meta.env.PUBLIC_CREATORS_DEMO && config.demo) return (await import('./demo')).createDemoBackend();
  if (!config.firebase) throw new Error('The creator pages were built without a Firebase configuration.');
  return (await import('./firebase')).createFirebaseBackend(config, config.firebase);
}
