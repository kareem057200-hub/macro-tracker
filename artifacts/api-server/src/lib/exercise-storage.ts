import { Storage } from '@google-cloud/storage';

// Replit sidecar authentication; no service-account keys stored in this project.
const REPLIT_SIDECAR_ENDPOINT = 'http://127.0.0.1:1106';
export const exerciseStorage = new Storage({
  credentials: {
    audience: 'replit',
    subject_token_type: 'access_token',
    token_url: `${REPLIT_SIDECAR_ENDPOINT}/token`,
    type: 'external_account',
    credential_source: {
      url: `${REPLIT_SIDECAR_ENDPOINT}/credential`,
      format: { type: 'json', subject_token_field_name: 'access_token' },
    },
    universe_domain: 'googleapis.com',
  },
  projectId: '',
});

export function exercisePublicFile(relativePath: string) {
  const root = process.env.PUBLIC_OBJECT_SEARCH_PATHS?.split(',')[0]?.trim();
  if (!root) throw new Error('Exercise media storage is not configured');
  const [, bucket, ...parts] = root.split('/');
  if (!bucket) throw new Error('Exercise media storage path is invalid');
  return exerciseStorage.bucket(bucket).file([...parts, 'exercise-library', relativePath].join('/'));
}
