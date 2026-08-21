import { createServer } from "node:http";
import { access, readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const DEFAULT_PORT = 4188;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const MIME_TYPES = new Map([
  [".css", "text/css; charset=utf-8"],
  [".gif", "image/gif"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".mp4", "video/mp4"],
  [".png", "image/png"],
  [".svg", "image/svg+xml; charset=utf-8"],
  [".webm", "video/webm"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"],
]);

function parseArgs(argv) {
  let port = DEFAULT_PORT;
  let strictPort = false;

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--strictPort") {
      strictPort = true;
    } else if (argument === "--port") {
      const value = Number(argv[index + 1]);
      if (!Number.isInteger(value) || value < 1 || value > 65535) {
        throw new Error("--port must be an integer between 1 and 65535");
      }
      port = value;
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }

  return { port, strictPort };
}

function send(response, status, body, headers = {}) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  response.end(body);
}

async function resolveRequestPath(requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, `http://${HOST}`).pathname);
  } catch {
    return null;
  }

  // Prefixing with a dot keeps URL paths relative before resolving.
  let candidate = path.resolve(ROOT, `.${pathname}`);
  const relative = path.relative(ROOT, candidate);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return null;

  try {
    if ((await stat(candidate)).isDirectory()) candidate = path.join(candidate, "index.html");
    await access(candidate);
    if (!(await stat(candidate)).isFile()) return null;
    return candidate;
  } catch {
    return undefined;
  }
}

function createStaticServer() {
  return createServer(async (request, response) => {
    if (!request.url || !["GET", "HEAD"].includes(request.method ?? "")) {
      send(response, 405, "Method Not Allowed", { Allow: "GET, HEAD" });
      return;
    }

    const filePath = await resolveRequestPath(request.url);
    if (filePath === null) {
      send(response, 403, "Forbidden");
      return;
    }
    if (filePath === undefined) {
      send(response, 404, "Not Found");
      return;
    }

    try {
      const body = request.method === "HEAD" ? undefined : await readFile(filePath);
      const fileStat = await stat(filePath);
      send(response, 200, body, {
        "Content-Length": fileStat.size,
        "Content-Type": MIME_TYPES.get(path.extname(filePath).toLowerCase()) ?? "application/octet-stream",
      });
    } catch (error) {
      console.error(error);
      send(response, 500, "Internal Server Error");
    }
  });
}

async function listen(server, initialPort, strictPort) {
  let port = initialPort;
  while (port <= 65535) {
    try {
      await new Promise((resolve, reject) => {
        const onError = (error) => {
          server.off("listening", onListening);
          reject(error);
        };
        const onListening = () => {
          server.off("error", onError);
          resolve();
        };
        server.once("error", onError);
        server.once("listening", onListening);
        server.listen(port, HOST);
      });
      return port;
    } catch (error) {
      if (error.code !== "EADDRINUSE" || strictPort) throw error;
      port += 1;
    }
  }
  throw new Error("No available port found");
}

let options;
try {
  options = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const server = createStaticServer();
try {
  const port = await listen(server, options.port, options.strictPort);
  console.log(`Tuanfeng GIS dashboard: http://${HOST}:${port}/`);
} catch (error) {
  console.error(
    error.code === "EADDRINUSE"
      ? `Port ${options.port} is already in use (--strictPort).`
      : error.message,
  );
  process.exit(1);
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
