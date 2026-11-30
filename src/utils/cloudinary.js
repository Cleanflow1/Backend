const crypto = require("crypto");

// Cloudinary signs uploads like this: parameters sorted by name, joined as key=value with "&",
// the API secret appended, then SHA-1 (hex)
const signParams = (params, apiSecret) => {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return crypto
    .createHash("sha1")
    .update(toSign + apiSecret)
    .digest("hex");
};

// Each user can only upload into (and use images from) their own folder
const logoFolderFor = (userId) => `cleanflow/logos/${userId}`;

// A logo URL is only accepted if it is an https image on YOUR Cloudinary account, inside this user's folder.
// Otherwise anyone could point a business logo at any website.
const isAllowedLogoUrl = (value, cloudName, userId) => {
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    url.hostname === "res.cloudinary.com" &&
    url.pathname.startsWith(`/${cloudName}/image/upload/`) &&
    url.pathname.includes(`/${logoFolderFor(userId)}/`)
  );
};

module.exports = { signParams, logoFolderFor, isAllowedLogoUrl };
