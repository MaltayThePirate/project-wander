import { NextResponse } from "next/server";
import { cookies } from "next/headers";

function isTokenExpired(token) {
  if (!token) return false;
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return typeof payload.exp === "number" && payload.exp * 1000 < Date.now();
  } catch {
    return false;
  }
}

async function forward(request, path) {
  const token = (await cookies()).get("auth_token")?.value;
  const apiBase = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const targetUrl = `${apiBase}/${path.join("/")}${request.nextUrl.search}`;

  const res = await fetch(targetUrl, {
    method: request.method,
    headers: {
      "Content-Type": request.headers.get("content-type") || "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: ["GET", "HEAD"].includes(request.method) ? undefined : await request.text(),
  });

  if (res.status === 204) {
    return new NextResponse(null, { status: 204 });
  }

  const tokenExpired = res.status === 401 && isTokenExpired(token);
  const contentType = res.headers.get("content-type") || "";
  let nextResponse;

  if (contentType.includes("application/json")) {
    const data = await res.json().catch(() => null);
    nextResponse = NextResponse.json(data, { status: res.status });
  } else {
    const buffer = await res.arrayBuffer();
    nextResponse = new NextResponse(buffer, {
      status: res.status,
      headers: {
        "Content-Type": contentType,
      },
    });
  }

  if (tokenExpired) {
    nextResponse.headers.set("X-Token-Expired", "true");
    nextResponse.cookies.delete("auth_token");
  }

  return nextResponse;
}

export async function GET(request, { params }) {
  const resolvedParams = await params;
  return forward(request, resolvedParams.path);
}
export async function POST(request, { params }) {
  const resolvedParams = await params;
  return forward(request, resolvedParams.path);
}
export async function PUT(request, { params }) {
  const resolvedParams = await params;
  return forward(request, resolvedParams.path);
}
export async function PATCH(request, { params }) {
  const resolvedParams = await params;
  return forward(request, resolvedParams.path);
}
export async function DELETE(request, { params }) {
  const resolvedParams = await params;
  return forward(request, resolvedParams.path);
}
