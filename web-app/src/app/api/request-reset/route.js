import sql from "@/app/api/utils/sql";
import { sendEmail } from "@/app/api/utils/send-email";
import crypto from "crypto";
import { internalError } from "@/app/api/utils/require-auth";

export async function POST(request) {
  try {
    const { email } = await request.json();

    if (!email) {
      return Response.json({ error: "Email is required" }, { status: 400 });
    }

    const users = await sql`
      SELECT id, email, name FROM auth_users WHERE email = ${email.toLowerCase().trim()}
    `;

    if (users.length === 0) {
      // Don't reveal if email exists — but still return success
      return Response.json({ success: true });
    }

    const user = users[0];

    // Generate secure token
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // Invalidate previous tokens
    await sql`
      UPDATE password_reset_tokens SET used = true
      WHERE user_id = ${user.id} AND used = false
    `;

    // Store new token
    await sql`
      INSERT INTO password_reset_tokens (token, user_id, expires_at)
      VALUES (${token}, ${user.id}, ${expiresAt.toISOString()})
    `;

    const resetUrl = `${process.env.NEXT_PUBLIC_CREATE_APP_URL}/account/reset-password?token=${token}`;

    // Try to send email — but don't fail if Resend isn't configured yet
    let emailSent = false;
    try {
      await sendEmail({
        to: user.email,
        from: "onboarding@resend.dev",
        subject: "Restablecer contraseña — IA Memory",
        html: `
          <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; background: #111; color: #fff; border-radius: 12px; padding: 40px;">
            <h2 style="margin: 0 0 8px; font-size: 22px;">Restablecer contraseña</h2>
            <p style="color: #aaa; margin: 0 0 32px; font-size: 15px;">
              Hola${user.name ? ` ${user.name}` : ""}, recibimos una solicitud para restablecer tu contraseña.
            </p>
            <a href="${resetUrl}" style="display: inline-block; background: #6366f1; color: #fff; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: bold; font-size: 15px;">
              Restablecer contraseña
            </a>
            <p style="color: #555; font-size: 13px; margin-top: 32px;">
              Este enlace expira en 1 hora.
            </p>
          </div>
        `,
        text: `Restablece tu contraseña: ${resetUrl}`,
      });
      emailSent = true;
      console.log(`✅ Reset email sent to ${user.email}`);
    } catch (emailError) {
      // Resend not configured — continue anyway, return URL directly
      console.warn(
        "⚠️ Email not sent (Resend not configured):",
        emailError.message,
      );
    }

    // Never return the reset URL to the caller: this endpoint is public, so
    // echoing the token back hands account takeover to anyone who asks.
    // Fail closed when delivery fails instead of relaxing the control.
    if (!emailSent) {
      if (process.env.NODE_ENV !== "production") {
        console.warn(`[dev] Reset URL for ${user.email}: ${resetUrl}`);
      }
      return Response.json(
        { error: "No pudimos enviar el correo. Intenta más tarde." },
        { status: 503 },
      );
    }

    return Response.json({ success: true });
  } catch (error) {
    return internalError(error, "request-reset");
  }
}
