import { useAuth } from '@clerk/expo';
import { useEffect, useRef } from 'react';
export function usePrivateOwner() {
  const { userId, isSignedIn } = useAuth();
  const owner = isSignedIn && userId ? `user:${userId}` : 'guest';
  const lifetime = useRef(new AbortController());
  useEffect(() => () => lifetime.current.abort(), []);
  return {
    key: (name: string) => `${name}:owner:${owner}`,
    active: () => !lifetime.current.signal.aborted,
    signal: lifetime.current.signal,
  };
}
