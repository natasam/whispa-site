import { mkdir, readFile, writeFile } from "node:fs/promises";
import { copy } from "./whispa-copy.mjs";

const template = await readFile(new URL("./whispa.html", import.meta.url), "utf8");
const privacyTemplate = await readFile(new URL("./privacy.html", import.meta.url), "utf8");
const dist = new URL("../dist/", import.meta.url);
const languageCodes = Object.keys(copy);
const siteHome = "https://whispa-app.com/";
const languagePath = (code) => code === "en" ? "" : `${code}/`;
const localeUrl = (code) => new URL(languagePath(code), siteHome).href;
const privacyUrl = "/privacy/";
const playUrl = "https://play.google.com/store/apps/details?id=com.natasam.whispa&utm_source=website&utm_medium=owned&utm_campaign=whispa_offline_demo";

const escape = (text) => text.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
})[character]);

for (const lang of languageCodes) {
  const root = lang === "en" ? "./" : "../";
  const hrefFor = (code) => code === lang ? "./" : code === "en" ? root : `${root}${code}/`;
  const alternates = languageCodes.map((code) =>
    `  <link rel="alternate" hreflang="${code}" href="${localeUrl(code)}">`
  );
  alternates.push(`  <link rel="alternate" hreflang="x-default" href="${siteHome}">`);
  const languageLinks = languageCodes.map((code) => {
    const active = code === lang ? ' aria-current="page"' : "";
    return `            <li><a href="${hrefFor(code)}" hreflang="${code}" lang="${code}"${active}>${escape(copy[code].language)}</a></li>`;
  });
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": `${siteHome}#website`, url: siteHome, name: "Whispa", inLanguage: languageCodes },
      {
        "@type": "MobileApplication",
        "@id": `${siteHome}#app`,
        name: "Whispa: Offline Voice Notes",
        alternateName: "Whispa",
        url: localeUrl(lang),
        description: copy[lang].description,
        inLanguage: lang,
        applicationCategory: "ProductivityApplication",
        operatingSystem: "Android",
        installUrl: "https://play.google.com/store/apps/details?id=com.natasam.whispa",
        sameAs: ["https://play.google.com/store/apps/details?id=com.natasam.whispa"],
        image: `${siteHome}assets/icon.png`,
        screenshot: [`${siteHome}assets/recording.png`, `${siteHome}assets/note.png`],
        author: { "@type": "Person", name: "Natasa Misic" },
      },
    ],
  };
  const markup = {
    alternates: alternates.join("\n"),
    languageLinks: languageLinks.join("\n"),
    structuredData: `  <script type="application/ld+json">${JSON.stringify(structuredData).replace(/</g, "\\u003c")}</script>`,
  };
  const values = {
    ...copy[lang],
    lang,
    root,
    canonical: localeUrl(lang),
    languageCode: lang.toUpperCase(),
    privacyUrl,
    storeUrl: lang === "en" ? playUrl : `${playUrl}&hl=${lang}`,
  };
  const page = template.replace(/{{(\w+)}}/g, (placeholder, key) => {
    if (key in markup) return markup[key];
    if (!(key in values)) throw new Error(`Missing ${placeholder} for ${lang}`);
    return escape(values[key]);
  });

  const directory = new URL(languagePath(lang), dist);
  await mkdir(directory, { recursive: true });
  await writeFile(new URL("index.html", directory), page);
}

const policyDir = new URL("privacy/", dist);
const policyCanonical = new URL(privacyUrl, siteHome).href;
await mkdir(policyDir, { recursive: true });
await writeFile(new URL("index.html", policyDir), privacyTemplate.replace("{{canonical}}", escape(policyCanonical)));

const entries = languageCodes.map(localeUrl).concat(policyCanonical);
const lastmod = new Date().toISOString().slice(0, 10);
await writeFile(new URL("sitemap.xml", dist), [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries.map((url) => `  <url><loc>${escape(url)}</loc><lastmod>${lastmod}</lastmod></url>`),
  "</urlset>",
  "",
].join("\n"));
await writeFile(new URL("robots.txt", dist), `User-agent: *\nDisallow:\n\nSitemap: ${siteHome}sitemap.xml\n`);
