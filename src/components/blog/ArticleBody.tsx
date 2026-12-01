import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import sanitizeHtml from "sanitize-html";

// Le contenu vient de l'éditeur admin (HTML Tiptap) ou d'anciens articles en
// Markdown. Dans les deux cas il est filtré ici, côté serveur, avant d'être
// rendu : un compte "member" ne doit pas pouvoir injecter de script dans
// une page vue par un admin.

const COLOR_STYLE = [
  /^#[0-9a-f]{3,8}$/i,
  /^rgba?\(\s*[\d.]+%?\s*(,\s*[\d.]+%?\s*){2,3}\)$/i,
  /^hsla?\(\s*[\d.]+(deg)?\s*(,\s*[\d.]+%?\s*){2,3}\)$/i,
];
const SIZE_STYLE = [/^\d+(\.\d+)?(px|%)$/];

// Vidéos YouTube : aucune iframe n'est servie telle quelle, pour que Google ne reçoive
// rien tant que le visiteur n'a pas cliqué. Chaque iframe devient un bouton (avec
// l'identifiant de la vidéo) que BlogArticleClient remplace au clic par le lecteur
// youtube-nocookie. Toute autre iframe est supprimée.
const YOUTUBE_HOSTS = new Set([
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
  "www.youtube.com",
  "youtube.com",
]);
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

function youtubeEmbed(src: string | undefined) {
  if (!src) return null;
  try {
    const url = new URL(src);
    const [, kind, id] = url.pathname.split("/");
    if (!YOUTUBE_HOSTS.has(url.hostname) || kind !== "embed" || !YOUTUBE_ID.test(id ?? "")) return null;
    const start = url.searchParams.get("start");
    return { id, start: start && /^\d+$/.test(start) ? start : "" };
  } catch {
    return null;
  }
}

const FACADE_LABEL = {
  fr: "Lire la vidéo — elle sera chargée depuis YouTube (Google)",
  en: "Play the video — it will be loaded from YouTube (Google)",
};

function htmlOptions(lang: "fr" | "en"): sanitizeHtml.IOptions {
  return {
    ...HTML_OPTIONS,
    transformTags: {
      ...HTML_OPTIONS.transformTags,
      iframe: (_tagName, attribs) => {
        const video = youtubeEmbed(attribs.src);
        if (!video) return { tagName: "span", attribs: {} };
        return {
          tagName: "button",
          attribs: {
            type: "button",
            class: "yt-facade",
            "data-yt-id": video.id,
            ...(video.start ? { "data-yt-start": video.start } : {}),
          },
          text: FACADE_LABEL[lang],
        };
      },
    },
  };
}

const HTML_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
    "strong", "b", "em", "i", "u", "s", "del", "sub", "sup", "code", "pre", "blockquote",
    "ul", "ol", "li", "a", "img", "mark", "span", "div", "figure", "figcaption",
    "table", "colgroup", "col", "thead", "tbody", "tfoot", "tr", "th", "td",
    "button",
  ],
  allowedAttributes: {
    a: ["href", "target", "rel", "title"],
    img: ["src", "alt", "title", "width", "height"],
    span: ["style"],
    mark: ["style", "data-color"],
    div: ["class", "data-youtube-video"],
    code: ["class"],
    table: ["style"],
    col: ["style", "span"],
    th: ["colspan", "rowspan", "data-colwidth"],
    td: ["colspan", "rowspan", "data-colwidth"],
    button: ["type", "class", "data-yt-id", "data-yt-start"],
  },
  allowedClasses: {
    div: ["video-embed", "tableWrapper"],
    button: ["yt-facade"],
    code: ["language-*"],
  },
  allowedStyles: {
    span: { color: COLOR_STYLE },
    mark: { "background-color": COLOR_STYLE },
    table: { width: SIZE_STYLE, "min-width": SIZE_STYLE },
    col: { width: SIZE_STYLE, "min-width": SIZE_STYLE },
  },
  allowedSchemes: ["https", "http", "mailto", "tel"],
  allowedSchemesByTag: { img: ["https"] },
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: attribs.target === "_blank" ? { ...attribs, rel: "noopener noreferrer" } : attribs,
    }),
  },
};

export default function ArticleBody({ content, lang }: { content: string; lang: "fr" | "en" }) {
  if (/^\s*</.test(content)) {
    return <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(content, htmlOptions(lang)) }} />;
  }

  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitize]}>
      {content}
    </ReactMarkdown>
  );
}
