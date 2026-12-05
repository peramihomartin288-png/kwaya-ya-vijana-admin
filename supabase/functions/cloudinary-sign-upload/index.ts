import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function hex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const account = Number(body.account);
    if (!Number.isInteger(account) || account < 1 || account > 4) {
      return new Response(JSON.stringify({ error: "Invalid Cloudinary account. Use 1-4." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const suffix = String(account);
    const cloud = Deno.env.get(`CLOUDINARY_CLOUD_${suffix}`);
    const apiKey = Deno.env.get(`CLOUDINARY_KEY_${suffix}`);
    const apiSecret = Deno.env.get(`CLOUDINARY_SECRET_${suffix}`);
    if (!cloud || !apiKey || !apiSecret) {
      return new Response(JSON.stringify({ error: `Cloudinary account ${account} is not fully configured in Supabase Secrets.` }), {
        status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = typeof body.folder === "string" ? body.folder.trim() : "";
    const params = folder ? `folder=${folder}&timestamp=${timestamp}` : `timestamp=${timestamp}`;
    const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(params + apiSecret));
    const signature = hex(digest);

    return new Response(JSON.stringify({
      cloud, apiKey, timestamp, signature, folder: folder || undefined,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (_error) {
    return new Response(JSON.stringify({ error: "Invalid request or signing failure." }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
