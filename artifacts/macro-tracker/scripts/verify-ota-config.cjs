const fs = require('node:fs');
const path = require('node:path');

function verifyOtaConfig(config, env) {
  const expectedRuntime = env.EXPO_PUBLIC_ANDROID_RUNTIME_VERSION;
  if (!/^[a-f0-9]{40}$/i.test(expectedRuntime || '') || config?.expo?.runtimeVersion !== expectedRuntime) {
    throw new Error('The resolved OTA runtime does not match the installed Android runtime.');
  }

  const proxy = config?.expo?.extra?.replitClerkProxyUrl;
  let parsed;
  try {
    parsed = new URL(proxy);
  } catch {
    throw new Error('The resolved production Clerk proxy URL is invalid.');
  }
  if (parsed.protocol !== 'https:' || parsed.pathname !== '/api/__clerk' || parsed.search || parsed.hash ||
      parsed.hostname.toLowerCase().endsWith('.replit.dev')) {
    throw new Error('The resolved Clerk proxy must use the published HTTPS app hostname.');
  }
  const configuredDomain = env.EXPO_PUBLIC_DOMAIN;
  if (configuredDomain && parsed.hostname.toLowerCase() !== configuredDomain.toLowerCase()) {
    throw new Error('The resolved Clerk proxy does not match the configured production hostname.');
  }
  return true;
}

module.exports = { verifyOtaConfig };

if (require.main === module) {
  const appJsonPath = path.join(__dirname, '..', 'app.json');
  try {
    const config = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
    verifyOtaConfig(config, process.env);
    console.log('Verified Android OTA runtime and production Clerk proxy.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
