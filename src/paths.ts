import {dirname,resolve} from "node:path";
import {fileURLToPath} from "node:url";

/** Repository root, resolved from this file (src/ in dev, dist/ when built) rather than the process cwd. */
export const projectRoot=resolve(dirname(fileURLToPath(import.meta.url)),"..");
export const migrationsDir=resolve(projectRoot,"migrations");
