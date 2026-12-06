import { NextResponse } from "next/server";
import { isAdminRequestAuthenticated } from "@/lib/adminAuth";
import { isGitHubConfigured } from "@/lib/githubSync";

export async function GET() {
  const authenticated = await isAdminRequestAuthenticated();
  return NextResponse.json(
    {
      authenticated,
      githubConfigured: isGitHubConfigured(),
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
