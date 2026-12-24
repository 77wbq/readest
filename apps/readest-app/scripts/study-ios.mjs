// Run only in a fresh disposable iOS build checkout. Does not sign or submit.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, cpSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';

function studyProject(spec, id, team) {
  const main = spec.split('\n  # Share-sheet extension')[0];
  const project = main
    .replaceAll('com.bilingify.readest', id)
    .replace(/      DEVELOPMENT_TEAM: .+/, team ? '      DEVELOPMENT_TEAM: ' + team : '')
    .replace(/    # NOTE on In-App Purchase[^]*?    sources:/, '    sources:')
    .replace(/      - target: ShareExtension[^]*?      - sdk: CoreGraphics/, '      - sdk: CoreGraphics')
    .replace(/    # Info.plist and entitlements[^]*?    scheme:/, '    scheme:')
    .replace(/        CODE_SIGN_ENTITLEMENTS: .+/, '        TARGETED_DEVICE_FAMILY: "1,2"')
    .replace(/        # Tell Xcode[^]*?        EMBEDDED_CONTENT/, '        EMBEDDED_CONTENT');
  if (/J5W48D69VR|ShareExtension|ReadestWidget|CODE_SIGN_ENTITLEMENTS|bilingify/.test(project) ||
      !project.includes('TARGETED_DEVICE_FAMILY: "1,2"') ||
      !project.includes('ios xcode-script')) throw Error('Unexpected upstream Xcode project');
  return project;
}

function studyConfig(config, id, team) {
  config.identifier = id;
  config.version = '1.1.0';
  delete config.bundle.iOS.developmentTeam;
  if (team) config.bundle.iOS.developmentTeam = team;
  config.build.beforeBuildCommand = 'pnpm build';
  config.plugins['deep-link'].mobile = [{ scheme: ['study77wbq'] }];
  return config;
}

const id = process.env.STUDY_BUNDLE_ID || 'io.github.77wbq.studyreader';
const team = process.env.STUDY_TEAM_ID || '';
if (!/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+){2,}$/.test(id) || id.startsWith('com.bilingify.') ||
    (team && !/^[A-Z0-9]{10}$/.test(team)) || team === 'J5W48D69VR') {
  throw Error('Use an independent Apple bundle ID and team.');
}
const apple = resolve('src-tauri/gen/apple');
const original = apple + '-study-template';
const configPath = 'src-tauri/tauri.conf.json';
const run = (cmd, args, cwd = process.cwd()) =>
  execFileSync(cmd, args, { cwd, stdio: 'inherit' });
if (process.platform !== 'darwin' || process.env.STUDY_DISPOSABLE_BUILD !== '1' ||
    existsSync(original) || existsSync(apple + '/Sources')) {
  throw Error('Start in a fresh, disposable macOS checkout.');
}
const project = studyProject(readFileSync(apple + '/project.yml', 'utf8'), id, team);
const config = studyConfig(JSON.parse(readFileSync(configPath, 'utf8')), id, team);
writeFileSync(configPath, JSON.stringify(config, null, 2));
run('python3', ['-c', `
import plistlib, pathlib
for name in ['Info-ios.plist', 'Info.plist']:
    p = pathlib.Path('src-tauri') / name
    info = plistlib.loads(p.read_bytes())
    info.pop('NSUbiquitousContainers', None)
    info.pop('CFBundleURLTypes', None)
    info.get('UIApplicationSceneManifest', {}).get('UISceneConfigurations', {}).pop(
        'CPTemplateApplicationSceneSessionRoleApplication', None)
    info['CFBundleDisplayName'] = 'Study Reader'
    if name == 'Info-ios.plist':
        info['CFBundleURLTypes'] = [{'CFBundleURLName': '${id}', 'CFBundleURLSchemes': ['study77wbq']}]
    p.write_bytes(plistlib.dumps(info))
`]);
renameSync(apple, original);
run('pnpm', ['tauri', 'ios', 'init', '--ci']);
run('pnpm', ['tauri', 'icon', '../../data/icons/readest-book.png']);
for (const folder of ['Readest_iOS', 'SentrySupport']) {
  cpSync(original + '/' + folder, apple + '/' + folder, {
    recursive: true, filter: (file) => !file.endsWith('.entitlements'),
  });
}
writeFileSync(apple + '/project.yml', project);
delete process.env.FORCE_COLOR;
run('xcodegen', ['generate'], apple);
const pbx = readFileSync(apple + '/Readest.xcodeproj/project.pbxproj', 'utf8');
if (!pbx.includes('PRODUCT_BUNDLE_IDENTIFIER = ' + id + ';') ||
    /J5W48D69VR|com\.bilingify\.readest|ShareExtension\.appex|ReadestWidget\.appex/.test(pbx)) {
  throw Error('Unexpected signing identity or extension in Xcode project');
}
console.log('Study Reader iOS project prepared:', id);
