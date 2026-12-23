import { useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Check, Flag, History, Link2, MoveRight } from "lucide-react";
import { Modal } from "./Club";

type TrailProps = { words: string[]; goal: string };

function WordList({ words, goal }: TrailProps) {
  const list = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    // Keep the latest word visible without scrolling the document.
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [words]);
  return <ol ref={list} className="word-list" aria-label="Move history">
    {words.map((word, i) => <li key={word}>
      <span>{i ? "Move " + i : "Start"}</span>
      <b>{[...word].map((letter, j) =>
        <span key={j} className={i && words[i - 1][j] !== letter ? "changed" : ""}>{letter}</span>)}</b>
      {word === goal && <Check aria-label="Solved" />}
    </li>)}
  </ol>;
}

export function ChainTrail({ words, goal }: TrailProps) {
  const [show, setShow] = useState(false);
  const recent = words.slice(-4);
  return <>
    <button className="chain-trail" onClick={() => setShow(true)} aria-label="View full chain" aria-haspopup="dialog">
      <span>{words.length === 1 ? "Start" : "Chain"}</span>
      <span className="recent-words">
        {recent.map((word, i) => <span key={word} className="word-link">
          {i !== 0 && <ArrowRight />}<b>{word}</b>
        </span>)}
      </span>
      <History />
    </button>
    {show && <Modal accent="chain" title="Your chain" close={() => setShow(false)}>
      <WordList words={words} goal={goal} />
      {words.length > 1 && <p className="chain-note">Highlighted letters show what changed.</p>}
      <p className="chain-note"><MoveRight /> Goal <b>{goal}</b></p>
    </Modal>}
  </>;
}

export function ChainHistory({ words, goal, remaining, completed }: TrailProps & { remaining?: number; completed: boolean }) {
  return <aside className="tracker chain-history">
    <h2><Link2 /> Your chain</h2>
    <WordList words={words} goal={goal} />
    {!completed && !!remaining && <div className="destination">
      <span><Flag fill="currentColor" />{goal}</span>
      <div className="waypoints" aria-hidden="true">{Array.from({length: remaining}, (_, i) => <i key={i} />)}</div>
      <b>{remaining} {remaining === 1 ? "step" : "steps"} left</b>
    </div>}
    <p className="chain-note">{words.length > 1
      ? "Highlighted letters show what you changed on each move."
      : "Your moves will appear here. Try changing one letter to make a new word."}</p>
  </aside>;
}
