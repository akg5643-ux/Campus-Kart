
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { cleanupRemovedProductImages } from "@/lib/product-image-cleanup";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    // 1. Verify authorization
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "You must be logged in." },
        { status: 401 }
      );
    }

    const token = authorization.slice(7);

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !publishableKey || !serviceRoleKey) {
      throw new Error("Supabase configuration is missing.");
    }

    const authClient = createClient(url, publishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { error: "Invalid login session." },
        { status: 401 }
      );
    }

    const supabase = createClient(url, publishableKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // 2. Verify approved stall
    const { data: stall, error: stallError } = await supabase
      .from("vendor_registrations")
      .select("id")
      .eq("vendor_user_id", user.id)
      .eq("status", "approved")
      .maybeSingle();

    if (stallError) throw stallError;

    if (!stall) {
      return NextResponse.json(
        { error: "An approved linked stall is required." },
        { status: 403 }
      );
    }

    // 3. Validate requested operation
    const body = await request.json();

    const action = body.action;
    const productId = body.productId;

    if (
      !["create", "update", "delete", "availability"].includes(action)
    ) {
      return NextResponse.json(
        { error: "Invalid product action." },
        { status: 400 }
      );
    }

    if (
      action !== "create" &&
      (typeof productId !== "string" ||
        !UUID_PATTERN.test(productId))
    ) {
      return NextResponse.json(
        { error: "Invalid product ID." },
        { status: 400 }
      );
    }

    // 4. Load existing product and verify ownership
    let existingProduct = null;

    if (action !== "create") {
      const { data, error } = await supabase
        .from("products")
        .select("id, stall_id, image_url, image_urls")
        .eq("id", productId)
        .eq("stall_id", stall.id)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        return NextResponse.json(
          { error: "Product not found." },
          { status: 404 }
        );
      }

      existingProduct = data;
    }

    const oldImages: string[] = [
      ...new Set<string>(
        [
          existingProduct?.image_url,
          ...(existingProduct?.image_urls || []),
        ].filter(
          (value): value is string =>
            typeof value === "string" && value.length > 0
        )
      ),
    ];

    // 5. Handle availability changes
    if (action === "availability") {
      if (typeof body.is_available !== "boolean") {
        return NextResponse.json(
          { error: "Invalid availability value." },
          { status: 400 }
        );
      }

      const { error } = await supabase
        .from("products")
        .update({
          is_available: body.is_available,
        })
        .eq("id", productId)
        .eq("stall_id", stall.id)
        .select("id")
        .single();

      if (error) throw error;

      return NextResponse.json({
        success: true,
        message: "Product availability updated.",
      });
    }

    // 6. Handle product deletion
    if (action === "delete") {
      const { error } = await supabase
        .from("products")
        .delete()
        .eq("id", productId)
        .eq("stall_id", stall.id)
        .select("id")
        .single();

      if (error) throw error;

      let cleanup = null;

      if (
        process.env.ENABLE_INSTANT_IMAGE_CLEANUP === "true"
      ) {
        try {
          cleanup = await cleanupRemovedProductImages(
            productId,
            user.id,
            oldImages
          );
        } catch (error) {
          console.error("Image cleanup failed:", error);
        }
      }

      return NextResponse.json({
        success: true,
        message: "Product deleted successfully.",
        cleanup,
      });
    }

    // 7. Validate create/update payload
    const name =
      typeof body.name === "string"
        ? body.name.trim()
        : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    const price = body.price;
    const images = body.image_urls;

    if (
      !name ||
      name.length > 200 ||
      !description ||
      description.length > 5000 ||
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      price <= 0 ||
      typeof body.is_available !== "boolean" ||
      !Array.isArray(images) ||
      images.length > 3 ||
      images.some(
        (image: unknown) => typeof image !== "string"
      )
    ) {
      return NextResponse.json(
        { error: "Invalid product details." },
        { status: 400 }
      );
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;

    if (!cloudName) {
      throw new Error("Cloudinary configuration is missing.");
    }

    const imagePrefix =
      `https://res.cloudinary.com/${cloudName}/image/upload/`;

    // Existing images may be retained.
    // New images must belong to the authenticated vendor.
    for (const image of images as string[]) {
      if (oldImages.includes(image)) continue;

      if (!image.startsWith(imagePrefix)) {
        return NextResponse.json(
          { error: "Invalid product image." },
          { status: 400 }
        );
      }

      const path = image
        .slice(imagePrefix.length)
        .replace(/^v\d+\//, "");

      const vendorPrefix =
        `campuskart/products/${user.id}/`;

      if (
        !path.startsWith(vendorPrefix) ||
        !/^[a-f0-9-]{36}\.webp$/.test(
          path.slice(vendorPrefix.length)
        )
      ) {
        return NextResponse.json(
          { error: "Invalid image ownership." },
          { status: 403 }
        );
      }
    }

    const uniqueImages = [...new Set<string>(images)];

    const payload = {
      stall_id: stall.id,
      name,
      description,
      price,
      image_url: uniqueImages[0] || null,
      image_urls: uniqueImages,
      is_available: body.is_available,
    };

    // 8. Create product
    if (action === "create") {
      const { data, error } = await supabase
        .from("products")
        .insert(payload)
        .select("id")
        .single();

      if (error) throw error;

      return NextResponse.json({
        success: true,
        productId: data.id,
        message: "Product added successfully.",
      });
    }

    // 9. Update product
    const { error: updateError } = await supabase
      .from("products")
      .update(payload)
      .eq("id", productId)
      .eq("stall_id", stall.id)
      .select("id")
      .single();

    if (updateError) throw updateError;

    // 10. Identify removed images
    const removedImages = oldImages.filter(
      (image) => !uniqueImages.includes(image)
    );

    let cleanup = null;

    if (
      removedImages.length > 0 &&
      process.env.ENABLE_INSTANT_IMAGE_CLEANUP === "true"
    ) {
      try {
        cleanup = await cleanupRemovedProductImages(
          productId,
          user.id,
          removedImages
        );
      } catch (error) {
        console.error("Image cleanup failed:", error);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Product updated successfully.",
      cleanup,
    });
  } catch (error) {
    console.error("Product management error:", error);

    return NextResponse.json(
      { error: "Unable to complete product operation." },
      { status: 500 }
    );
  }
}
