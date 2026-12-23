import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { metadata } from "@/lib/searchPages";
export function PageMeta() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    const path = pathname.replace(/\/$/, "") || "/";
    const { title, url, tags, schema } = metadata(path);
    document.title = title;
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", url);
    for (const [name, value] of Object.entries(tags)) {
      document
        .querySelector("meta[" + (name.startsWith("og:") ? "property" : "name") + '="' + name + '"]')
        ?.setAttribute("content", value);
    }
    const structured = document.getElementById("morph-schema");
    if (structured) structured.textContent = JSON.stringify(schema);
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
