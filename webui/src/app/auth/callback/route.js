import { NextResponse } from "next/server";

export async function GET(request) {
  const token = new URL(request.url).searchParams.get("token");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") || "https";
  const origin = host ? `${proto}://${host}` : new URL(request.url).origin;
  const response = NextResponse.redirect(new URL("/", origin));

  if (token) {
    response.cookies.set("auth_token", token, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
  }

  return response;
}