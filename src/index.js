import { onRequestPost as generatePost } from "../functions/api/generate.js";
import { onRequestPost as ttsPost } from "../functions/api/tts.js";
import { onRequestPost as renderPost } from "../functions/api/render.js";

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        },
      });
    }

    const context = {
      request,
      env,
      ctx,
      params: {},
      waitUntil: (promise) => ctx.waitUntil(promise),
      next: () => env.ASSETS.fetch(request),
    };

    try {
      if (url.pathname === "/api/generate") {
        if (request.method !== "POST" || typeof generatePost !== "function") {
          return jsonResponse({ error: "Method not allowed or handler missing" }, 405);
        }
        return await generatePost(context);
      }

      if (url.pathname === "/api/tts") {
        if (request.method !== "POST" || typeof ttsPost !== "function") {
          return jsonResponse({ error: "Method not allowed or handler missing" }, 405);
        }
        return await ttsPost(context);
      }

      if (url.pathname === "/api/render") {
        if (request.method !== "POST" || typeof renderPost !== "function") {
          return jsonResponse({ error: "Method not allowed or handler missing" }, 405);
        }
        return await renderPost(context);
      }

      if (env.ASSETS && typeof env.ASSETS.fetch === "function") {
        return await env.ASSETS.fetch(request);
      }

      return new Response("Not Found", { status: 404 });
    } catch (err) {
      return jsonResponse(
        { error: err?.message || "Internal Worker error" },
        500
      );
    }
  },
};