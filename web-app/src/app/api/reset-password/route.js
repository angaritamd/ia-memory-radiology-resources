import sql from "@/app/api/utils/sql";
import argon2 from "argon2";

export async function POST(request) {
  try {
    const { token, password } = await request.json();

    if (!token || !password) {
      return Response.json(
        { error: "Token y contraseña son requeridos" },
        { status: 400 },
      );
    }

    if (password.length < 6) {
      return Response.json(
        { error: "La contraseña debe tener al menos 6 caracteres" },
        { status: 400 },
      );
    }

    // Find valid, unexpired, unused token
    const tokens = await sql`
      SELECT prt.*, au.id AS user_id, au.email
      FROM password_reset_tokens prt
      JOIN auth_users au ON prt.user_id = au.id
      WHERE prt.token = ${token}
        AND prt.used = false
        AND prt.expires_at > NOW()
    `;

    if (tokens.length === 0) {
      return Response.json(
        { error: "El enlace es inválido o ya expiró. Solicita uno nuevo." },
        { status: 400 },
      );
    }

    const resetToken = tokens[0];

    // Hash the new password with argon2
    const hashedPassword = await argon2.hash(password);

    // Update password and mark token as used atomically
    await sql.transaction([
      sql`
        UPDATE auth_accounts
        SET password = ${hashedPassword}
        WHERE "userId" = ${resetToken.user_id} AND type = 'credentials'
      `,
      sql`
        UPDATE password_reset_tokens
        SET used = true
        WHERE token = ${token}
      `,
    ]);

    console.log(`✅ Password reset for user ${resetToken.email}`);
    return Response.json({ success: true });
  } catch (error) {
    console.error("❌ Reset password error:", error.message);
    return Response.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
