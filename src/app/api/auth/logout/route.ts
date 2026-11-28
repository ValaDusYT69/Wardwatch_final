import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request:NextRequest){
  try {
    const db=await createClient({ throwOnCookieWriteError: true });
    const { error } = await db.auth.signOut({ scope: "local" });
    if (error) throw error;
    return NextResponse.redirect(new URL("/login",request.nextUrl.origin), { status: 303 });
  } catch (error) {
    console.error("Authentication sign-out failed", {
      name: error instanceof Error ? error.name : "SupabaseError",
      code: typeof error === "object" && error !== null && "code" in error && typeof error.code === "string" ? error.code : undefined,
    });
    return NextResponse.redirect(new URL("/login?error=logout_failed",request.nextUrl.origin), { status: 303 });
  }
}
