import { supabase } from "./supabase";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

async function getUploadSignature(account) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error("Ingia kwenye akaunti yako ya admin kabla ya kupakia faili.");
  }

  const res = await fetch(`${SUPABASE_URL}/functions/v1/cloudinary-sign-upload`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${session.access_token}`,
      "apikey": SUPABASE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ account }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Cloudinary signing failed (HTTP ${res.status})`);
  return data;
}

async function uploadToAccount(file, type, account) {
  const signed = await getUploadSignature(account);
  const resourceType = (type === "video" || type === "audio") ? "video" : "image";
  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", signed.apiKey);
  formData.append("timestamp", String(signed.timestamp));
  formData.append("signature", signed.signature);
  if (signed.folder) formData.append("folder", signed.folder);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${signed.cloud}/${resourceType}/upload`, {
    method: "POST", body: formData
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || `Cloudinary upload failed (HTTP ${res.status})`);
  if (!data.secure_url) throw new Error("Cloudinary haikurudisha secure URL.");
  return data.secure_url;
}

export async function uploadToCloudinary(file, type = "image") {
  const accounts = type === "video" ? [2, 4] : [1, 3];
  let lastError;
  for (const account of accounts) {
    try { return await uploadToAccount(file, type, account); }
    catch (error) {
      lastError = error;
      console.warn(`Cloudinary account ${account} upload imefeli; inajaribu account inayofuata.`, error);
    }
  }
  throw lastError || new Error("Cloudinary upload imeshindwa.");
}

export function thumbUrl(url, size = 400) {
  if (!url) return "";
  if (!url.includes("res.cloudinary.com")) return url;
  return url.replace("/upload/", `/upload/f_auto,q_auto,w_${size},c_fill/`);
}
export function fullUrl(url, size = 1080) {
  if (!url) return "";
  if (!url.includes("res.cloudinary.com")) return url;
  return url.replace("/upload/", `/upload/f_auto,q_auto,w_${size}/`);
}
export function videoUrl(url) {
  if (!url) return "";
  if (!url.includes("res.cloudinary.com")) return url;
  return url.replace("/upload/", "/upload/w_720,q_auto,f_auto,vc_auto,ac_auto/");
}
export function audioUrl(url) {
  if (!url) return "";
  if (!url.includes("res.cloudinary.com")) return url;
  return url.replace("/upload/", "/upload/q_auto,f_auto/");
}
