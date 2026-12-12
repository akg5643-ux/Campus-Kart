import { createClient } from "@supabase/supabase-js";
import { v2 as cloudinary } from "cloudinary";

const apply = process.argv.includes("--apply");

const requiredEnv = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

for (const key of requiredEnv) {
  if (!process.env[key]) {
    throw new Error(`Missing environment variable: ${key}`);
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

function getPublicId(url) {
  const prefix = `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`;

  if (!url.startsWith(prefix)) return null;

  return (
    url
      .slice(prefix.length)
      .match(
        /^(?:v\d+\/)?(campuskart\/products\/[a-f0-9-]{36}\/[a-f0-9-]{36})\.(?:jpg|jpeg|png|webp)$/,
      )?.[1] ?? null
  );
}

async function main() {
  if (apply) {
    const { error: orphanError } = await supabase.rpc(
      "queue_abandoned_product_images",
    );

    if (orphanError) throw orphanError;

    const cutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    const { error: recoveryError } = await supabase
      .from("image_cleanup_queue")
      .update({
        status: "failed",
        last_error: "Interrupted cleanup recovered.",
        eligible_at: new Date().toISOString(),
      })
      .eq("status", "processing")
      .lt("processed_at", cutoff);

    if (recoveryError) throw recoveryError;
  }
  console.log(apply ? "APPLY MODE" : "DRY RUN MODE");

  const summary = {
    scanned: 0,
    deleted: 0,
    retained: 0,
    failed: 0,
    skipped: 0,
  };

  const { data: queue, error } = await supabase
    .from("image_cleanup_queue")
    .select("*")
    .in("status", ["pending", "failed"])
    .lte("eligible_at", new Date().toISOString())
    .lt("attempts", 3)
    .order("eligible_at", { ascending: true })
    .limit(100);

  if (error) throw error;

  for (const item of queue || []) {
    summary.scanned++;

    const publicId = getPublicId(item.image_url);

    if (!publicId) {
      summary.skipped++;
      continue;
    }

    if (!apply) {
      console.log("CANDIDATE:", item.id, publicId);
      continue;
    }

    const { data: canDelete, error: retireError } = await supabase.rpc(
      "retire_product_image",
      {
        p_public_id: publicId,
      },
    );

    if (retireError) {
      console.error(retireError);
      summary.failed++;
      continue;
    }

    if (canDelete !== true) {
      console.log("PROTECTED:", publicId);
      summary.retained++;
      continue;
    }

    const { data: claimed, error: claimError } = await supabase
      .from("image_cleanup_queue")
      .update({
        status: "processing",
        attempts: item.attempts + 1,
        processed_at: new Date().toISOString(),
      })
      .eq("id", item.id)
      .eq("status", item.status)
      .eq("attempts", item.attempts)
      .select("id")
      .maybeSingle();

    if (claimError || !claimed) {
      summary.skipped++;
      continue;
    }

    try {
      const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: "image",
        type: "upload",
        invalidate: true,
      });

      if (!["ok", "not found"].includes(result.result)) {
        throw new Error(JSON.stringify(result));
      }

      const { error: updateError } = await supabase
        .from("image_cleanup_queue")
        .update({
          status: "deleted",
          processed_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", item.id)
        .eq("status", "processing");

      if (updateError) throw updateError;

      console.log("DELETED:", publicId);
      summary.deleted++;
    } catch (error) {
      const { error: retryError } = await supabase
        .from("image_cleanup_queue")
        .update({
          status: "failed",
          last_error: String(error),
          eligible_at: new Date(Date.now() + 3600000).toISOString(),
        })
        .eq("id", item.id)
        .eq("status", "processing");

      if (retryError) console.error(retryError);

      console.error("FAILED:", publicId);
      summary.failed++;
    }
  }

  console.log("\n========== CLEANUP SUMMARY ==========");
  console.table(summary);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
