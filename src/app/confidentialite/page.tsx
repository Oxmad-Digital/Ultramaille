import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import StatsOptOut from "@/components/StatsOptOut";
import T from "@/components/T";
import styles from "../mentions-legales/page.module.css";

export const metadata: Metadata = {
  title: "Politique de confidentialité — Ultramaille",
  description:
    "Données personnelles traitées par le site Ultramaille : formulaire de contact, mesure d'audience sans cookie, prestataires, durées de conservation et droits.",
  alternates: { canonical: "/confidentialite" },
};

const EMAIL = "contact@ultramaille.com";

export default function ConfidentialitePage() {
  return (
    <div className={styles.page}>
      <Header />

      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.eyebrow}>
            <T fr="— Données personnelles" en="— Personal data" />
          </div>
          <h1 className={styles.title}>
            <T fr="Politique de confidentialité" en="Privacy policy" />
          </h1>
        </div>
      </section>

      <section className={styles.content}>
        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <T fr="Responsable du traitement" en="Data controller" />
          </h2>
          <p>
            <T
              fr="Les données personnelles collectées sur ce site sont traitées par ULTRAMAILLE S.A, Lot II G 55 ter NBA Ambatomaro, BP 3298, Antananarivo (101), Madagascar. Pour toute question relative à vos données : "
              en="Personal data collected on this site is processed by ULTRAMAILLE S.A, Lot II G 55 ter NBA Ambatomaro, BP 3298, Antananarivo (101), Madagascar. For any question about your data: "
            />
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
          </p>
          <p>
            <T
              fr="Le site collecte le minimum de données nécessaire. Il ne dépose aucun cookie publicitaire ni de mesure d'audience, et n'utilise aucun outil de suivi tiers (Google Analytics, pixels de réseaux sociaux…)."
              en="The site collects the minimum data necessary. It sets no advertising or analytics cookies and uses no third-party tracking tools (Google Analytics, social media pixels, etc.)."
            />
          </p>
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <T fr="Formulaire de contact" en="Contact form" />
          </h2>
          <ul>
            <li>
              <T
                fr="Données : nom, société, adresse email, téléphone (facultatif) et contenu de votre message."
                en="Data: name, company, email address, phone number (optional) and the content of your message."
              />
            </li>
            <li>
              <T
                fr="Finalité : répondre à votre demande et, le cas échéant, assurer le suivi de la relation commerciale qui en découle."
                en="Purpose: to respond to your request and, where applicable, follow up on the resulting business relationship."
              />
            </li>
            <li>
              <T
                fr="Base légale : mesures précontractuelles prises à votre demande et intérêt légitime d'ULTRAMAILLE S.A à répondre aux sollicitations qu'elle reçoit."
                en="Legal basis: pre-contractual steps taken at your request and ULTRAMAILLE S.A's legitimate interest in responding to the enquiries it receives."
              />
            </li>
            <li>
              <T
                fr="Accès : votre message nous est transmis par email et enregistré dans la base de données du site, où il n'est consultable que par les membres habilités de l'équipe, depuis un espace d'administration protégé par mot de passe."
                en="Access: your message is sent to us by email and stored in the website's database, where it can only be viewed by authorised team members through a password-protected administration area."
              />
            </li>
            <li>
              <T
                fr="Conservation : 3 ans au plus après notre dernier échange, puis suppression automatique de la base du site ; il en va de même pour la copie reçue dans notre messagerie. Ce délai peut être prolongé si une relation commerciale s'ensuit. Vous pouvez demander l'effacement de votre message à tout moment."
                en="Retention: at most 3 years after our last exchange, after which it is automatically deleted from the website's database; the same applies to the copy received in our mailbox. This period may be extended if a business relationship follows. You can ask for your message to be deleted at any time."
              />
            </li>
          </ul>
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <T fr="Mesure d'audience" en="Audience measurement" />
          </h2>
          <p>
            <T
              fr="Pour connaître la fréquentation du site, nous comptons les pages vues avec un outil développé en interne, sans cookie et sans partage avec un tiers. Pour chaque page vue, nous enregistrons : la page consultée, le site d'où vous venez (son nom de domaine uniquement), le type d'appareil, le pays (déduit de votre adresse IP, qui n'est pas conservée) et le temps passé sur la page."
              en="To understand how the site is used, we count page views with an in-house tool, without cookies and without sharing data with any third party. For each page view we record: the page viewed, the site you came from (domain name only), the device type, the country (derived from your IP address, which is not stored) and the time spent on the page."
            />
          </p>
          <p>
            <T
              fr="Pour compter les visiteurs uniques, un identifiant est calculé à partir de votre adresse IP, de votre navigateur et d'une valeur aléatoire renouvelée chaque jour puis détruite. Cet identifiant change donc chaque jour et ne permet ni de vous suivre d'un jour à l'autre, ni de retrouver votre adresse IP."
              en="To count unique visitors, an identifier is computed from your IP address, your browser and a random value that is renewed every day and then destroyed. This identifier therefore changes daily and can neither track you from one day to the next nor reveal your IP address."
            />
          </p>
          <p>
            <T
              fr="Base légale : intérêt légitime d'ULTRAMAILLE S.A à mesurer l'audience de son site. Conservation : 25 mois, puis suppression automatique."
              en="Legal basis: ULTRAMAILLE S.A's legitimate interest in measuring its site's audience. Retention: 25 months, then automatic deletion."
            />
          </p>
          <p>
            <T
              fr="Vous pouvez vous y opposer à tout moment avec le bouton ci-dessous (votre choix est enregistré dans votre navigateur). Les visites des navigateurs envoyant le signal Global Privacy Control ne sont jamais comptabilisées."
              en="You can object at any time using the button below (your choice is saved in your browser). Visits from browsers sending the Global Privacy Control signal are never counted."
            />
          </p>
          <StatsOptOut />
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <T fr="Sécurité du site" en="Site security" />
          </h2>
          <p>
            <T
              fr="Pour protéger le site contre les abus (envois massifs de messages, tentatives de connexion à l'espace d'administration), votre adresse IP est utilisée par des compteurs temporaires, effacés à l'expiration de leur fenêtre de contrôle (une heure au plus). Notre hébergeur conserve par ailleurs des journaux techniques de connexion pour une durée limitée. Base légale : intérêt légitime à assurer la sécurité du site."
              en="To protect the site against abuse (mass message sending, login attempts on the administration area), your IP address is used by temporary counters, which are deleted when their control window expires (one hour at most). Our host also keeps technical connection logs for a limited period. Legal basis: legitimate interest in keeping the site secure."
            />
          </p>
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <T fr="Contenus tiers" en="Third-party content" />
          </h2>
          <p>
            <T
              fr="Certaines pages proposent des contenus hébergés par des tiers. Ils ne sont chargés que si vous cliquez dessus : avant ce clic, aucune donnée ne leur est transmise."
              en="Some pages offer content hosted by third parties. It only loads if you click on it: before that click, no data is sent to them."
            />
          </p>
          <ul>
            <li>
              <T
                fr="Vidéos des articles du blog : YouTube (Google Ireland Ltd / Google LLC), en mode « confidentialité renforcée ». Une fois la vidéo lancée, YouTube peut déposer des traceurs selon sa propre politique de confidentialité."
                en="Videos in blog articles: YouTube (Google Ireland Ltd / Google LLC), in privacy-enhanced mode. Once the video is played, YouTube may set trackers under its own privacy policy."
              />
            </li>
            <li>
              <T
                fr="Carte de la page Contact : OpenStreetMap Foundation (Royaume-Uni), qui reçoit votre adresse IP pour afficher la carte."
                en="Map on the Contact page: OpenStreetMap Foundation (United Kingdom), which receives your IP address to display the map."
              />
            </li>
          </ul>
          <p>
            <T
              fr="Les liens vers nos réseaux sociaux (Facebook, Instagram, LinkedIn, YouTube) sont de simples liens : aucune donnée n'est transmise à ces plateformes tant que vous ne les suivez pas."
              en="Links to our social media pages (Facebook, Instagram, LinkedIn, YouTube) are plain links: no data is sent to these platforms unless you follow them."
            />
          </p>
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <T fr="Cookies et stockage local" en="Cookies and local storage" />
          </h2>
          <p>
            <T
              fr="La partie publique du site ne dépose aucun cookie. Seul l'espace d'administration, réservé à l'équipe d'Ultramaille, utilise un cookie de session indispensable à la connexion. Si vous vous opposez à la mesure d'audience, ce choix est mémorisé dans le stockage local de votre navigateur. Ces usages, strictement nécessaires, ne requièrent pas de consentement."
              en="The public part of the site sets no cookies. Only the administration area, reserved for the Ultramaille team, uses a session cookie required for login. If you object to audience measurement, this choice is saved in your browser's local storage. These strictly necessary uses do not require consent."
            />
          </p>
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <T fr="Destinataires et prestataires" en="Recipients and service providers" />
          </h2>
          <p>
            <T
              fr="Vos données sont destinées exclusivement aux équipes habilitées d'ULTRAMAILLE S.A. Elles ne sont jamais vendues ni cédées. Pour faire fonctionner le site, nous faisons appel aux prestataires techniques suivants, qui agissent sur nos instructions :"
              en="Your data is intended exclusively for authorised ULTRAMAILLE S.A staff. It is never sold or transferred. To run the site, we use the following technical providers, who act on our instructions:"
            />
          </p>
          <ul>
            <li>
              <T fr="Vercel Inc. (États-Unis) — hébergement du site ;" en="Vercel Inc. (United States) — website hosting;" />
            </li>
            <li>
              <T fr="Plunk (Union européenne) — acheminement des emails du formulaire de contact ;" en="Plunk (European Union) — delivery of contact form emails;" />
            </li>
            <li>
              <T fr="Neon — base de données du site (demandes de contact, statistiques de visite) ;" en="Neon — website database (contact requests, visit statistics);" />
            </li>
            <li>
              <T fr="Upstash — stockage temporaire des statistiques de visite ;" en="Upstash — temporary storage of visit statistics;" />
            </li>
            <li>
              <T fr="Cloudflare Inc. (États-Unis) — stockage des images du site." en="Cloudflare Inc. (United States) — storage of the site's images." />
            </li>
          </ul>
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <T fr="Transferts hors de l'Union européenne" en="Transfers outside the European Union" />
          </h2>
          <p>
            <T
              fr="ULTRAMAILLE S.A est établie à Madagascar et plusieurs de ses prestataires sont situés aux États-Unis. Vos données peuvent donc être traitées hors de l'Union européenne. Les messages que vous nous adressez nous sont transmis à Madagascar, ce transfert étant nécessaire pour répondre à votre demande. Les transferts vers nos prestataires sont encadrés par les garanties prévues par le RGPD (clauses contractuelles types de la Commission européenne ou adhésion au Data Privacy Framework UE–États-Unis)."
              en="ULTRAMAILLE S.A is established in Madagascar and several of its providers are located in the United States. Your data may therefore be processed outside the European Union. Messages you send us are transferred to Madagascar, as this is necessary to respond to your request. Transfers to our providers are covered by the safeguards provided for by the GDPR (European Commission standard contractual clauses or certification under the EU–US Data Privacy Framework)."
            />
          </p>
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <T fr="Vos droits" en="Your rights" />
          </h2>
          <p>
            <T
              fr="Conformément au Règlement général sur la protection des données (RGPD) et à la loi malgache n° 2014-038 sur la protection des données à caractère personnel, vous disposez des droits suivants sur vos données : accès, rectification, effacement, limitation du traitement, opposition et portabilité. Pour les exercer, écrivez-nous à "
              en="Under the General Data Protection Regulation (GDPR) and Malagasy Law No. 2014-038 on the protection of personal data, you have the following rights over your data: access, rectification, erasure, restriction of processing, objection and portability. To exercise them, write to us at "
            />
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            <T
              fr=". Nous vous répondrons dans un délai d'un mois."
              en=". We will respond within one month."
            />
          </p>
          <p>
            <T
              fr="Si vous estimez que vos droits ne sont pas respectés, vous pouvez introduire une réclamation auprès de l'autorité de protection des données de votre pays de résidence ; en France, la CNIL ("
              en="If you believe your rights have not been respected, you may lodge a complaint with the data protection authority of your country of residence; in France, the CNIL ("
            />
            <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">
              www.cnil.fr
            </a>
            ).
          </p>
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <T fr="Mise à jour" en="Updates" />
          </h2>
          <p>
            <T
              fr="Cette politique peut évoluer, notamment en cas de changement de prestataire. Dernière mise à jour : 1er décembre 2026. Voir aussi nos "
              en="This policy may change, in particular if we change providers. Last updated: 1 December 2026. See also our "
            />
            <Link href="/mentions-legales">
              <T fr="mentions légales" en="legal notice" />
            </Link>
            .
          </p>
        </div>
      </section>

      <Footer />
    </div>
  );
}
