export async function POST() {
  return Response.json({ error: "This legacy shared-password login is disabled. Use staff email or Google sign-in." }, { status: 410 });
}
