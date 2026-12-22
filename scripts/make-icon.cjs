const sharp = require("sharp");
const path = require("path");

const root = path.join(__dirname, "..");
const src = path.join(root, "public", "logo.webp");

(async () => {
  const meta = await sharp(src).metadata();
  console.log("logo:", meta.width + "x" + meta.height, meta.format);

  await sharp(src)
    .resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(path.join(root, "app", "icon.png"));

  await sharp(src)
    .resize(180, 180, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(path.join(root, "app", "apple-icon.png"));

  await sharp(src)
    .resize(48, 48, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(path.join(root, "public", "favicon.png"));

  console.log("icons generated");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
