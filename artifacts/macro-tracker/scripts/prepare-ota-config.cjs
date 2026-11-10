const fs = require('node:fs');
const path = require('node:path');

function prepareOtaConfig(config, env) {
  const domain = env.EXPO_PUBLIC_DOMAIN;
  const runtimeVersion = env.EXPO_PUBLIC_ANDROID_RUNTIME_VERSION;

  if (
    !domain ||
    !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(domain) ||
    domain.includes('..') ||
    !domain.includes('.') ||
    domain.endsWith('.replit.dev')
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
