import { checkEnv } from "../src/lib/env";

/** npm run check:env   Checks this environment's settings. Prints names, never values. */
const { errors, warnings } = checkEnv(process.env, { complete: true });
for (const w of warnings) console.log(`note   ${w}`);
for (const e of errors) console.error(`error  ${e}`);
if (!errors.length) console.log("Required settings look right. This does not prove that the keys work.");
process.exitCode = errors.length ? 1 : 0;
