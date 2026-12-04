import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve, sep, extname } from "node:path";
import { AppError, emptyState, keys, normalizeProfile } from "./domain.mjs";
import { WorkspaceStore } from "./store.mjs";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};
const MAX_BODY = 6 * 1024 * 1024;
export function createApp({
  dataDir = resolve("data"),
  distDir = resolve("dist"),
  sampleFactory,
  now = () => new Date(),
  sessionTtlMs = 12 * 60 * 60 * 1000,
} = {}) {
  const databasePath = resolve(dataDir, "crm.sqlite");
  let workspace = null;
  const sessions = new Map();
  const clock = () => {
    const value = now();
    return value instanceof Date ? value : new Date(value);
  };
  const persistent = () => (workspace ||= new WorkspaceStore(databasePath));
  const workspaceExists = () =>
    workspace ? workspace.exists() : existsSync(databasePath);
  function prune() {
    const threshold = clock().getTime() - sessionTtlMs;
    for (const [token, session] of sessions)
      if (session.touched < threshold) {
        if (session.mode === "guest") session.store.close();
        sessions.delete(token);
      }
  }
  function sessionFor(req) {
    prune();
    const token = req.headers.cookie
      ?.split(";")
      .map((item) => item.trim())
      .find((item) => item.startsWith("crm_session="))
      ?.slice(12);
    const session = token && sessions.get(token);
    if (session) session.touched = clock().getTime();
    return { token, session };
  }
  function json(res, status, body) {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(body));
  }
  async function body(req) {
    if (
      !/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] || "")
    )
      throw new AppError(415, "Use application/json.");
    if (Number(req.headers["content-length"]) > MAX_BODY)
      throw new AppError(413, "Request is too large. Maximum size is 6 MB.");
    let bytes = 0;
    const chunks = [];
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > MAX_BODY)
        throw new AppError(413, "Request is too large. Maximum size is 6 MB.");
      chunks.push(chunk);
    }
    try {
      return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      throw new AppError(400, "Request body is not valid JSON.");
    }
  }
  const server = createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    try {
      const port = server.address()?.port;
      const hosts = new Set([
        `127.0.0.1:${port}`,
        `localhost:${port}`,
        "127.0.0.1:4718",
        "localhost:4718",
      ]);
      if (!hosts.has(req.headers.host))
        throw new AppError(
          403,
          "This app only accepts local requests.",
          "FORBIDDEN",
        );
      if (
        req.headers.origin &&
        ![...hosts].map((host) => `http://${host}`).includes(req.headers.origin)
      )
        throw new AppError(
          403,
          "Cross-origin requests are not permitted.",
          "FORBIDDEN",
        );
      const documentNavigation =
        req.method === "GET" &&
        req.headers["sec-fetch-mode"] === "navigate" &&
        req.headers["sec-fetch-dest"] === "document" &&
        !req.url.startsWith("/api/");
      if (req.headers["sec-fetch-site"] === "cross-site" && !documentNavigation)
        throw new AppError(
          403,
          "Cross-site requests are not permitted.",
          "FORBIDDEN",
        );
      const url = new URL(req.url, "http://127.0.0.1");
      const { token, session } = sessionFor(req);
      if (url.pathname === "/api/session") {
        if (req.method === "GET")
          return json(res, 200, {
            mode: session?.mode || "none",
            ...(session ? { state: session.store.read() } : {}),
            workspaceExists: workspaceExists(),
          });
        if (req.method === "DELETE") {
          if (session?.mode === "guest") session.store.close();
          if (token) sessions.delete(token);
          res.setHeader(
            "Set-Cookie",
            "crm_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0",
          );
          return json(res, 200, {
            mode: "none",
            workspaceExists: workspaceExists(),
          });
        }
        if (req.method === "POST") {
          const input = await body(req);
          keys(input, ["mode", "profile"], "Session request");
          if (!["guest", "workspace"].includes(input.mode))
            throw new AppError(400, "Choose guest or workspace mode.");
          if (sessions.size >= 256)
            throw new AppError(
              429,
              "Too many local sessions. Close unused sessions or restart the app.",
            );
          let store;
          if (input.mode === "guest") {
            if (!sampleFactory)
              throw new AppError(503, "The sample business is unavailable.");
            store = new WorkspaceStore();
            try {
              store.initialize(sampleFactory(clock()));
            } catch (error) {
              store.close();
              throw error;
            }
          } else {
            if (input.profile) normalizeProfile(input.profile);
            store = persistent();
            if (!store.exists()) {
              if (!input.profile)
                throw new AppError(
                  400,
                  "Add a business profile to create your workspace.",
                );
              store.initialize(emptyState(input.profile));
            } else if (input.profile)
              throw new AppError(
                409,
                "A workspace already exists. Open it and edit Settings instead.",
                "CONFLICT",
              );
          }
          if (session?.mode === "guest") session.store.close();
          if (token) sessions.delete(token);
          const newToken = randomBytes(32).toString("hex");
          sessions.set(newToken, {
            mode: input.mode,
            store,
            touched: clock().getTime(),
          });
          res.setHeader(
            "Set-Cookie",
            `crm_session=${newToken}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(sessionTtlMs / 1000)}`,
          );
          return json(res, 200, {
            mode: input.mode,
            state: store.read(),
            workspaceExists: workspaceExists(),
          });
        }
      }
      if (url.pathname.startsWith("/api/")) {
        if (!session)
          throw new AppError(
            401,
            "Choose guest mode or open a workspace first.",
            "NO_SESSION",
          );
        if (req.method === "GET" && url.pathname === "/api/state")
          return json(res, 200, session.store.read());
        if (req.method === "POST" && url.pathname === "/api/action") {
          const input = await body(req);
          keys(input, ["type", "payload", "revision"], "Action");
          return json(
            res,
            200,
            session.store.act(
              input.type,
              input.payload,
              input.revision,
              clock().toISOString(),
            ),
          );
        }
        if (req.method === "GET" && url.pathname === "/api/export") {
          res.setHeader(
            "Content-Disposition",
            'attachment; filename="crm-starter-backup.json"',
          );
          return json(res, 200, {
            format: "crm-starter-backup",
            version: 1,
            exportedAt: clock().toISOString(),
            state: session.store.read(),
          });
        }
        throw new AppError(404, "API route was not found.", "NOT_FOUND");
      }
      if (!["GET", "HEAD"].includes(req.method))
        throw new AppError(405, "Method is not supported.", "METHOD");
      let pathname;
      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        throw new AppError(400, "Invalid URL.");
      }
      if (pathname.includes("\0") || pathname.includes("\\"))
        throw new AppError(400, "Invalid path.");
      const root = resolve(distDir);
      let filename = resolve(root, `.${pathname}`);
      if (filename !== root && !filename.startsWith(root + sep))
        throw new AppError(403, "Invalid path.");
      if (!existsSync(filename) || !statSync(filename).isFile()) {
        if (extname(pathname))
          throw new AppError(404, "File was not found.", "NOT_FOUND");
        filename = resolve(root, "index.html");
      }
      if (!existsSync(filename))
        return json(res, 503, {
          error: "BUILD_REQUIRED",
          message: "Run npm run build, then refresh this page.",
        });
      res.writeHead(200, {
        "Content-Type": MIME[extname(filename)] || "application/octet-stream",
        "Cache-Control":
          extname(filename) === ".html" ? "no-cache" : "public, max-age=3600",
      });
      res.end(req.method === "HEAD" ? undefined : readFileSync(filename));
    } catch (error) {
      const status = error.status || 500;
      if (!res.headersSent)
        json(res, status, {
          error: error.code || (status === 500 ? "INTERNAL" : "REQUEST"),
          message:
            status === 500
              ? "The operation failed. No changes were saved. Check the local server console."
              : error.message,
        });
      else res.end();
      if (status === 500) console.error("CRM request failed:", error.message);
    }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  return {
    server,
    get store() {
      return workspace;
    },
    close() {
      for (const session of sessions.values())
        if (session.mode === "guest") session.store.close();
      sessions.clear();
      workspace?.close();
      workspace = null;
      if (server.listening)
        return new Promise((resolveClose, reject) => {
          server.close((error) => (error ? reject(error) : resolveClose()));
          server.closeAllConnections();
        });
      return Promise.resolve();
    },
  };
}
