
import { createClient } from "@/lib/supabase/client";

export async function uploadProductImage(
  file: File
): Promise<string> {
  const supabase = createClient();

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    throw new Error("Please log in again.");
  }

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/upload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
    body: formData,
  });

  const result = await response.json();

  if (!response.ok || !result.url) {
    throw new Error(
      result.error || "Image upload failed."
    );
  }

  return result.url;
}
