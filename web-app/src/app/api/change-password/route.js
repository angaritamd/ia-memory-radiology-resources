import sql from "@/app/api/utils/sql";
import argon2 from "argon2";
import { requireAuth, internalError } from "@/app/api/utils/require-auth";

const MIN_PASSWORD_LENGTH = 12;

export async function POST(request) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { currentPassword, newPassword } = await request.json();

    if (!currentPassword || !newPassword) {
      return Response.json(
        { error: "Contraseña actual y nueva son requeridas" },
        { status: 400 },
      );
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return Response.json(
        { error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres` },
        { status: 400 },
      );
    }

    // The account is resolved from the session subject, never from the request body.
    const [account] = await sql`
      SELECT id, password FROM auth_accounts
      WHERE "userId" = ${auth.userId} AND type = 'credentials'
    `;

    if (!account?.password) {
      return Response.json(
        { error: "No se encontró la cuenta de credenciales" },
        { status: 404 },
      );
    }

    const valid = await argon2.verify(account.password, currentPassword);
    if (!valid) {
      return Response.json({ error: "Credenciales inválidas" }, { status: 403 });
    }

    const hashed = await argon2.hash(newPassword);

    await sql`
      UPDATE auth_accounts SET password = ${hashed}
      WHERE id = ${account.id}
    `;

    console.log(`Password changed for user ${auth.userId}`);
    return Response.json({ success: true });
  } catch (error) {
    return internalError(error, "change-password");
  }
}
