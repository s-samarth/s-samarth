import type { IncomingMessage, ServerResponse } from "node:http";
import { loadEnv, type Plugin, type ViteDevServer } from "vite";

/**
 * Dev only: serves api/*.ts on the Vite dev server, so `npm run dev` can
 * run a real call with Gojo without the Vercel CLI. Each request loads the
 * function through Vite (so edits apply on the next request) and calls its
 * exported GET or POST with a standard Request, the way Vercel does.
 * Secrets come from .env.local, which git ignores. Never part of the build.
 */
async function toRequest(req: IncomingMessage): Promise<Request> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(key, value);
  }
  const body = chunks.length && req.method !== "GET" ? Buffer.concat(chunks) : undefined;
  return new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body });
}

async function handle(server: ViteDevServer, req: IncomingMessage, res: ServerResponse) {
  const name = new URL(req.url ?? "/", "http://dev").pathname.replace(/^\/api\//, "").replace(/[^a-z0-9/-]/gi, "");
  const mod = await server.ssrLoadModule(`/api/${name}.ts`);
  const fn = mod[req.method ?? "GET"] as ((r: Request) => Promise<Response>) | undefined;
  if (!fn) {
    res.statusCode = 405;
    return res.end();
  }
  const out = await fn(await toRequest(req));
  res.statusCode = out.status;
  out.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(Buffer.from(await out.arrayBuffer()));
}

export function devApi(mode: string): Plugin {
  return {
    name: "dev-api",
    apply: "serve",
    configureServer(server) {
      Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();
        handle(server, req, res).catch((err) => {
          server.config.logger.error(`dev-api: ${String(err)}`);
          res.statusCode = 500;
          res.end();
        });
      });
    },
  };
}
