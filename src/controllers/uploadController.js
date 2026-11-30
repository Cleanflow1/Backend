const { signParams, logoFolderFor } = require("../utils/cloudinary");

const ALLOWED_FORMATS = "jpg,jpeg,png,webp";

// GET /api/uploads/signature  (protected)
// The browser uploads the image straight to Cloudinary using this one-time signature, so the file never
// passes through your server (Render's free disk is wiped on every restart, so files can't live there).
exports.getUploadSignature = (req, res) => {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
    process.env;

  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return res
      .status(503)
      .json({ message: "Image uploads are not configured" });
  }

  const timestamp = Math.round(Date.now() / 1000);
  const folder = logoFolderFor(req.user._id);

  // Cloudinary accounts use "dynamic folders" mode, where the `folder` parameter is discouraged. The
  // recommended way is asset_folder (where it shows in the Media Library) plus public_id_prefix (which keeps
  // the folder in the image URL). The URL check in utils/cloudinary.js relies on that path being in the URL.
  const signed = {
    allowed_formats: ALLOWED_FORMATS,
    asset_folder: folder,
    public_id_prefix: folder,
    timestamp,
  };

  // Everything in `signed` is locked in: the browser can't change the folder or the allowed formats.
  // api_key is sent alongside but is not part of the signature.
  const signature = signParams(signed, CLOUDINARY_API_SECRET);

  res.json({
    uploadUrl: `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    // The frontend adds every entry as a form field, plus the image as `file`. No extras: the signature covers these.
    fields: { ...signed, api_key: CLOUDINARY_API_KEY, signature },
  });
};
