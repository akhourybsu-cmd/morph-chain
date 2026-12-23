import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ExternalLink, ShieldCheck } from "lucide-react";
import { supportIssues } from "@/lib/links";

export default function Help({ privacy = false }: { privacy?: boolean }) {
  const title = privacy ? "Privacy policy" : "Help & support";
  useEffect(() => {
    const original = document.title;
    document.title = title + " · Morph Games";
    window.scrollTo(0, 0);
    return () => { document.title = original; };
  }, [title]);
  return <main className="help-page chain">
    <Link to="/" className="back-games"><ArrowLeft /> Games</Link>
    <h1>{title}</h1>
    {privacy ? <>
      <p>Effective December 22, 2026 · Morph Games</p>
      <h2>Playing and saving</h2>
      <p>Morph Chain and Morph Grid work without an account. The games save moves, words, dates, hints, scores, streaks, achievements and preferences in this browser on your device. They don’t sync across browsers or devices.</p>
      <p>The games do not upload your puzzle history or use it for advertising. Your operating system may include local data in a device backup, depending on your settings.</p>
      <h2>Website and external services</h2>
      <p>When you load the website, our hosting provider, Lovable, receives web requests that can include your IP address, browser details and the pages requested.</p>
      <h2>Sharing is optional</h2>
      <p>Share sends a result to an app you choose or copies it to your clipboard. A badge backup contains badge identifiers and unlock dates. You choose where to save that file. Restores are read on your device. Other apps handle shared information under their own policies.</p>
      <h2>Keeping or removing data</h2>
      <p>Progress stays on this device until replaced, cleared or removed by the system. To erase it, clear this site’s data in your browser. Remove exported files and device backups separately. Clearing data can permanently remove your progress.</p>
      <h2>Privacy questions</h2>
    </> : <>
      <p>For Morph Chain and Morph Grid. Use the question mark beside a game to try an example without spending a move.</p>
      <h2>Game settings</h2>
      <p>The gear opens sound, dark theme, extra tile cues and reduced motion. Your choices apply to both games in this browser.</p>
      <p>Set Hard mode on the Chain board before your first move or nudge. It requires a shorter route with every move. Changing it in practice leaves the daily setting alone.</p>
      <h2>Getting unstuck</h2>
      <p><b>Chain</b> · Tap a letter, choose its replacement, then submit. Backspace reverses a draft edit. Undo goes back one accepted move. A nudge marks a tile. Reveal shows the word for the same nudge.</p>
      <p><b>Grid</b> · Tap or drag through neighboring letters. Trace back one tile to correct a path. Try a hint to see a playable word. Submit spends a move only for a valid, new word.</p>
      <h2>Daily progress</h2>
      <p>New puzzles arrive at midnight Eastern. Solve either Chain length to keep its streak. Finish all 15 Grid moves for the Grid streak. Practice and replays have no effect on daily scores, streaks or achievements.</p>
      <h2>Switching devices</h2>
      <p>Open Stats, then Back up or restore badges. Save your file before switching devices or clearing data. Restore adds missing badges. Your scores, streaks and unfinished puzzles stay on the original device.</p>
      <h2>Contact Morph Games</h2>
    </>}
    <p>Use the public GitHub tracker for general questions and bug reports. Posting requires a GitHub account. Please leave out personal details, private screenshots and backup files.</p>
    <a className="primary" href={supportIssues} target="_blank" rel="noopener noreferrer">Open support tracker <ExternalLink /></a>
    <Link className="back-games" to={privacy ? "/support" : "/privacy"}>
      <ShieldCheck /> {privacy ? "Help & support" : "Privacy policy"}
    </Link>
  </main>;
}
