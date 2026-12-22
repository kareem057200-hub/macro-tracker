function getRequiredClerkPublishableKey(env) {
  const value = (env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY || env.CLERK_PUBLISHABLE_KEY || '').trim();
  if (!value) {
    throw new Error('Missing Clerk publishable key. Configure EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY or CLERK_PUBLISHABLE_KEY before building.');
  }
  if (!/^pk_(?:live|test)_/.test(value)) {
    throw new Error('Invalid Clerk publishable key format; expected a pk_live_ or pk_test_ key.');
  }
  return value;
}

module.exports = { getRequiredClerkPublishableKey };
