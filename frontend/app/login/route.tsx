import { redirect } from "next/navigation";
import { getAuthorizationUrl } from "@workos-inc/authkit-nextjs";

export async function GET() {
  const authorizationUrl = await getAuthorizationUrl();
  redirect(authorizationUrl);
}
