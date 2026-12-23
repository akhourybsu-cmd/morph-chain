import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { metadata, pages, navigation } from "../src/lib/searchPages";

const escape = (s: string) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
function render(html: string, path: string) {
  const { tags, title, schema, url } = metadata(path);
  const head = [
    "<title>" + escape(title) + "</title>",
    '<link rel="canonical" href="' + url + '">',
    ...Object.entries(tags).map(
      ([name, value]) =>
        "<meta " +
        (name.startsWith("og:") ? "property" : "name") +
        '="' +
        name +
        '" content="' +
        escape(value) +
        '">',
    ),
    '<script type="application/ld+json" id="morph-schema">' +
      JSON.stringify(schema).replaceAll("<", "\\u003c") +
      "</script>",
  ].join("\n    ");
  const nav = navigation.map(([href, label]) => '<a href="' + href + '">' + label + "</a>").join(" · ");
  const intro =
    '<main class="launch-copy"><h1>' +
    pages[path].heading +
    "</h1><p>" +
    escape(tags.description) +
    "</p><nav>" +
    nav +
    "</nav><noscript>Turn on JavaScript to play.</noscript></main>";
  return html
    .replace("<!--search-head-->", head)
    .replace('<div id="root"></div>', '<div id="root">' + intro + "</div>");
}

export function searchPages(): Plugin {
  return {
    name: "morph-pages",
    enforce: "post",
    transformIndexHtml(html, context) {
      return context.server ? render(html, pages[context.path] ? context.path : "/") : html;
    },
    writeBundle(options) {
      const dir = resolve(options.dir ?? "dist");
      const template = readFileSync(resolve(dir, "index.html"), "utf-8");
      if (!template.includes("<!--search-head-->")) throw Error("Missing search metadata slot");
      for (const path of Object.keys(pages)) {
        const folder = resolve(dir, path.slice(1));
        mkdirSync(folder, { recursive: true });
        // Static servers resolve /chain and /chain/ differently. Both must
        // return the same metadata before JavaScript runs.
        const html = render(template, path);
        writeFileSync(resolve(folder, "index.html"), html);
        if (path !== "/") writeFileSync(resolve(dir, path.slice(1) + ".html"), html);
      }
      const urls = Object.keys(pages)
        .filter((path) => !pages[path].private)
        .map((path) => "<url><loc>https://morphchaingame.com" + path + "</loc></url>");
      writeFileSync(
        resolve(dir, "sitemap.xml"),
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          urls.join("\n") +
          "\n</urlset>\n",
      );
    },
  };
}
