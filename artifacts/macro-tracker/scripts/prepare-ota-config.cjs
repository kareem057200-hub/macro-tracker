const fs = require('node:fs');
const path = require('node:path');

function prepareOtaConfig(config, env) {
  const configuredProxy = config?.expo?.extra?.replitClerkProxyUrl;
  let configuredDomain;
  if (typeof configuredProxy === 'string') {
    try {
      const parsedProxy = new URL(configuredProxy);
      if (
        parsedProxy.protocol === 'https:' &&
        parsedProxy.pathname === '/api/__clerk' &&
        !parsedProxy.search &&
        !parsedProxy.hash
      ) {
        configuredDomain = parsedProxy.hostname;
      }
    } catch {
      // Validate below and fail clearly if neither source is usable.
    }
  }
  const domain = env.EXPO_PUBLIC_DOMAIN || configuredDomain;
  const runtimeVersion = env.EXPO_PUBLIC_ANDROID_RUNTIME_VERSION;

  if (
    !domain ||
    !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(domain) ||
    domain.includes('..') ||
    !domain.includes('.') ||
    domain.toLowerCase().endsWith('.replit.dev')
  ) {
    throw new Error('Production OTA requires EXPO_PUBLIC_DOMAIN to be the published app hostname.');
  }
  if (!/^[a-f0-9]{40}$/i.test(runtimeVersion ?? '')) {
    throw new Error('Production OTA requires the 40-character runtime version of the installed Android build.');
  }
  if (!config?.expo || typeof config.expo !== 'object') {
    throw new Error('Expo app.json configuration is missing.');
  }

  config.expo.runtimeVersion = runtimeVersion;
  config.expo.extra = {
    ...config.expo.extra,
    replitClerkProxyUrl: `https://${domain}/api/__clerk`,
  };
  return config;
}

module.exports = { prepareOtaConfig };

if (require.main === module) {
  const appJsonPath = path.join(__dirname, '..', 'app.json');
  try {
    const config = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
    const prepared = prepareOtaConfig(config, process.env);
    fs.writeFileSync(appJsonPath, `${JSON.stringify(prepared, null, 2)}\n`);
    console.log('Prepared Android OTA runtime and Clerk proxy configuration.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
