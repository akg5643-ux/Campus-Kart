
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const prefixes = [
  "campuskart/products/",
  "campuskart/migrated-products/",
];

async function main() {
  const images = [];

  for (const prefix of prefixes) {
    let cursor;

    do {
      const result = await cloudinary.api.resources({
        resource_type: "image",
        type: "upload",
        prefix,
        max_results: 500,
        ...(cursor ? { next_cursor: cursor } : {}),
      });

      images.push(...result.resources);
      cursor = result.next_cursor;
    } while (cursor);
  }

  console.table(
    images.map((image) => ({
      image: image.public_id.split("/").pop(),
      format: image.format,
      width: image.width,
      height: image.height,
      size_KB: (image.bytes / 1024).toFixed(2),
      dimensions_OK:
        image.width <= 800 && image.height <= 800,
    }))
  );

  const totalBytes = images.reduce(
    (sum, image) => sum + image.bytes,
    0
  );

  console.log("\n========== IMAGE SUMMARY ==========");
  console.log(`Total images: ${images.length}`);
  console.log(
    `Total storage: ${(totalBytes / 1024).toFixed(2)} KB`
  );
  console.log(
    `Average image size: ${
      images.length
        ? (totalBytes / images.length / 1024).toFixed(2)
        : "0"
    } KB`
  );
  console.log(
    `WebP images: ${
      images.filter((image) => image.format === "webp").length
    }`
  );
}

main().catch((error) => {
  console.error("Image inspection failed:", error.message);
  process.exitCode = 1;
});
