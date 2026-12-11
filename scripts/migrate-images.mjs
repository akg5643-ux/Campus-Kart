import { createClient } from "@supabase/supabase-js";
import { v2 as cloudinary } from "cloudinary";
import { createHash } from "node:crypto";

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
  },
);

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const supabaseOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin;

const dryRun = !process.argv.includes("--apply");

const migratedUrls = new Map();

function isSupabaseImage(url) {
  if (!url) return false;

  try {
    const parsed = new URL(url);

    return (
      parsed.origin === supabaseOrigin &&
      parsed.pathname.startsWith("/storage/v1/object/public/product-images/")
    );
  } catch {
    return false;
  }
}

async function migrateImage(url) {
  if (!isSupabaseImage(url)) return url;

  if (migratedUrls.has(url)) {
    return migratedUrls.get(url);
  }

  const imageId = createHash("sha256").update(url).digest("hex");

  const result = await cloudinary.uploader.upload(url, {
    resource_type: "image",
    folder: "campuskart/migrated-products",
    public_id: imageId,
    overwrite: false,
    format: "webp",
    transformation: [
      {
        width: 800,
        height: 800,
        crop: "limit",
        quality: "auto:good",
      },
    ],
  });

  if (!result.secure_url) {
    throw new Error("Cloudinary did not return an image URL.");
  }

  const verification = await fetch(result.secure_url, {
    method: "HEAD",
  });

  if (!verification.ok) {
    throw new Error("Cloudinary image verification failed.");
  }

  migratedUrls.set(url, result.secure_url);

  return result.secure_url;
}

async function main() {
  console.log(dryRun ? "DRY RUN - No changes will be made" : "LIVE MIGRATION");

  const { data: products, error } = await supabase
    .from("products")
    .select("id, name, image_url, image_urls");

  if (error) throw error;

  let migrated = 0;
  let skipped = 0;
  let failed = 0;

  for (const product of products) {
    const oldImages = product.image_urls || [];

    const needsMigration =
      isSupabaseImage(product.image_url) || oldImages.some(isSupabaseImage);

    if (!needsMigration) {
      console.log(`SKIPPED: ${product.name}`);
      skipped++;
      continue;
    }

    console.log(`Migrating: ${product.name}`);

    if (dryRun) {
      migrated++;
      continue;
    }

    try {
      const newPrimaryImage = await migrateImage(product.image_url);

      const newImages = [];

      for (const url of oldImages) {
        newImages.push(await migrateImage(url));
      }

      let update = supabase
        .from("products")
        .update({
          image_url: newPrimaryImage,
          image_urls: newImages,
        })
        .eq("id", product.id);

      update =
        product.image_url === null
          ? update.is("image_url", null)
          : update.eq("image_url", product.image_url);

      const { error: updateError } = await update.select("id").single();

      if (updateError) throw updateError;

      console.log(`SUCCESS: ${product.name}`);
      migrated++;
    } catch (err) {
      console.error(`FAILED: ${product.name}`, err.message);

      failed++;
    }
  }

  console.log("\nMigration summary");
  console.log(`Total products: ${products.length}`);
  console.log(`Migrated or planned: ${migrated}`);
  console.log(`Skipped: ${skipped}`);
  console.log(`Failed: ${failed}`);

  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error("Migration failed:", error.message);
  process.exitCode = 1;
});
