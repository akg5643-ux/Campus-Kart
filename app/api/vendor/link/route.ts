
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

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

    const accessToken = authorization.substring(7);

    // 2. Check environment variables
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !publishableKey || !serviceRoleKey) {
      console.error("Missing Supabase environment variables.");

      return NextResponse.json(
        { error: "Server configuration is incomplete." },
        { status: 500 }
      );
    }

    // 3. Verify the authenticated user
    const authClient = createClient(supabaseUrl, publishableKey);

    const {
      data: userData,
      error: userError,
    } = await authClient.auth.getUser(accessToken);

    if (userError || !userData.user) {
      console.error("Authentication failed:", userError);

      return NextResponse.json(
        { error: "Your login session is invalid. Please log in again." },
        { status: 401 }
      );
    }

    const user = userData.user;
    const userEmail = user.email;

    if (!userEmail) {
      return NextResponse.json(
        { error: "Your account does not have an email address." },
        { status: 400 }
      );
    }

    const email = userEmail.trim().toLowerCase();

    // 4. Create server-side admin client
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // 5. Find the approved stall
    const {
      data: stalls,
      error: stallError,
    } = await adminClient
      .from("vendor_registrations")
      .select("id, stall_name, email, status, vendor_user_id")
      .ilike("email", email)
      .eq("status", "approved");

    // 6. Report the actual database error
    if (stallError) {
      console.error("Vendor stall lookup failed:", stallError);

      return NextResponse.json(
        {
          error: "Vendor database lookup failed.",
          details: stallError.message,
          code: stallError.code,
          hint: stallError.hint,
        },
        { status: 500 }
      );
    }

    // 7. Check whether a matching stall exists
    if (!stalls || stalls.length === 0) {
      return NextResponse.json(
        {
          error: "No approved stall was found for this email.",
          details:
            "Check that your vendor login email matches the approved stall registration email.",
        },
        { status: 404 }
      );
    }

    // 8. Prevent ambiguous linking
    if (stalls.length > 1) {
      return NextResponse.json(
        {
          error:
            "Multiple approved stalls use this email. Please contact the administrator.",
        },
        { status: 409 }
      );
    }

    const stall = stalls[0];

    // 9. Prevent another account from claiming the stall
    if (
      stall.vendor_user_id &&
      stall.vendor_user_id !== user.id
    ) {
      return NextResponse.json(
        {
          error:
            "This stall is already linked to another account. Please contact the administrator.",
        },
        { status: 409 }
      );
    }

    // 10. Already linked to this account
    if (stall.vendor_user_id === user.id) {
      return NextResponse.json({
        success: true,
        message: "Your account is already linked to this stall.",
        stall_name: stall.stall_name,
      });
    }

    // 11. Link the stall to the authenticated user
    const {
      data: updatedStall,
      error: updateError,
    } = await adminClient
      .from("vendor_registrations")
      .update({ vendor_user_id: user.id })
      .eq("id", stall.id)
      .eq("status", "approved")
      .is("vendor_user_id", null)
      .select("id, stall_name, vendor_user_id")
      .maybeSingle();

    if (updateError) {
      console.error("Vendor linking failed:", updateError);

      return NextResponse.json(
        {
          error: "Could not link your stall.",
          details: updateError.message,
          code: updateError.code,
          hint: updateError.hint,
        },
        { status: 500 }
      );
    }

    // 12. Confirm the update
    if (!updatedStall) {
      return NextResponse.json(
        {
          error: "Stall linking could not be completed.",
          details:
            "The stall may have been linked to another account. Please refresh and try again.",
        },
        { status: 409 }
      );
    }

    if (updatedStall.vendor_user_id !== user.id) {
      return NextResponse.json(
        { error: "Stall linking could not be confirmed." },
        { status: 409 }
      );
    }

    // 13. Success
    return NextResponse.json({
      success: true,
      message: "Your vendor account has been linked successfully.",
      stall_name: updatedStall.stall_name,
    });

  } catch (error) {
    console.error("Vendor linking error:", error);

    return NextResponse.json(
      { error: "An unexpected server error occurred." },
      { status: 500 }
    );
  }
}
