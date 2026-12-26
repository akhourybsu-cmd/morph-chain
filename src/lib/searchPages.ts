export const origin = "https://morphchaingame.com";
type Page = { title: string; summary: string; heading: string; art?: string; private?: boolean };
export const pages: Record<string, Page> = {
  "/": {
    title: "Morph Games – Free Daily Word Puzzles",
    heading: "Free daily word puzzles",
    summary:
      "Play Morph Chain and Morph Grid free in your browser. Try daily word ladders, a color-changing word search and picture clues in Morph Chain Kids. No signup needed.",
  },
  "/chain": {
    title: "Morph Chain – Free Daily Word Ladder Game",
    heading: "Morph Chain",
    summary:
      "Turn the start word into the goal one letter at a time. Try the four-letter daily word ladder, five-letter bonus and Hard mode. Can you find the shortest route?",
    art: "chain",
  },
  "/kids": {
    title: "Morph Chain Kids – Free Picture Word Ladders",
    heading: "Morph Chain Kids",
    summary:
      "Solve three-letter word ladders with pictures and riddles. Try a daily puzzle or free play, get hints and collect animal stickers. No timer or sign-in.",
    art: "chain",
  },
  "/grid": {
    title: "Morph Grid – Daily Color-Changing Word Search",
    heading: "Morph Grid",
    summary:
      "Trace words across a changing 5×5 letter grid. You have 15 moves to build layers of color, trigger lightning and score 135 points for Platinum.",
    art: "grid",
  },
  "/how-to-play": {
    title: "How to Play Word Ladders and Morph Grid | Morph Games",
    heading: "How to play",
    summary:
      "Learn the rules with a step-by-step word ladder and a playable grid example. Try Double Swap, Hard mode and color bonuses before playing today's puzzles.",
  },
  "/strategy": {
    title: "Word Ladder Strategies and Morph Grid Tips | Morph Games",
    heading: "Word game strategies",
    summary:
      "Learn to work backward from a goal word, spot a useful detour and turn a short word into a layer bonus in Morph Grid.",
  },
  "/archive": {
    title: "Daily Word Puzzle Archive | Morph Games",
    heading: "Puzzle archive",
    summary:
      "Pick a past date to play both word ladders and the 15-move word grid for free. Archive games leave daily scores and streaks alone.",
  },
  "/share": {
    title: "Daily Word Challenge to Share | Morph Games",
    heading: "Challenge a friend",
    summary:
      "Send today's word ladder or a 5×5 letter challenge to friends. Save a spoiler-free puzzle card to post in your group chat or story.",
  },
  "/support": {
    title: "Help and Support | Morph Games",
    heading: "Help and support",
    summary: "Get help with daily puzzles, hints, scores, account sync, achievements and device settings.",
  },
  "/privacy": {
    title: "Privacy Policy | Morph Games",
    heading: "Privacy policy",
    summary: "How Morph Games handles device saves, optional accounts, private groups and sharing.",
  },
  "/friends": {
    title: "Friend Leaderboards | Morph Games",
    heading: "Friend leaderboards",
    summary: "Join a private group by invitation.",
    private: true,
  },
  "/week": {
    title: "My Week | Morph Games",
    heading: "My week",
    summary: "Your last seven days of daily puzzles.",
    private: true,
  },
  "/admin": {
    title: "Admin Console | Morph Games",
    heading: "Admin console",
    summary: "Gameplay numbers for the Morph Games team.",
    private: true,
  },
};

// Use the same path before account startup as after static URL normalization.
export const pagePath = (pathname: string) =>
  pathname.toLowerCase().replace(/(?:\/index)?\.html$/, "").replace(/\/+$/, "") || "/";

export const navigation = [
  ["/", "Daily games"],
  ["/chain", "Morph Chain"],
  ["/grid", "Morph Grid"],
  ["/kids", "Morph Chain Kids"],
  ["/how-to-play", "How to play"],
  ["/strategy", "Strategy"],
  ["/archive", "Archive"],
  ["/share", "Share a puzzle"],
  ["/support", "Support"],
  ["/privacy", "Privacy"],
];

export function metadata(path: string) {
  const page = pages[path] ?? pages["/"];
  const url = origin + path;
  const image = origin + "/preview-" + (page.art ?? "games") + ".png";
  const tags: Record<string, string> = {
    description: page.summary,
    robots: page.private || !pages[path] ? "noindex,follow" : "index,follow,max-image-preview:large",
    "og:type": "website",
    "og:site_name": "Morph Games",
    "og:title": page.title,
    "og:description": page.summary,
    "og:url": url,
    "og:image": image,
    "og:image:width": "1200",
    "og:image:height": "630",
    "og:image:alt": page.heading + " · Morph Games",
    "twitter:card": "summary_large_image",
    "twitter:title": page.title,
    "twitter:description": page.summary,
    "twitter:image": image,
  };
  const base = {
    "@context": "https://schema.org",
    name: page.heading,
    url,
    description: page.summary,
    image,
    inLanguage: "en",
    isAccessibleForFree: true,
  };
  const schema = page.art
    ? {
        ...base,
        "@type": "VideoGame",
        gamePlatform: "Web browser",
        genre: "Word puzzle",
        playMode: "https://schema.org/SinglePlayer",
        publisher: { "@type": "Organization", name: "Morph Games", url: origin + "/" },
      }
    : path === "/"
      ? { ...base, "@type": "WebSite", name: "Morph Games" }
      : { ...base, "@type": "WebPage" };
  return { url, tags, title: page.title, schema };
}
