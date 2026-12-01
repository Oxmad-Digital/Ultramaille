This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
# Ultramaille

## Suivi de consommation (ERP Oxmad Digital)

L'ERP de l'agence relève chaque nuit `GET https://www.ultramaille.com/api/oxmad/usage?month=AAAA-MM` (en-tête `Authorization: Bearer $OXMAD_USAGE_TOKEN`) et reçoit `{ month, visits, emails }` :

- **visits** : visiteurs uniques par jour, additionnés sur le mois, même définition que la page Statistiques de l'admin (instantané nocturne + tampon Redis, la base Neon n'est pas réveillée). Jours en UTC, car le hash visiteur change à chaque jour UTC.
- **emails** : e-mails acceptés par Plunk dans le mois (UTC), comptés dans Redis (`usage:emails:AAAA-MM`, conservé 400 jours) après chaque envoi réussi. Aucun destinataire n'est stocké.

La route répond même en maintenance. Mise en place : ERP → fiche du projet → **Type et quotas** → « Route d'usage du site » (`https://www.ultramaille.com/api/oxmad/usage`, avec le `www`), puis **Copier le jeton du site** et le coller dans `OXMAD_USAGE_TOKEN` sur Vercel (production).
