
import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getCloudinary } from "@/lib/cloudinary";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase configuration is missing.");
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function getPublicId(imageUrl: string): string | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;

  if (!cloudName) {
    throw new Error("Cloudinary configuration is missing.");
  }

  const prefix =
    `https://res.cloudinary.com/${cloudName}/image/upload/`;

  if (!imageUrl.startsWith(prefix)) {
    return null;
  }

  const path = imageUrl.slice(prefix.length);

  const match = path.match(
    /^(?:v\d+\/)?(campuskart\/products\/[a-f0-9-]{36}\/[a-f0-9-]{36})\.(?:jpg|jpeg|png|webp)$/
  );

  return match?.[1] ?? null;
}

export async function cleanupRemovedProductImages(
  productId: string,
  vendorUserId: string,
  removedImages: string[],
) {
  const supabase = getAdminClient();
  const cloudinary = getCloudinary();

  const summary = {
    deleted: 0,
    retained: 0,
    failed: 0,
    skipped: 0,
  };

  const uniqueImages = [...new Set(removedImages)];

  for (const imageUrl of uniqueImages) {
    const publicId = getPublicId(imageUrl);

    // Never delete assets outside the vendor's own folder.
    if (
      !publicId ||
      !publicId.startsWith(
        `campuskart/products/${vendorUserId}/`
      )
    ) {
      summary.skipped++;
      continue;
    }

    try {
      // Require an actual removal event for this product.
      const { data: queued, error: queueError } =
        await supabase
          .from("image_cleanup_queue")
          .select("id, status, attempts, eligible_at")
          .eq("image_url", imageUrl)
          .eq("source_product_id", productId)
          .in("status", ["pending", "failed"])
          .lt("attempts", 3)
          .maybeSingle();

      if (queueError) throw queueError;

      if (!queued) {
        summary.skipped++;
        continue;
      }

      if (
        queued.status === "failed" &&
        Date.parse(queued.eligible_at) > Date.now()
      ) {
        summary.skipped++;
        continue;
      }

      // Atomically check references and prevent reuse.
      const { data: canDelete, error: retireError } =
        await supabase.rpc("retire_product_image", {
          p_public_id: publicId,
        });

      if (retireError) throw retireError;

      if (canDelete !== true) {
        summary.retained++;
        continue;
      }

      const { data: claimed, error: claimError } =
        await supabase
          .from("image_cleanup_queue")
          .update({
            status: "processing",
            attempts: queued.attempts + 1,
            last_error: null,
            processed_at: new Date().toISOString(),
          })
          .eq("id", queued.id)
          .eq("status", queued.status)
          .eq("attempts", queued.attempts)
          .select("id")
          .maybeSingle();

      if (claimError) throw claimError;

      if (!claimed) {
        summary.skipped++;
        continue;
      }

      try {
        // Permanently remove the Cloudinary asset.
        const result = await cloudinary.uploader.destroy(
          publicId,
          {
            resource_type: "image",
            type: "upload",
            invalidate: true,
          }
        );

        if (
          result.result !== "ok" &&
          result.result !== "not found"
        ) {
          throw new Error(
            `Unexpected Cloudinary response: ${result.result}`
          );
        }

        const { error: updateError } = await supabase
          .from("image_cleanup_queue")
          .update({
            status: "deleted",
            processed_at: new Date().toISOString(),
            last_error: null,
          })
          .eq("id", queued.id)
          .eq("status", "processing");

        if (updateError) throw updateError;

        summary.deleted++;
      } catch (error) {
        const { error: retryError } = await supabase
          .from("image_cleanup_queue")
          .update({
            status: "failed",
            last_error:
              error instanceof Error
                ? error.message
                : "Cloudinary deletion failed.",
            eligible_at: new Date(
              Date.now() + 60 * 60 * 1000
            ).toISOString(),
          })
          .eq("id", queued.id)
          .eq("status", "processing");

        if (retryError) {
          console.error("Cleanup queue update failed:", retryError);
        }

        summary.failed++;
      }
    } catch (error) {
      console.error("Product image cleanup failed:", error);
      summary.failed++;
    }
  }

  return summary;
}
