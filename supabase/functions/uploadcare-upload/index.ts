import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    // Public keys tu pekee ndizo zinazohitajika kwa direct Uploadcare uploads.
    // Secret keys hazirudishwi kwa browser.
    const keys = [1, 2, 3, 4, 5]
      .map((n) => ({ pub: Deno.env.get(`UPLOADCARE_PUBLIC_${n}`) }))
      .filter((key) => Boolean(key.pub));

    if (keys.length === 0) {
      return new Response(JSON.stringify({ error: "Hakuna Uploadcare public key iliyosanidiwa." }), {
        status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ keys }), {
      headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (_error) {
    return new Response(JSON.stringify({ error: "Imeshindikana kusoma Uploadcare configuration." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
