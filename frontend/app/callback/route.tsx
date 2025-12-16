import { redirect } from "next/navigation";
import { handleCallback } from "@workos-inc/authkit-nextjs";

export async function GET(request: Request) {
  await handleCallback(request);
  redirect("/dashboard");
}
