
import { createClient } from "@supabase/supabase-js";
import { v2 as cloudinary } from "cloudinary";

const requiredVariables = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

for (const variable of requiredVariables) {
  if (!process.env[variable]) {
    throw new Error(`Missing environment variable: ${variable}`);
  }
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const PREFIXES = [
  "campuskart/products/",
  "campuskart/migrated-products/",
];

const GRACE_PERIOD = 24 * 60 * 60 * 1000;

async function getProducts() {
  const products = [];
  const pageSize = 500;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("products")
      .select("id, name, image_url, image_urls")
      .order("id")
      .range(offset, offset + pageSize - 1);

    if (error) throw error;

    products.push(...data);

    if (data.length < pageSize) break;
  }

  return products;
}

async function getCloudinaryAssets() {
  const assets = [];

  for (const prefix of PREFIXES) {
    let cursor;

    do {
      const result = await cloudinary.api.resources({
        resource_type: "image",
        type: "upload",
        prefix,
        max_results: 500,
        ...(cursor ? { next_cursor: cursor } : {}),
      });

      assets.push(...result.resources);
      cursor = result.next_cursor;
    } while (cursor);
  }

  return assets;
}

function getPublicId(url) {
  if (!url) return null;

  try {
    const parsed = new URL(url);

    if (parsed.hostname !== "res.cloudinary.com") {
      return null;
    }

    const prefix =
      `/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`;

    if (!parsed.pathname.startsWith(prefix)) {
      return null;
    }

    const path = decodeURIComponent(
      parsed.pathname.slice(prefix.length)
    );

    const match = path.match(
      /(?:^|\/)(campuskart\/(?:products|migrated-products)\/.+)$/
    );

    if (!match) return null;

    return match[1].replace(/\.[^/.]+$/, "");
  } catch {
    return null;
  }
}

async function main() {
  console.log("DRY RUN - No images will be deleted\n");

  const products = await getProducts();
  const referencedIds = new Set();

  for (const product of products) {
    const urls = [
      product.image_url,
      ...(product.image_urls || []),
    ];

    for (const url of urls) {
      const publicId = getPublicId(url);

      if (publicId) {
        referencedIds.add(publicId);
      }
    }
  }

  const assets = await getCloudinaryAssets();

  let used = 0;
  let protectedRecent = 0;
  let unused = 0;
  let unusedBytes = 0;

  const now = Date.now();

  for (const asset of assets) {
    if (referencedIds.has(asset.public_id)) {
      used++;
      console.log(`IN USE: ${asset.public_id}`);
      continue;
    }

    const createdAt = Date.parse(asset.created_at);

    if (
      !Number.isFinite(createdAt) ||
      now - createdAt < GRACE_PERIOD
    ) {
      protectedRecent++;
      console.log(`PROTECTED: ${asset.public_id}`);
      continue;
    }

    unused++;
    unusedBytes += asset.bytes || 0;

    console.log(`POTENTIALLY UNUSED: ${asset.public_id}`);
  }

  console.log("\n========== CLEANUP SUMMARY ==========");
  console.log(`Products scanned: ${products.length}`);
  console.log(`Cloudinary assets scanned: ${assets.length}`);
  console.log(`Referenced image IDs: ${referencedIds.size}`);
  console.log(`Images in use: ${used}`);
  console.log(`Recently uploaded / protected: ${protectedRecent}`);
  console.log(`Potentially unused images: ${unused}`);

  console.log(
    `Potentially recoverable storage: ${
      (unusedBytes / 1024 / 1024).toFixed(2)
    } MB`
  );

  console.log("Images deleted: 0");
}

main().catch((error) => {
  console.error("Cleanup scan failed:", error.message);
  process.exitCode = 1;
});
