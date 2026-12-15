// Loads the browser scripts in app/ into Node, in the order the docs page
// (src/pages/configuration-wizard.js) loads them. ui.js, which needs a page, is left out.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..', 'app');
export const SCRIPTS = ['templates.js', 'yaml.js', 'zip.js', 'catalog.js', 'models.js', 'services.js', 'generator.js'];

// The system Node runs on, in the wizard's terms: 'mac', 'windows' or 'linux'.
export const HOST_SYSTEM = { darwin: 'mac', win32: 'windows' }[process.platform] || 'linux';

export function loadWizard() {
  const context = vm.createContext({ TextEncoder, console });
  for (const name of SCRIPTS) vm.runInContext(readFileSync(join(APP, name), 'utf8'), context, { filename: name });
  return context.DialWizard;
}
