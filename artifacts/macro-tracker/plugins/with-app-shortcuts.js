const fs = require('node:fs');
const path = require('node:path');
const {
  withAndroidManifest,
  withAppDelegate,
  withDangerousMod,
  withInfoPlist,
} = require('@expo/config-plugins');

const SHORTCUTS = [
  {
    id: 'meal-photo',
    titleKey: 'macro_shortcut_photo_title',
    longTitleKey: 'macro_shortcut_photo_long',
    titleAr: 'تصوير وجبة',
    longAr: 'التقط صورة وسجّل وجبتك',
    titleEn: 'Photo meal',
    longEn: 'Take a meal photo',
    icon: 'camera',
    url: 'macro-tracker://quick-food?mode=photo',
  },
  {
    id: 'barcode-scan',
    titleKey: 'macro_shortcut_barcode_title',
    longTitleKey: 'macro_shortcut_barcode_long',
    titleAr: 'مسح باركود',
    longAr: 'ابحث عن منتج بباركوده',
    titleEn: 'Scan barcode',
    longEn: 'Find a product by barcode',
    icon: 'barcode.viewfinder',
    url: 'macro-tracker://scan',
  },
  {
    id: 'workout',
    titleKey: 'macro_shortcut_workout_title',
    longTitleKey: 'macro_shortcut_workout_long',
    titleAr: 'التمارين',
    longAr: 'افتح سجل التمارين',
    titleEn: 'Workouts',
    longEn: 'Open your workout log',
    icon: 'dumbbell',
    url: 'macro-tracker://workouts',
  },
];

function escapeXml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function withShortcutInfoPlist(config) {
  return withInfoPlist(config, (mod) => {
    mod.modResults.UIApplicationShortcutItems = SHORTCUTS.map((shortcut) => ({
      UIApplicationShortcutItemType: `com.macros.nutritiontracker.${shortcut.id}`,
      UIApplicationShortcutItemTitle: shortcut.titleAr,
      UIApplicationShortcutItemSubtitle: shortcut.longAr,
      UIApplicationShortcutItemIconSymbolName: shortcut.icon,
      UIApplicationShortcutItemUserInfo: { url: shortcut.url },
    }));
    mod.modResults.NSSupportsLiveActivities = true;
    return mod;
  });
}

function withShortcutAppDelegate(config) {
  return withAppDelegate(config, (mod) => {
    let contents = mod.modResults.contents;
    if (!contents.includes('import UIKit')) {
      const firstImport = contents.match(/^import [^\n]+$/m);
      if (!firstImport || firstImport.index === undefined) {
        throw new Error('AppDelegate.swift has no import line for UIKit shortcut types.');
      }
      const insertAt = firstImport.index + firstImport[0].length;
      contents = `${contents.slice(0, insertAt)}\nimport UIKit${contents.slice(insertAt)}`;
    }
    if (!contents.includes('import React_RCTLinking')) {
      const firstImport = contents.match(/^import [^\n]+$/m);
      if (!firstImport || firstImport.index === undefined) {
        throw new Error('AppDelegate.swift has no import line for shortcut URL forwarding.');
      }
      const insertAt = firstImport.index + firstImport[0].length;
      contents = `${contents.slice(0, insertAt)}\nimport React_RCTLinking${contents.slice(insertAt)}`;
    }
    if (!contents.includes('performActionFor shortcutItem: UIApplicationShortcutItem')) {
      const closingBrace = contents.lastIndexOf('}');
      if (closingBrace < 0) throw new Error('AppDelegate.swift has no class closing brace for shortcut handling.');
      const handler = `
  func application(
    _ application: UIApplication,
    performActionFor shortcutItem: UIApplicationShortcutItem,
    completionHandler: @escaping (Bool) -> Void
  ) {
    guard
      let userInfo = shortcutItem.userInfo,
      let urlString = userInfo["url"] as? String,
      let url = URL(string: urlString)
    else {
      completionHandler(false)
      return
    }
    completionHandler(RCTLinkingManager.application(application, open: url, options: [:]))
  }
`;
      contents = `${contents.slice(0, closingBrace)}${handler}${contents.slice(closingBrace)}`;
    }
    mod.modResults.contents = contents;
    return mod;
  });
}

function withAndroidShortcutManifest(config) {
  return withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application?.[0];
    if (!application) throw new Error('Android manifest has no application element for app shortcuts.');
    const metadata = (application['meta-data'] ??= []);
    const existing = metadata.find((item) => item.$?.['android:name'] === 'android.app.shortcuts');
    if (existing) {
      existing.$['android:resource'] = '@xml/macro_app_shortcuts';
    } else {
      metadata.push({
        $: {
          'android:name': 'android.app.shortcuts',
          'android:resource': '@xml/macro_app_shortcuts',
        },
      });
    }
    return mod;
  });
}

function withAndroidShortcutResources(config) {
  return withDangerousMod(config, ['android', async (mod) => {
    const packageName = mod.android.package ?? config.android?.package;
    if (!packageName) throw new Error('Android package name is required for app shortcuts.');
    const resourceRoot = path.join(mod.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res');
    fs.mkdirSync(path.join(resourceRoot, 'xml'), { recursive: true });
    fs.mkdirSync(path.join(resourceRoot, 'values'), { recursive: true });
    fs.mkdirSync(path.join(resourceRoot, 'values-en'), { recursive: true });

    const shortcutXml = `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
${SHORTCUTS.map((shortcut) => `  <shortcut
    android:shortcutId="${shortcut.id}"
    android:enabled="true"
    android:icon="@mipmap/ic_launcher"
    android:shortcutShortLabel="@string/${shortcut.titleKey}"
    android:shortcutLongLabel="@string/${shortcut.longTitleKey}">
    <intent
      android:action="android.intent.action.VIEW"
      android:targetPackage="${escapeXml(packageName)}"
      android:targetClass="${escapeXml(packageName)}.MainActivity"
      android:data="${escapeXml(shortcut.url)}" />
    <categories android:name="android.shortcut.conversation" />
  </shortcut>`).join('\n')}
</shortcuts>
`;
    fs.writeFileSync(path.join(resourceRoot, 'xml', 'macro_app_shortcuts.xml'), shortcutXml);

    const stringsXml = (locale) => `<?xml version="1.0" encoding="utf-8"?>
<resources>
${SHORTCUTS.map((shortcut) => `  <string name="${shortcut.titleKey}">${escapeXml(locale === 'ar' ? shortcut.titleAr : shortcut.titleEn)}</string>
  <string name="${shortcut.longTitleKey}">${escapeXml(locale === 'ar' ? shortcut.longAr : shortcut.longEn)}</string>`).join('\n')}
</resources>
`;
    fs.writeFileSync(path.join(resourceRoot, 'values', 'macro_shortcut_strings.xml'), stringsXml('ar'));
    fs.writeFileSync(path.join(resourceRoot, 'values-en', 'macro_shortcut_strings.xml'), stringsXml('en'));
    return mod;
  }]);
}

module.exports = function withAppShortcuts(config) {
  config = withShortcutInfoPlist(config);
  config = withShortcutAppDelegate(config);
  config = withAndroidShortcutManifest(config);
  config = withAndroidShortcutResources(config);
  return config;
};
