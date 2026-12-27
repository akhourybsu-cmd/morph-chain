import { Link } from "react-router-dom";
import { ArrowLeft, ExternalLink, ShieldCheck } from "lucide-react";
import { supportIssues } from "@/lib/links";

export default function Help({ privacy = false }: { privacy?: boolean }) {
  const title = privacy ? "Privacy policy" : "Help & support";
  return <main className="help-page chain">
    <Link to="/" className="back-games"><ArrowLeft /> Games</Link>
    <h1>{title}</h1>
    {privacy ? <>
      <p>Effective December 26, 2026 · Morph Games</p>
      <h2>Playing and saving</h2>
      <p>Morph Chain and Morph Grid work without an account. As a guest, your moves, words, hints, scores, streaks and badges are saved in this browser. Settings, practice and replays stay on this device.</p>
      <p>You can create an account with an email and password. Supabase handles sign-in and stores your account and daily progress. Saved progress includes dates, moves, words, hints, timestamps, scores, stats and badges so you can resume on other devices. Your browser stores a session and a local copy of your progress. We don’t use puzzle history for advertising.</p>
      <p>When creating an account you can choose to copy existing guest progress. Signing in to an existing account keeps guest records separate. Sign out before sharing your device.</p>
      <h2>Morph Chain Kids</h2>
      <p>Kids puzzles and stickers stay in this browser and are shared by everyone using it. Kids mode doesn’t open a player account, sync progress, or send play records or visit counts to our game reports. Going back to the main site returns to the regular games and any signed-in account.</p>
      <h2>Website and external services</h2>
      <p>When you load the website, our hosting provider, Lovable, receives web requests that can include your IP address, browser details and the pages requested.</p>
      <p>To see which links help players find a game, we count visits, daily starts and finishes, shares, card exports and return visits by day, board and source category. Our counters store totals without names, account IDs, puzzle answers or full referral URLs. Browser date markers help avoid double counting.</p>
      <p>To learn how the games are played, we also keep a record of each regular Chain or Grid board that is opened: the game, mode and puzzle date, number of moves, undos, hints and rejected words, the result, time taken, whether it was a phone, tablet or computer, and whether you were signed in. It never includes your name, account ID, the words you played or an identifier for you or your device. To tell new players from returning ones, your browser remembers the first and last days you played and adds those dates to the record. Only Morph Games administrators can see these records. Do Not Track and Global Privacy Control turn off both the counters and these records.</p>
      <h2>Sharing is optional</h2>
      <p>Challenge links can include a date, game, difficulty and target score. Cards show the result or puzzle you choose. Calendar reminders are files you add and remove in your calendar. Weekly recaps use your saved results.</p>
      <p>Signed-in daily results contribute to anonymous comparisons after at least 20 other comparable finishes. Joining a private leaderboard shares your chosen nickname, current daily scores and difficulty with other members. Anyone with the invitation can join. Leave the group to remove your membership and scores from its board.</p>
      <p>Share sends a result to an app you choose or copies it to your clipboard. A badge backup contains badge identifiers and unlock dates. You choose where to save that file. Restored badges sync when signed in. Other apps handle shared information under their own policies.</p>
      <h2>Keeping or removing data</h2>
      <p>Clearing this site’s browser data removes local copies, including guest and unsynced progress. Remove exports and device backups separately. Signing out or clearing site data leaves account records in the cloud. Never include an email address, password or reset link in a public support request.</p>
      <h2>Privacy questions</h2>
    </> : <>
      <p>For Morph Chain and Morph Grid. Use the question mark beside a game to try an example without spending a move.</p>
      <h2>Playing with kids</h2>
      <p>On the home screen, turn on Kids in the row with Archive and Guide. To return, switch off Kids mode at the top of the screen. Pick a letter to match each picture. Tap Hint for the answer. Solve the daily puzzle under Today to earn a sticker. Free play and replays don’t add stickers. The sticker book stays in this browser.</p>
      <h2>Game settings</h2>
      <p>The gear opens sound, dark theme, extra tile cues and reduced motion. Your choices apply to both games in this browser.</p>
      <p>Set Hard mode on the Chain board before your first move or nudge. It requires a shorter route with every move. Changing it in practice leaves the daily setting alone.</p>
      <h2>Getting unstuck</h2>
      <p><b>Chain</b> · Tap a letter, choose its replacement, then submit. Backspace reverses a draft edit. Undo goes back one accepted move. A nudge marks a tile. Reveal shows the word for the same nudge.</p>
      <p><b>Grid</b> · Tap or drag through neighboring letters. Trace back one tile to correct a path. Try a hint to see a playable word. Submit spends a move only for a valid, new word.</p>
      <h2>Daily progress</h2>
      <p>New puzzles arrive at midnight Eastern. Solve either Chain length to keep its streak. Finish all 15 Grid moves for the Grid streak. Practice and replays have no effect on daily scores, streaks or achievements.</p>
      <h2>Accounts and syncing</h2>
      <p>Open the player icon at the top and choose Create account. To keep existing guest records, leave the copy option selected. Your guest copy stays separate when you sign out. Already have an account? Choose Sign in with the same email on both devices. Use Forgot password if needed.</p>
      <p>Wait for “Progress synced” before switching devices. If a connection drops, sign back in on the same device and tap Sync now. The first completed daily on your account is final. New words and moves sync as you play. Settings and practice are local.</p>
      <h2>Badge backups</h2>
      <p>Open Stats, then Back up or restore badges. Save your file before switching devices or clearing data. Restore adds missing badges. The backup file contains only your badges and their unlock dates.</p>
      <h2>Contact Morph Games</h2>
    </>}
    <p>Use the public GitHub tracker for general questions and bug reports. Posting requires a GitHub account. Please leave out personal details, private screenshots and backup files.</p>
    <a className="primary" href={supportIssues} target="_blank" rel="noopener noreferrer">Open support tracker <ExternalLink /></a>
    <Link className="back-games" to={privacy ? "/support" : "/privacy"}>
      <ShieldCheck /> {privacy ? "Help & support" : "Privacy policy"}
    </Link>
  </main>;
}
