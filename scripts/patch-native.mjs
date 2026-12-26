// Android ve iOS projelerine AdMob, dikey ekran ve mağaza ayarlarını ekler.
// Tekrar tekrar çalıştırılabilir (idempotent). Kullanım: node scripts/patch-native.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'native.config.json'), 'utf8'));

function patchAndroid() {
  const mf = path.join(root, 'android/app/src/main/AndroidManifest.xml');
  if (!fs.existsSync(mf)) return console.log('android yok, atlandı');
  let s = fs.readFileSync(mf, 'utf8');
  s = s.replace(/\s*<meta-data\s+android:name="com\.google\.android\.gms\.ads\.APPLICATION_ID"[^>]*\/>/g, '');
  if (cfg.admobAppIdAndroid) s = s.replace(/(<application[^>]*>)/, `$1\n        <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="${cfg.admobAppIdAndroid}"/>`);
  if (!s.includes('android:screenOrientation')) s = s.replace('android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:screenOrientation="sensorLandscape"');
  if (!s.includes('android:appCategory')) s = s.replace('android:allowBackup="true"', 'android:allowBackup="true"\n        android:appCategory="game"');
  if (cfg.admobAppIdAndroid && !s.includes('com.google.android.gms.permission.AD_ID')) s = s.replace('<uses-permission android:name="android.permission.INTERNET" />', '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="com.google.android.gms.permission.AD_ID" />');
  const perms = ['android.permission.VIBRATE'];
  for (const p of perms) if (!s.includes(`"${p}"`)) s = s.replace('<uses-permission android:name="android.permission.INTERNET" />', `<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="${p}" />`);
  fs.writeFileSync(mf, s);

  const bg = path.join(root, 'android/app/build.gradle');
  let b = fs.readFileSync(bg, 'utf8');
  // Yayın imzası: ANDROID_KEYSTORE_PATH ortam değişkeni varsa (CI) kullanılır
  if (!b.includes('ANDROID_KEYSTORE_PATH')) {
    b = b.replace(/android\s*\{/, `android {
    signingConfigs {
        release {
            def ks = System.getenv("ANDROID_KEYSTORE_PATH")
            if (ks) {
                storeFile file(ks)
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS") ?: "upload"
                keyPassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            }
        }
    }`);
    b = b.replace(/release\s*\{\s*minifyEnabled false/, `release {
            if (System.getenv("ANDROID_KEYSTORE_PATH")) signingConfig signingConfigs.release
            minifyEnabled false`);
  }
  // Sürüm numarası CI'dan gelir
  b = b.replace(/versionCode [^\n]+/, 'versionCode ((System.getenv("VERSION_CODE") ?: "' + cfg.versionCode + '") as int)')
       .replace(/versionName "[^"]*"/, 'versionName (System.getenv("VERSION_NAME") ?: "' + cfg.versionName + '")');
  fs.writeFileSync(bg, b);

  const strings = path.join(root, 'android/app/src/main/res/values/strings.xml');
  let st = fs.readFileSync(strings, 'utf8');
  st = st.replace(/<string name="app_name">[^<]*<\/string>/, `<string name="app_name">${cfg.appName}</string>`)
    .replace(/<string name="title_activity_main">[^<]*<\/string>/, `<string name="title_activity_main">${cfg.appName}</string>`);
  fs.writeFileSync(strings, st);
  console.log('android tamam');
}

function plistSet(s, key, valueXml) {
  const re = new RegExp(`\\s*<key>${key}</key>\\s*(<string>[^<]*</string>|<true/>|<false/>|<array>[\\s\\S]*?</array>)`, 'g');
  s = s.replace(re, '');
  const idx = s.lastIndexOf('</dict>');
  return s.slice(0, idx) + `\t<key>${key}</key>\n\t${valueXml}\n` + s.slice(idx);
}

function patchIos() {
  const pl = path.join(root, 'ios/App/App/Info.plist');
  if (!fs.existsSync(pl)) return console.log('ios yok, atlandı');
  let s = fs.readFileSync(pl, 'utf8');
  if (cfg.admobAppIdIos) s = plistSet(s, 'GADApplicationIdentifier', `<string>${cfg.admobAppIdIos}</string>`);
  if (cfg.admobAppIdIos) s = plistSet(s, 'NSUserTrackingUsageDescription', `<string>${cfg.trackingText}</string>`);
  s = plistSet(s, 'UISupportedInterfaceOrientations', '<array>\n\t\t<string>UIInterfaceOrientationLandscapeLeft</string>\n\t\t<string>UIInterfaceOrientationLandscapeRight</string>\n\t</array>');
  s = plistSet(s, 'UISupportedInterfaceOrientations~ipad', '<array>\n\t\t<string>UIInterfaceOrientationLandscapeLeft</string>\n\t\t<string>UIInterfaceOrientationLandscapeRight</string>\n\t</array>');
  s = plistSet(s, 'UIRequiresFullScreen', '<true/>');
  s = plistSet(s, 'ITSAppUsesNonExemptEncryption', '<false/>');
  s = plistSet(s, 'UIRequiredDeviceCapabilities', '<array>\n\t\t<string>arm64</string>\n\t</array>');
  const items = (cfg.skAdNetworks||[]).map(id => `\t\t<dict>\n\t\t\t<key>SKAdNetworkIdentifier</key>\n\t\t\t<string>${id}</string>\n\t\t</dict>`).join('\n');
  if (cfg.admobAppIdIos) s = plistSet(s, 'SKAdNetworkItems', `<array>\n${items}\n\t</array>`);
  fs.writeFileSync(pl, s);

  const pbx = path.join(root, 'ios/App/App.xcodeproj/project.pbxproj');
  let p = fs.readFileSync(pbx, 'utf8');
  p = p.replace(/TARGETED_DEVICE_FAMILY = "[^"]*";/g, 'TARGETED_DEVICE_FAMILY = 1;')
    .replace(/TARGETED_DEVICE_FAMILY = \d+;/g, 'TARGETED_DEVICE_FAMILY = 1;')
    .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${cfg.versionName};`)
    .replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${cfg.versionCode};`);
  fs.writeFileSync(pbx, p);
  console.log('ios tamam');
}

patchAndroid();
patchIos();
