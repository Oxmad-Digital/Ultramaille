// Envoi des emails transactionnels via Plunk (https://docs.useplunk.com).
// API HTTP directe : pas de SDK officiel, un simple fetch suffit.

import { recordEmailSent } from "@/lib/usage";

const PLUNK_API_URL = (process.env.PLUNK_API_URL || "https://next-api.useplunk.com").replace(/\/+$/, "");
const FROM_NAME = "Ultramaille";

type SendOptions = {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
};

type PlunkErrorBody = {
  error?: { message?: string; code?: string; errors?: { field?: string; message?: string }[] };
};

async function sendEmail({ to, subject, html, replyTo }: SendOptions) {
  const apiKey = process.env.PLUNK_SECRET_KEY;
  if (!apiKey) {
    throw new Error("PLUNK_SECRET_KEY manquant dans les variables d'environnement");
  }
  const fromEmail = process.env.PLUNK_FROM_EMAIL;
  if (!fromEmail) {
    throw new Error("PLUNK_FROM_EMAIL manquant dans les variables d'environnement");
  }

  const res = await fetch(`${PLUNK_API_URL}/v1/send`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      to,
      from: { name: FROM_NAME, email: fromEmail },
      subject,
      body: html,
      ...(replyTo ? { reply: replyTo } : {}),
      // Emails purement transactionnels : ne pas abonner le destinataire aux campagnes.
      subscribed: false,
    }),
  });

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const data = (await res.json()) as PlunkErrorBody;
      const fields = data.error?.errors?.map((e) => `${e.field}: ${e.message}`).join(", ");
      detail = [data.error?.code, data.error?.message, fields].filter(Boolean).join(" — ") || detail;
    } catch {
      // Corps non JSON : on garde le code HTTP.
    }
    throw new Error(`Plunk : ${detail}`);
  }

  // Compteur mensuel lu par l'ERP Oxmad : un échec ici ne doit pas faire échouer l'envoi.
  await recordEmailSent().catch((err) => console.error("[usage] compteur e-mails", err));
}

export async function sendPasswordResetEmail(to: string, resetUrl: string) {
  await sendEmail({
    to,
    subject: "Réinitialisation du mot de passe admin",
    html: `
      <p>Une demande de réinitialisation du mot de passe admin a été effectuée.</p>
      <p><a href="${resetUrl}">Cliquez ici pour choisir un nouveau mot de passe</a></p>
      <p>Ce lien expire dans 1 heure. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>
    `,
  });
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type ContactMessage = {
  name: string;
  company: string;
  email: string;
  phone: string;
  message: string;
};

export async function sendContactEmail(to: string, contact: ContactMessage) {
  const row = (label: string, value: string) =>
    value ? `<p><strong>${label} :</strong> ${escapeHtml(value)}</p>` : "";

  await sendEmail({
    to,
    replyTo: contact.email,
    // L'API Plunk refuse les retours à la ligne dans le sujet.
    subject: `Nouveau message via le site — ${contact.name.replace(/[\r\n]+/g, " ")}`,
    html: `
      ${row("Nom", contact.name)}
      ${row("Société", contact.company)}
      ${row("Email", contact.email)}
      ${row("Téléphone", contact.phone)}
      <p><strong>Message :</strong></p>
      <p style="white-space: pre-wrap">${escapeHtml(contact.message)}</p>
    `,
  });
}

export async function sendInvitationEmail(to: string, inviteUrl: string, role: "admin" | "member") {
  const roleLabel = role === "admin" ? "administrateur" : "membre";

  await sendEmail({
    to,
    subject: "Invitation à rejoindre l'administration Ultramaille",
    html: `
      <p>Vous avez été invité(e) à rejoindre l'administration Ultramaille en tant que <strong>${roleLabel}</strong>.</p>
      <p><a href="${inviteUrl}">Cliquez ici pour choisir votre mot de passe et activer votre compte</a></p>
      <p>Ce lien expire dans 7 jours. Si vous ne vous attendiez pas à cette invitation, ignorez cet email.</p>
    `,
  });
}
