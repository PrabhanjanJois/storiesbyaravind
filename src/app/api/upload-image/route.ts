import { NextRequest, NextResponse } from "next/server";
import { isAdminRequestAuthenticated } from "@/lib/adminAuth";
import { saveUploadedImage } from "@/lib/githubSync";

export async function POST(request: NextRequest) {
  const authed = await isAdminRequestAuthenticated();
  if (!authed) {
    return NextResponse.json(
      { error: "Unauthorized. Please sign in to the Studio Admin Portal first." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as { dataUrl?: string };
    if (!body?.dataUrl || typeof body.dataUrl !== "string") {
      return NextResponse.json({ error: "Missing image data." }, { status: 400 });
    }

    const result = await saveUploadedImage(body.dataUrl);
    return NextResponse.json({
      ok: true,
      url: result.url,
      filename: result.filename,
      savedTo: result.savedTo,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to upload image.";
    console.error("[POST /api/upload-image]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
