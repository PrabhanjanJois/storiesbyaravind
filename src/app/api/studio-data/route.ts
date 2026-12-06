import { NextRequest, NextResponse } from "next/server";
import { FACTORY_STUDIO_DATA, StudioData } from "@/data/defaultData";
import { isAdminRequestAuthenticated } from "@/lib/adminAuth";
import {
  fetchLiveStudioData,
  isGitHubConfigured,
  saveLiveStudioData,
} from "@/lib/githubSync";

export async function GET() {
  const { data, source } = await fetchLiveStudioData();
  return NextResponse.json(
    {
      data,
      source,
      githubConfigured: isGitHubConfigured(),
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    }
  );
}

export async function POST(request: NextRequest) {
  const authed = await isAdminRequestAuthenticated();
  if (!authed) {
    return NextResponse.json(
      { error: "Unauthorized. Please sign in to the Studio Admin Portal again." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as { data?: StudioData };
    if (!body?.data || typeof body.data !== "object") {
      return NextResponse.json({ error: "Invalid studio data payload." }, { status: 400 });
    }

    const result = await saveLiveStudioData(body.data);
    return NextResponse.json({
      ok: true,
      savedTo: result.savedTo,
      commitSha: result.commitSha,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save studio changes.";
    console.error("[POST /api/studio-data]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  const authed = await isAdminRequestAuthenticated();
  if (!authed) {
    return NextResponse.json(
      { error: "Unauthorized. Please sign in to the Studio Admin Portal again." },
      { status: 401 }
    );
  }

  try {
    const result = await saveLiveStudioData(
      FACTORY_STUDIO_DATA,
      "Reset studio content to factory defaults via CMS"
    );
    return NextResponse.json({
      ok: true,
      data: FACTORY_STUDIO_DATA,
      savedTo: result.savedTo,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to reset studio data.";
    console.error("[DELETE /api/studio-data]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
