import { hostname } from "node:os";
import { drain, tick } from "../src/lib/jobs/scheduler";
import { prisma } from "../src/lib/prisma";

/** Long-running background worker: `npm run worker`. Run as many copies as you like. */
const id = `${hostname()}:${process.pid}`;
let running = true;
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => { running = false; });

async function main() {
  console.log(JSON.stringify({ level: "info", message: "worker started", id }));
  let lastTick = 0;
  while (running) {
    try {
      if (Date.now() - lastTick >= 30_000) { lastTick = Date.now(); await tick(); }
      // Bounded, so a long queue neither delays newly due posts nor outlasts a stop signal.
      if (!(await drain(id, 10, Date.now() + 15_000))) await new Promise((r) => setTimeout(r, 3000));
    } catch (error) {
      console.error(JSON.stringify({ level: "error", scope: "worker", message: (error as Error).message }));
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
  await prisma.$disconnect();
}
void main();
