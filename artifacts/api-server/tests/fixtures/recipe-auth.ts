export function getAuth(req: { headers: Record<string, string | undefined> }) {
  return { userId: req.headers['x-test-owner'] ?? null };
}
