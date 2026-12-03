import { env } from "cloudflare:workers";
import { httpServerHandler } from "cloudflare:node";

globalThis.__MODSTACK_WORKER__ = true;
globalThis.__MODSTACK_D1__ = env.DB;
globalThis.__MODSTACK_KV__ = env.FILES;

const mod = await import("./index.mjs");
mod.app.listen(3000);
const handler = httpServerHandler({ port: 3000 });

let readyPromise = null;
function ready() {
  if (!readyPromise) {
    readyPromise = mod.initModstack().catch((error) => {
      readyPromise = null;
      throw error;
    });
  }
  return readyPromise;
}

export default {
  async fetch(request, workerEnv, ctx) {
    await ready();
    return handler.fetch(request, workerEnv, ctx);
  },
};
