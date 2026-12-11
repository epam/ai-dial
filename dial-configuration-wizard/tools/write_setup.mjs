// Writes the setup that the wizard generates for a state file, such as the JSON the page saves in
// the browser's storage under dial-configuration-wizard/state, into a folder.
//   node tools/write_setup.mjs <state.json> <output folder> [project name] [--os=mac|windows|linux]
// The setup is for the system it runs on, unless --os names another one. Handy for trying a
// configuration without the browser.
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadWizard, HOST_SYSTEM } from './load_wizard.mjs';

const args = process.argv.slice(2);
const osFlag = args.find((arg) => arg.startsWith('--os='));
const [source, output, project] = args.filter((arg) => !arg.startsWith('--'));
if (!source || !output) {
  console.error('Usage: node tools/write_setup.mjs <state.json> <output folder> [project name] [--os=mac|windows|linux]');
  process.exit(2);
}
const W = loadWizard();
const state = JSON.parse(readFileSync(source, 'utf8'));
if (osFlag) {
  state.os = osFlag.slice('--os='.length);
  if (!W.SYSTEMS.some((system) => system.id === state.os)) {
    console.error('Unknown system ' + state.os + '. Systems: ' + W.SYSTEMS.map((system) => system.id).join(', '));
    process.exit(2);
  }
}
else if (!state.os) state.os = HOST_SYSTEM;
if (project) state.project = project;
const result = W.generate(state);
for (const file of result.files) {
  const path = join(output, file.path);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, file.content);
}
for (const problem of result.problems) console.error(problem.level + ': ' + problem.text);
console.log('Wrote ' + result.files.length + ' files for ' + Object.keys(result.services).length + ' services to ' + output);
