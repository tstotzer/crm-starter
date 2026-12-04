import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { createApp } from "./app.mjs";
import { createSampleState } from "../shared/sample.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const port = Number(process.env.PORT || 4717);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("PORT must be a valid port number.");
const app = createApp({
  dataDir: resolve(process.env.CRM_DATA_DIR || resolve(root, "data")),
  distDir: resolve(root, "dist"),
  sampleFactory: createSampleState,
});
app.server.on("error", (error) => {
  console.error(
    error.code === "EADDRINUSE"
      ? `Port ${port} is in use. Reuse the existing CRM tab, or set a different PORT.`
      : error.message,
  );
  process.exitCode = 1;
});
app.server.listen(port, "127.0.0.1", () =>
  console.log(
    `CRM Starter: http://127.0.0.1:${port}\nLocal workspace only. Guest demo data is temporary. No messages are sent automatically.`,
  ),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    app.close().then(() => process.exit(0));
  });
