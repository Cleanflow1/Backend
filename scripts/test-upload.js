// Tests the logo upload flow end to end, without copying any values by hand.
//
// Usage (from the project root, Node 18+):
//   TOKEN=<your login token> node scripts/test-upload.js ./logo.png
//
// Optional: API_URL=http://localhost:5000 to test your local server instead of Render.

const fs = require("fs");
const path = require("path");

const API_URL =
  process.env.API_URL || "https://cleanflow-backend-qxpz.onrender.com";
const TOKEN = process.env.TOKEN;
const file = process.argv[2];

if (!TOKEN || !file) {
  console.error("Usage: TOKEN=<jwt> node scripts/test-upload.js <image file>");
  process.exit(1);
}

(async () => {
  console.log(`1. Asking ${API_URL} for an upload signature...`);
  const sigRes = await fetch(`${API_URL}/api/uploads/signature`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  const sig = await sigRes.json();
  if (!sigRes.ok) {
    console.error("Signature request failed:", sigRes.status, sig);
    process.exit(1);
  }

  console.log("2. Uploading the image to Cloudinary...");
  const form = new FormData();
  // Exactly the signed fields, nothing more: the signature only covers these
  for (const [key, value] of Object.entries(sig.fields))
    form.append(key, String(value));
  form.append("file", new Blob([fs.readFileSync(file)]), path.basename(file));

  const upRes = await fetch(sig.uploadUrl, { method: "POST", body: form });
  const data = await upRes.json();
  if (!upRes.ok) {
    console.error("Cloudinary rejected the upload:", upRes.status, data);
    process.exit(1);
  }

  console.log(
    '\nSuccess. Use this as "logoUrl" in POST /api/business/onboarding:\n',
  );
  console.log(data.secure_url);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
