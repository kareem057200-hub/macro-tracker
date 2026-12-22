// Validate release inputs without printing credential values.
function validateRelease(env) {
  if (!['play-production', 'ios-production', 'play-internal', 'device-test'].includes(env.EAS_BUILD_PROFILE)) return;
  const errors = [];
  if (['play-production', 'ios-production'].includes(env.EAS_BUILD_PROFILE)) {
    for (const flag of ['EXPO_PUBLIC_REVENUECAT_PLAY_SANDBOX_TESTING', 'EXPO_PUBLIC_STARTUP_DIAGNOSTICS']) {
      if (env[flag] !== 'false') errors.push(`${flag} must explicitly be false for public releases.`);
    }
  }
  const domain = env.EXPO_PUBLIC_DOMAIN || '';
  if (!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(domain) ||
      !domain.includes('.') || domain.endsWith('.replit.dev') ||
      domain === 'localhost') {
    errors.push('EXPO_PUBLIC_DOMAIN must be a production hostname without protocol or path.');
  }
  if (!env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith('pk_live_')) {
    errors.push('EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY must be the production public Clerk key.');
  }
  if (env.EXPO_PUBLIC_REVENUECAT_MODE !== 'live') {
    errors.push('EXPO_PUBLIC_REVENUECAT_MODE must be live for release testing.');
  }
  if (env.EAS_BUILD_PROFILE === 'ios-production') {
    if (!env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY?.startsWith('appl_')) {
      errors.push('EXPO_PUBLIC_REVENUECAT_IOS_API_KEY must be an Apple public SDK key.');
    }
  } else if (!env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY?.startsWith('goog_')) {
    errors.push('EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY must be a Google Play public SDK key.');
  }
  if (errors.length) throw new Error(`Release configuration incomplete:\n${errors.join('\n')}`);
}

module.exports = { validateRelease };
