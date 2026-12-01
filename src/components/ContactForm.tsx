"use client";

import { useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/language-context";
import styles from "@/app/contact/page.module.css";

export default function ContactForm() {
  const { t } = useLanguage();
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending) return;
    const data = new FormData(e.currentTarget);
    setSending(true);
    setError("");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("nom"),
          company: data.get("societe"),
          email: data.get("email"),
          phone: data.get("tel"),
          message: data.get("message"),
          website: data.get("website"),
        }),
      });
      if (!res.ok) {
        setError(
          res.status === 429
            ? t(
                "Trop de tentatives. Merci de réessayer un peu plus tard.",
                "Too many attempts. Please try again later.",
              )
            : t(
                "L'envoi a échoué. Réessayez ou écrivez-nous directement par email.",
                "Sending failed. Please try again or email us directly.",
              ),
        );
        return;
      }
      setSent(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError(
        t(
          "L'envoi a échoué. Vérifiez votre connexion et réessayez.",
          "Sending failed. Check your connection and try again.",
        ),
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div id="form">
      <div className={styles.eyebrow}>{t("— Écrivez-nous", "— Send us a message")}</div>
      <h1 className={styles.title}>{t("Parlez-nous de votre projet.", "Tell us about your project.")}</h1>
      <p className={styles.intro}>
        {t(
          "Une équipe dédiée à vos projets de maille, du premier croquis jusqu'à la production finie — basée à Antananarivo, Madagascar.",
          "A team dedicated to your knitwear projects, from first sketch to finished production — based in Antananarivo, Madagascar.",
        )}
      </p>

      {sent ? (
        <div className={styles.sentCard}>
          <div className={styles.sentEyebrow}>{t("Message envoyé", "Message sent")}</div>
          <div className={styles.sentTitle}>
            {t("Merci — nous revenons vers vous sous 24h.", "Thank you — we'll get back to you within 24h.")}
          </div>
          <p className={styles.sentText}>
            {t(
              "Notre équipe étudie attentivement chaque demande afin de vous apporter la proposition la plus adaptée.",
              "Our team carefully reviews every request to provide the most suitable proposal.",
            )}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={styles.form}>
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className={styles.honeypot}
          />
          <div className={styles.formRow}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>{t("Nom complet", "Full name")}</span>
              <input
                className={styles.input}
                type="text"
                name="nom"
                required
                placeholder="Jeanne Dupont"
              />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>{t("Société", "Company")}</span>
              <input
                className={styles.input}
                type="text"
                name="societe"
                placeholder={t("Maison de mode", "Fashion house")}
              />
            </label>
          </div>
          <div className={styles.formRow}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Email</span>
              <input
                className={styles.input}
                type="email"
                name="email"
                required
                placeholder="jeanne@maison.com"
              />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>{t("Téléphone", "Phone")}</span>
              <input
                className={styles.input}
                type="tel"
                name="tel"
                placeholder="+33 6 00 00 00 00"
              />
            </label>
          </div>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>{t("Votre projet", "Your project")}</span>
            <textarea
              className={styles.input}
              name="message"
              required
              rows={5}
              placeholder={t(
                "Type de maille, jauges, volumes, délais souhaités…",
                "Knit type, gauges, volumes, desired lead times…",
              )}
            />
          </label>
          <p className={styles.privacyNotice}>
            {t(
              "Vos informations servent uniquement à traiter votre demande. Elles nous sont transmises par email et enregistrées dans notre espace d'administration sécurisé, puis effacées 3 ans au plus après notre dernier échange. Pour en savoir plus et exercer vos droits, consultez notre ",
              "Your information is used solely to handle your request. It is sent to us by email and stored in our secure administration area, then deleted at most 3 years after our last exchange. To learn more and exercise your rights, see our ",
            )}
            <Link href="/confidentialite">
              {t("politique de confidentialité", "privacy policy")}
            </Link>
            .
          </p>
          {error && (
            <p role="alert" className={styles.formError}>
              {error}
            </p>
          )}
          <button type="submit" className={styles.submitButton} disabled={sending}>
            {sending ? t("Envoi…", "Sending…") : t("Envoyer", "Send")}
          </button>
        </form>
      )}
    </div>
  );
}
