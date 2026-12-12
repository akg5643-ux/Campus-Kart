
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getCloudinary } from "@/lib/cloudinary";
import { randomUUID } from "node:crypto";
import type { UploadApiResponse } from "cloudinary";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function POST(request: Request) {
  try {
    // 1. Verify authorization
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "You must be logged in." },
        { status: 401 },
      );
    }

    const token = authorization.slice(7);

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !publishableKey || !serviceRoleKey) {
      throw new Error("Supabase configuration is missing.");
    }

    // 2. Verify authenticated user
    const authClient = createClient(supabaseUrl, publishableKey, {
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
        { status: 401 },
      );
    }

    // 3. Verify approved vendor stall
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data: stall, error: stallError } = await adminClient
      .from("vendor_registrations")
      .select("id")
      .eq("vendor_user_id", user.id)
      .eq("status", "approved")
      .limit(1)
      .maybeSingle();

    if (stallError) {
      throw stallError;
    }

    if (!stall) {
      return NextResponse.json(
        { error: "An approved linked stall is required." },
        { status: 403 },
      );
    }

    // 3A. Enforce persistent upload rate limits
    const { data: rateLimit, error: rateLimitError } = await adminClient.rpc(
      "check_upload_rate_limit",
      {
        p_user_id: user.id,
      },
    );

    if (rateLimitError) {
      console.error("Upload rate limit error:", rateLimitError);

      return NextResponse.json(
        {
          error: "Upload service temporarily unavailable.",
        },
        { status: 503 },
      );
    }

    if (!rateLimit || typeof rateLimit.allowed !== "boolean") {
      return NextResponse.json(
        {
          error: "Unable to verify upload limits.",
        },
        { status: 503 },
      );
    }

    if (!rateLimit.allowed) {
      const retryAfter = Math.max(1, Number(rateLimit.retry_after) || 60);

      return NextResponse.json(
        {
          error:
            rateLimit.reason === "hourly_limit"
              ? "Hourly upload limit reached. Please try again later."
              : "Too many image uploads. Please wait and try again.",
          retryAfter,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfter),
            "Cache-Control": "no-store",
          },
        },
      );
    }

    // 4. Check request size
    const contentLength = Number(request.headers.get("content-length") || 0);

    if (contentLength > MAX_FILE_SIZE + 65536) {
      return NextResponse.json(
        { error: "Maximum image size is 5 MB." },
        { status: 413 },
      );
    }

    // 5. Read image
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No image provided." },
        { status: 400 },
      );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG and WebP are allowed." },
        { status: 400 },
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Invalid image size. Maximum is 5 MB." },
        { status: 413 },
      );
    }

    // 6. Convert image to buffer
    const buffer = Buffer.from(await file.arrayBuffer());

    const cloudinary = getCloudinary();

    // 7. Upload and optimize image
    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          resource_type: "image",
          folder: `campuskart/products/${user.id}`,
          public_id: randomUUID(),
          overwrite: false,
          allowed_formats: ["jpg", "jpeg", "png", "webp"],
          format: "webp",
          transformation: [
            {
              width: 800,
              height: 800,
              crop: "limit",
              quality: "auto:good",
              fetch_format: "webp",
            },
          ],
        },
        (error, result) => {
          if (error || !result) {
            reject(error || new Error("Upload failed."));
          } else {
            resolve(result);
          }
        },
      );

      uploadStream.end(buffer);
    });

    // 8. Register verified image ownership
    const { error: registrationError } = await adminClient
      .from("product_image_uploads")
      .insert({
        public_id: result.public_id,
        image_url: result.secure_url,
        vendor_user_id: user.id,
      });

    if (registrationError) {
      console.error(
        "Image ownership registration failed:",
        registrationError,
      );

      return NextResponse.json(
        {
          error: "Unable to register uploaded image. Please try again.",
        },
        { status: 500 },
      );
    }

    // 9. Return verified public CDN URL
    return NextResponse.json({
      success: true,
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
      bytes: result.bytes,
    });
  } catch (error) {
    console.error("Cloudinary upload error:", error);

    return NextResponse.json(
      { error: "Unable to upload product image." },
      { status: 500 },
    );
  }
}
