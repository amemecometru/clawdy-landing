/**
 * Ambient Worker type information for the Cloudflare runtime globals.
 *
 * Declaring `mainModule` here is what makes `ctx.exports` (loopback bindings to
 * the Worker's own top-level exports) typed. HttpGateway is the only entrypoint
 * the runtime reaches through ctx.exports, from worker/api/worker-runtime.ts.
 */

declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import("./index");
  }
}
