"use client";

import type { MouseEvent, ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { useLanguage } from "@/lib/language-context";
import type { LocalizedText } from "@/lib/blog";
import styles from "@/app/blog/[slug]/page.module.css";

export type PublicArticleDetail = {
  title: LocalizedText;
  excerpt: LocalizedText;
  coverImageUrl: string | null;
  coverImageAlt: string;
  publishedAt: string;
};

// Remplace le bouton d'une vidéo (voir ArticleBody) par le lecteur YouTube, au clic
// seulement : aucune requête vers Google avant ce choix du visiteur.
function loadYoutube(event: MouseEvent<HTMLElement>) {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button.yt-facade");
  const id = button?.dataset.ytId ?? "";
  if (!button || !/^[A-Za-z0-9_-]{11}$/.test(id)) return;
  const params = new URLSearchParams({ autoplay: "1" });
  const start = button.dataset.ytStart;
  if (start && /^\d+$/.test(start)) params.set("start", start);

  const iframe = document.createElement("iframe");
  iframe.src = `https://www.youtube-nocookie.com/embed/${id}?${params}`;
  iframe.className = "yt-frame";
  iframe.title = "YouTube";
  iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  iframe.allowFullscreen = true;
  button.replaceWith(iframe);
}

// `body` est rendu et filtré côté serveur (ArticleBody) : le client ne fait que
// choisir la langue, sans embarquer le parseur Markdown.
export default function BlogArticleClient({
  article,
  body,
}: {
  article: PublicArticleDetail;
  body: Record<"fr" | "en", ReactNode>;
}) {
  const { lang, t } = useLanguage();
  const publishedLabel = article.publishedAt
    ? new Date(article.publishedAt).toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  return (
    <>
      <section className={`${styles.hero} ${article.coverImageUrl ? styles.heroWithCover : ""}`}>
        <Link href="/blog" className={styles.back}>
          <span className={styles.backIcon}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5" />
              <path d="M11 18l-6-6 6-6" />
            </svg>
          </span>
          {t("Retour au blog", "Back to blog")}
        </Link>
        <div className={styles.heroInner}>
          {publishedLabel && <div className={styles.date}>{publishedLabel}</div>}
          <h1 className={styles.title}>{article.title[lang]}</h1>
          {article.excerpt[lang] && <p className={styles.excerpt}>{article.excerpt[lang]}</p>}
        </div>
      </section>

      {article.coverImageUrl && (
        <div className={styles.coverWrap}>
          <Image
            src={article.coverImageUrl}
            alt={article.coverImageAlt || article.title[lang]}
            fill
            priority
            className={styles.cover}
          />
        </div>
      )}

      <article className={styles.content} onClick={loadYoutube}>
        {body[lang]}
      </article>
    </>
  );
}
