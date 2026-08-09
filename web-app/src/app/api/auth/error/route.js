export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const error = searchParams.get("error") || "CredentialsSignin";
  // Redirect back to signin with the error code so it shows the message
  return Response.redirect(
    new URL(`/account/signin?error=${error}`, request.url),
  );
}
