export const publicSite = "https://morph-games.lovable.app";
export const supportIssues = "https://github.com/akhourybsu-cmd/morph-chain/issues";

export function shareUrl(game: "chain" | "grid", length?: number) {
  return publicSite + "/" + game + (game === "chain" && length === 5 ? "?length=5" : "");
}
