import React, { useState } from "react";
import {
  ArrowLeft,
  Mail,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [resetUrl, setResetUrl] = useState(null);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/request-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || "Error al procesar la solicitud");
      setSent(true);
      if (data.resetUrl) setResetUrl(data.resetUrl);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a] px-4">
      <div className="w-full max-w-md space-y-6">
        {/* Back */}
        <a
          href="/account/signin"
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Volver al login
        </a>

        <div className="bg-[#1a1a1a] border border-white/5 rounded-2xl p-8 space-y-6">
          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold text-white">
              ¿Olvidaste tu contraseña?
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              Ingresa tu email y te enviamos un enlace para restablecerla.
            </p>
          </div>

          {sent ? (
            <div className="space-y-4">
              {resetUrl ? (
                <>
                  <div className="flex items-start gap-3 p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-xl">
                    <CheckCircle2 className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-indigo-300">
                        Enlace generado
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        El email no pudo enviarse (Resend no configurado). Haz
                        clic abajo para restablecer tu contraseña ahora:
                      </p>
                    </div>
                  </div>
                  <a
                    href={resetUrl}
                    className="flex items-center justify-center gap-2 w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-all"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Restablecer contraseña ahora
                  </a>
                  <p className="text-xs text-gray-600 text-center">
                    Este enlace expira en 1 hora.
                  </p>
                </>
              ) : (
                <div className="flex items-start gap-3 p-4 bg-green-500/10 border border-green-500/20 rounded-xl">
                  <CheckCircle2 className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-green-300">
                      ¡Correo enviado!
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Si <strong className="text-white">{email}</strong> está
                      registrado, recibirás un enlace en los próximos minutos.
                      Revisa también spam.
                    </p>
                  </div>
                </div>
              )}
              <button
                onClick={() => {
                  setSent(false);
                  setResetUrl(null);
                  setEmail("");
                }}
                className="w-full py-3 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl text-sm font-medium transition-colors"
              >
                Usar otro email
              </button>
            </div>
          ) : (
            /* Form */
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-indigo-400" />
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="angaritarad@gmail.com"
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !email.trim()}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 rounded-xl font-bold text-white transition-all flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="h-4 w-4 rounded-full border-2 border-white border-b-transparent" />{" "}
                    Enviando...
                  </>
                ) : (
                  "Enviar enlace de recuperación"
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
