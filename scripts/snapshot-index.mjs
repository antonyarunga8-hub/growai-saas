// phone <android|ios> <device name>: converts the pictures the app test took and lists them.
// readme: writes docs/system-snapshots/README.md from the lists of every run.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
const OUT = "docs/system-snapshots", [mode, platform, device] = process.argv.slice(2);
/** Where a picture comes from. No picture so far is from a physical device. */
const origin = (x) => (x.file.startsWith("10-") ? `${x.device}, debug build` : `Running web app, ${x.device}`);
const records = (x) => (/(landing|pricing|sign-in|register|recovery|onboarding)|\/empty-|-empty-state/.test(x.file) ? "None" : /approval|ai-team/.test(x.file) ? "Example, AI text from a stand-in" : "Example");
const platform_ = (x) => (x.file.includes("/android-") ? "Android" : x.file.includes("/ios-") ? "iOS" : "Web");
/** What the picture does not prove. Statuses follow docs/COMPLETION_MATRIX.md. */
const limits = (x) => {
  const f = x.file;
  if (/approval|ai-team|director|caption-tool|studio/.test(f)) return ["Partly", "No real AI provider has answered yet"];
  if (/accounts-/.test(f)) return ["Partly", "No network is connected; publishing was tested against simulated answers"];
  if (/media/.test(f)) return ["Partly", "Cloud storage untested with a real provider"];
  if (/08-automation|-automations/.test(f)) return ["Partly", "The email step is untested with a real service"];
  if (/notifications-|recovery/.test(f)) return ["Partly", "Email is untested with a real service"];
  if (/pricing/.test(f)) return ["Partly", "Payments are not set up, so paid plans cannot be bought"];
  if (/10-mobile/.test(f)) return ["Partly", "Never run on a physical phone"];
  return ["Yes", ""];
};
const PHONE = { "sign-in": "Sign-in", dashboard: "Home", navigation: "Navigation", plan: "90-day plan", "plan-reviews": "Weekly review", "ai-team": "AI marketing team", "crm-overview": "CRM overview", "crm-contacts": "Contacts", campaigns: "Campaigns", "cms-content": "Content library", calendar: "Calendar", analytics: "Analytics", automations: "Automations", media: "Media library", "empty-state": "An empty list says so", tutorials: "Guided tours", security: "Two-step sign-in", settings: "Settings", "contact-form": "Adding a contact", "tutorial-step": "A step of a tour", "dashboard-dark": "Home, dark appearance" };
if (mode === "phone") {
  mkdirSync(`${OUT}/10-mobile`, { recursive: true });
  const list = [];
  for (const f of readdirSync("growai_app/build/shots").filter((x) => x.endsWith(".png"))) {
    const name = f.slice(0, -4), file = `10-mobile/${platform}-${name}.jpg`;
    const { width, height } = await sharp(`growai_app/build/shots/${f}`).metadata();
    await sharp(`growai_app/build/shots/${f}`).resize({ width: Math.min(width, 720) }).jpeg({ quality: 82 }).toFile(`${OUT}/${file}`);
    list.push({ file, about: PHONE[name] ?? name, screen: "Flutter app", size: `${width} × ${height} px`, device, date: new Date().toISOString().slice(0, 10) });
  }
  writeFileSync(`snapshot-${platform}.json`, JSON.stringify(list));
} else {
  const lists = ["web", "android", "ios"].flatMap((p) => (existsSync(`snapshot-${p}.json`) ? JSON.parse(readFileSync(`snapshot-${p}.json`, "utf8")) : []));
  const old = existsSync(`${OUT}/index.json`) ? JSON.parse(readFileSync(`${OUT}/index.json`, "utf8")) : [];
  // A platform that did not run this time keeps its earlier pictures and dates.
  const all = [...old.filter((o) => !lists.some((n) => n.file === o.file) && existsSync(`${OUT}/${o.file}`)), ...lists].sort((a, b) => a.file.localeCompare(b.file, "en", { numeric: true }));
  writeFileSync(`${OUT}/index.json`, JSON.stringify(all, null, 1) + "\n");
  const TITLES = { "01": "Platform overview", "02": "Dashboard and guided tours", "03": "AI marketing team", "04": "90-day plan and calendar", "05": "Campaigns", "06": "CRM", "07": "Content and media", "08": "Automation", "09": "Analytics", 10: "Android and iOS apps", 11: "Security and administration" };
  const folders = [...new Set(all.map((x) => x.file.split("/")[0]))];
  const md = [`# System pictures`, ``, `Every picture is a photograph of the running software, taken by [the Evidence workflow](../../.github/workflows/evidence.yml). None is a design or an edited image.`, ``,
    `- The records are test entries, named "Example". They are not customers, followers or results.`, `- Text written by "the AI" comes from a stand-in used in tests, which answers with words such as "Test title". No AI provider was called.`, `- No social network, payment or email service was connected. Screens for them show that.`, `- The web pictures show the production build. The phone pictures show a debug build on an emulator or simulator, not a store release and not a physical phone.`, ``,
    `**No picture was taken on a physical phone or tablet.** "Origin" says what each one was taken on: "mobile" and "tablet" in a web picture mean a browser window of that size. "Records" says what is on the screen: "Example" is a labelled test entry, "None" a public, sign-in or empty screen.`, ``,
    `Example posts marked "Published", follower figures and revenue are test entries typed in by the test. Nothing was sent to a network, and no money was paid.`, ``,
    `Each table is one module. "Feature verified" says whether the feature behind the screen was run end to end: "Partly" means that something outside is still missing, which the last column names. For what is and is not finished, see the [completion matrix](../COMPLETION_MATRIX.md).`,
    ...folders.flatMap((f) => ["", `## ${TITLES[f.slice(0, 2)] ?? f}`, "", "| Picture | Platform | Shows | Screen | Size | Origin | Records | Date | Feature verified | Limitation |", "|---|---|---|---|---|---|---|---|---|---|", ...all.filter((x) => x.file.startsWith(`${f}/`)).map((x) => `| [${x.file.split("/")[1]}](${x.file}) | ${platform_(x)} | ${x.about} | \`${x.screen}\` | ${x.size} | ${origin(x)} | ${records(x)} | ${x.date} | ${limits(x).join(" | ")} |`)]), ""];
  writeFileSync(`${OUT}/README.md`, md.join("\n"));
  console.log(`${all.length} pictures listed`);
}
