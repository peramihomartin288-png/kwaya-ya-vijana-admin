const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

let cachedKeys = null;
let currentIndex = 0;

export async function getUploadcareKeys() {
  if (cachedKeys) return cachedKeys;

  const res = await fetch(`${SUPABASE_URL}/functions/v1/uploadcare-upload`, {
    headers: {
      "Authorization": `Bearer ${SUPABASE_KEY}`,
      "apikey": SUPABASE_KEY,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Uploadcare configuration failed (HTTP ${res.status})`);
  }
  cachedKeys = Array.isArray(data.keys) ? data.keys.filter((key) => key?.pub) : [];
  return cachedKeys;
}

async function uploadFileToAccount(file, publicKey) {
  const formData = new FormData();
  formData.append("UPLOADCARE_PUB_KEY", publicKey);
  formData.append("UPLOADCARE_STORE", "1");
  formData.append("file", file);

  const res = await fetch("https://upload.uploadcare.com/base/", {
    method: "POST",
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || data.error || `Uploadcare upload failed (HTTP ${res.status})`);
  }
  if (!data.file) throw new Error("Uploadcare haikurudisha file ID.");
  return `https://ucarecdn.com/${data.file}/`;
}

export async function uploadToUploadcare(file) {
  const keys = await getUploadcareKeys();
  if (keys.length === 0) throw new Error("Hakuna Uploadcare public account iliyopatikana.");

  let lastError;
  // Round-robin, lakini endelea kujaribu accounts nyingine ikitokea hitilafu.
  const start = currentIndex++ % keys.length;
  for (let i = 0; i < keys.length; i++) {
    const account = keys[(start + i) % keys.length];
    try {
      return await uploadFileToAccount(file, account.pub);
    } catch (error) {
      lastError = error;
      console.warn("Uploadcare account imefeli; inajaribu inayofuata.", error);
    }
  }
  throw lastError || new Error("Uploadcare upload imeshindwa.");
}
