
import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error: "Manual payment submission is disabled. Please use Cashfree.",
    },
    { status: 410 }
  );
}
