import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

// The real S3 client against a small bucket on this machine: checks our requests, not a provider's behaviour.
const objects = new Map<string, Buffer>(), seen: { method: string; url: string; headers: NodeJS.Dict<string | string[]> }[] = [];
let server: Server;
beforeAll(async () => {
  server = createServer((req, res) => {
    const chunks: Buffer[] = [], key = req.url!.split("?")[0];
    seen.push({ method: req.method!, url: req.url!, headers: req.headers });
    req.on("data", (c) => chunks.push(c)).on("end", () => {
      if (req.method === "PUT") { objects.set(key, Buffer.concat(chunks)); return res.writeHead(200).end(); }
      if (req.method === "DELETE") { objects.delete(key); return res.writeHead(204).end(); }
      const body = objects.get(key);
      if (body) return res.writeHead(200, { "Content-Length": body.length }).end(body);
      res.writeHead(404, { "Content-Type": "application/xml" }).end("<Error><Code>NoSuchKey</Code><Message>No such key</Message></Error>");
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  Object.assign(process.env, { S3_BUCKET: "media", S3_REGION: "auto", S3_ENDPOINT: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, S3_ACCESS_KEY_ID: "test", S3_SECRET_ACCESS_KEY: "test" });
  vi.resetModules();
});
afterAll(() => { for (const k of ["S3_BUCKET", "S3_REGION", "S3_ENDPOINT", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"]) delete process.env[k]; server.close(); });

it("writes, reads, streams and deletes in a bucket", async () => {
  const { deleteFile, getFile, openFile, putFile } = await import("@/lib/storage");
  const body = Buffer.alloc(6 * 1024 * 1024, 5);
  await putFile("ws/a.png", body, "image/png");
  // Plain bytes and no newer checksum headers, which not every S3-compatible service accepts.
  expect(objects.get("/media/ws/a.png")!.equals(body)).toBe(true);
  expect(seen[0].headers["content-type"]).toBe("image/png");
  expect(Object.keys(seen[0].headers).filter((h) => /checksum|trailer/.test(h))).toEqual([]);
  expect(Buffer.from(await getFile("ws/a.png")).equals(body)).toBe(true);
  expect(Buffer.from(await new Response(await openFile("ws/a.png")).arrayBuffer()).equals(body)).toBe(true);
  await deleteFile("ws/a.png");
  await expect(getFile("ws/a.png")).rejects.toMatchObject({ name: "NoSuchKey" });
});
