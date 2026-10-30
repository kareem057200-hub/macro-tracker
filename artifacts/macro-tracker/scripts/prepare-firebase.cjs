const fs = require('node:fs');
const path = require('node:path');
const { validateRelease } = require('./validate-release.cjs');

function prepareFirebase(root, env) {
  if (env.EAS_BUILD_PLATFORM !== 'android') return false;
  const source = env.GOOGLE_SERVICES_JSON;
  if (!source) {
    if (['play-production', 'play-internal', 'device-test'].includes(env.EAS_BUILD_PROFILE)) {
      throw new Error('Set GOOGLE_SERVICES_JSON as an EAS file variable before building a release test profile.');
    }
    return false;
  }
  let firebase;
  try {
    firebase = JSON.parse(fs.readFileSync(source, 'utf8'));
  } catch {
    throw new Error('GOOGLE_SERVICES_JSON must point to a readable Firebase Android configuration JSON file.');
  }
  const configPath = path.join(root, 'app.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const packageName = config.expo.android.package;
  if (!firebase || firebase.type === 'service_account' || firebase.private_key ||
      !firebase.project_info?.project_number ||
      !Array.isArray(firebase.client) ||
      !firebase.client.some(c =>
        c?.client_info?.android_client_info?.package_name === packageName &&
        c.client_info?.mobilesdk_app_id)) {
    throw new Error('Firebase file is not an Android client configuration matching this app. Do not use a service-account key.');
  }
  fs.copyFileSync(source, path.join(root, 'google-services.json'));
  config.expo.android.googleServicesFile = './google-services.json';
  // Native production builds do not run the Replit web bundler's build.js
  // env forwarding. Replit-managed Clerk production requires requests to go
  // through this app's /api/__clerk proxy rather than directly to Clerk FAPI.
  if (['play-production', 'play-internal', 'device-test'].includes(env.EAS_BUILD_PROFILE)) {
    const domain = env.EXPO_PUBLIC_DOMAIN;
    if (!domain || !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(domain) ||
        !domain.includes('.') || domain.endsWith('.replit.dev')) {
      throw new Error('Release builds require EXPO_PUBLIC_DOMAIN to be the production app hostname.');
    }
    config.expo.extra = {
      ...config.expo.extra,
      replitClerkProxyUrl: `https://${domain}/api/__clerk`,
    };
  }
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n');
  return true;
}

module.exports = { prepareFirebase };
if (require.main === module) {
  try {
    validateRelease(process.env);
    if (prepareFirebase(path.resolve(__dirname, '..'), process.env)) {
      console.log('Firebase Android configuration prepared and package validated.');
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
