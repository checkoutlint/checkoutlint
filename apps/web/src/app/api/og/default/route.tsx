import { NextResponse } from "next/server";

export async function GET(request: Request): Promise<Response> {
  const target = new URL("/og-default.png", request.url);
  return NextResponse.redirect(target, 301);
}
