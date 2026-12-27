import { Fragment, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookHeart,
  Check,
  ChevronLeft,
  ChevronRight,
  Dice5,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  Star,
  Sun,
  Volume2,
  X,
} from "lucide-react";
import { hintSound } from "@/lib/gameAudio";
import { playKeyPress, playMorphSuccess, playWin } from "@/lib/chain/audioManager";
import { localData } from "@/lib/localData";
import { puzzle, question } from "@/lib/kids/game";
import {
  collectDailySticker,
  kidsKey,
  newFreePlay,
  openPuzzle,
  remember,
  resume,
  stickerBook,
  type Round,
} from "@/lib/kids/save";
import { clues, friends, stickerPages, type Word } from "@/lib/kids/words";
import "../kids.css";

function KidsCat() {
  return (
    <svg
      className="kids-cat"
      viewBox="0 0 80 68"
      fill="none"
      stroke="#201c30"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        fill="#ff9f49"
        d="M9 29 8 8Q8 2 14 5L30 15Q40 13 50 15L66 5Q72 2 72 8L71 29Q77 35 76 44C74 71 7 72 4 44Q3 35 9 29Z"
      />
      <path stroke="none" fill="#ffcf8a" d="M15 26V13L25 20M65 26V13L55 20" />
      <path stroke="none" fill="#fff5d9" d="M17 52Q18 40 40 40T63 52Q58 62 40 62T17 52Z" />
      <path d="m31 16 2 6m7-7v9m9-8-2 6M9 41l6 2m-7 5 6-1m57-6-6 2m7 5-6-1" stroke="#a14c26" />
      <path d="M25 34v3m30-3v3" strokeWidth="6" />
      <path d="M37 43h6l-3 3Zm3 4c0 6-7 7-9 3m9-3c0 6 7 7 9 3" fill="#201c30" strokeWidth="2.8" />
      <path d="M20 44h4m32 0h4" stroke="#f37c65" strokeWidth="5" />
    </svg>
  );
}

// Use only an installed English voice. Never send clues to a speech service.
function Listen({ text, volume }: { text: string; volume: number }) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice>();
  useEffect(() => {
    const speech = window.speechSynthesis;
    if (!speech || !window.SpeechSynthesisUtterance) return;
    function findVoice() {
      const voices = speech.getVoices().filter((v) => v.localService && /^en(-|_|$)/i.test(v.lang));
      setVoice(voices.find((v) => v.default) ?? voices[0]);
    }
    findVoice();
    speech.addEventListener("voiceschanged", findVoice);
    const cancel = () => speech.cancel();
    window.addEventListener("pagehide", cancel);
    return () => {
      speech.removeEventListener("voiceschanged", findVoice);
      window.removeEventListener("pagehide", cancel);
      cancel();
    };
  }, [text]);
  if (!voice) return null;
  function read() {
    const speech = window.speechSynthesis;
    speech.cancel();
    const phrase = new SpeechSynthesisUtterance(text);
    phrase.voice = voice;
    phrase.lang = voice.lang;
    phrase.rate = 0.85;
    phrase.volume = volume / 100;
    speech.speak(phrase);
  }
  return (
    <button className="kids-listen" aria-label="Read clue aloud" onClick={read}>
      <Volume2 /> Listen
    </button>
  );
}

function StickerBook({ earned, prize }: { earned: Word[]; prize?: Word }) {
  const book = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState(0);
  const { title, words } = stickerPages[page];
  const count = words.filter((word) => earned.includes(word)).length;
  function openBook() {
    const first = stickerPages.findIndex((group) =>
      prize ? group.words.includes(prize) : group.words.some((word) => !earned.includes(word)),
    );
    setPage(Math.max(first, 0));
    book.current?.showModal();
  }
  function turnPage(by: number) {
    setPage((page + by + stickerPages.length) % stickerPages.length);
  }
  return (
    <>
      <button className="open-book" aria-haspopup="dialog" onClick={openBook}>
        <BookHeart aria-hidden="true" /> Stickers{" "}
        <b>
          {earned.length}/{friends.length}
        </b>
      </button>
      <dialog
        ref={book}
        className="modal chain kids-book"
        aria-labelledby="my-stickers"
        onClick={(event) => {
          if (event.target === book.current) book.current.close();
        }}
      >
        <div className="modal-inside">
          <div className="modal-title">
            <h2 id="my-stickers">My stickers</h2>
            <button className="tool" aria-label="Close stickers" onClick={() => book.current?.close()}>
              <X />
            </button>
          </div>
          <div className="kids-book-nav">
            <button className="tool" aria-label="Previous sticker page" onClick={() => turnPage(-1)}>
              <ChevronLeft />
            </button>
            <div aria-live="polite" aria-atomic="true">
              <h3>{title}</h3>
              <span>
                Page {page + 1} of {stickerPages.length} · {count}/{words.length} found
              </span>
            </div>
            <button className="tool" aria-label="Next sticker page" onClick={() => turnPage(1)}>
              <ChevronRight />
            </button>
          </div>
          <ul aria-label={title}>
            {words.map((word) => (
              <li key={word} className={earned.includes(word) ? "collected" : ""}>
                {earned.includes(word) ? (
                  <>
                    <span aria-hidden="true">{clues[word][0]}</span>
                    {word}
                  </>
                ) : (
                  <span aria-label="Not found yet">?</span>
                )}
              </li>
            ))}
          </ul>
          <p className="kids-book-tip">
            {earned.length === friends.length
              ? "You found all " + friends.length + " stickers!"
              : count === words.length
                ? "You filled this page!"
                : "Earn stickers by solving daily puzzles."}
          </p>
          <p className="muted">
            {localData.isTemporary() ? "Stickers may only last in this tab." : "Saved in this browser."}
          </p>
        </div>
      </dialog>
    </>
  );
}

function Trail({ trail, step }: Round) {
  const goal = trail.length - 1;
  return (
    <div className="kids-trail" aria-label={`Step ${step} of ${goal}. Goal word ${trail[goal]}.`} role="img">
      {trail.map((word, i) => (
        <Fragment key={word}>
          {i > 0 && <ChevronRight aria-hidden="true" />}
          <b className={i === step ? "here" : i < step ? "found" : i === goal ? "goal" : ""}>
            {i <= step || i === goal ? word : "?"}
          </b>
        </Fragment>
      ))}
    </div>
  );
}

type Controls = { sound: boolean; volume: number };
function Riddle({
  round,
  onSolve,
  onSkip,
  sound,
  volume,
}: Controls & { round: Round; onSolve: () => void; onSkip: () => void }) {
  const { step, trail } = round;
  const { word, next, position, answer, choices } = question(trail, step);
  const [picture] = clues[next];
  const clue = round.riddles[step];
  const [misses, setMisses] = useState<string[]>([]);
  const [help, setHelp] = useState(false);
  const hint = help || misses.length === 2;
  const letter = word[position];
  const feedback = hint
    ? `Tap ${answer} to make ${next}.`
    : misses.length
      ? "Try another letter!"
      : step
        ? `Great! Now replace ${letter}.`
        : `Pick a letter to replace ${letter}.`;

  function choose(choice: string) {
    if (choice === answer) return onSolve();
    playKeyPress();
    if (!misses.includes(choice)) setMisses([...misses, choice]);
  }

  useEffect(() => {
    function type(event: KeyboardEvent) {
      if (
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        document.querySelector("dialog[open]")
      )
        return;
      const key = event.key.toUpperCase();
      if (choices.includes(key)) choose(key);
    }
    window.addEventListener("keydown", type);
    return () => window.removeEventListener("keydown", type);
  });

  return (
    <>
      <div className="kids-clue">
        <span className="kids-picture" aria-hidden="true">
          {picture}
        </span>
        <div>
          <p>{clue}</p>
          {sound && <Listen text={clue} volume={volume} />}
        </div>
      </div>
      <div className="kids-play">
        <div className="kids-word" role="img" aria-label={`${word}. Change letter ${position + 1}, ${letter}.`}>
          {[...word].map((char, i) => (
            <b key={i} className={i === position ? "swap" : ""}>
              {char}
            </b>
          ))}
        </div>
        <p className="kids-feedback" role="status">
          {feedback}
        </p>
        <div className="kids-choices" role="group" aria-label="Pick a letter">
          {choices.map((choice) => (
            <button
              key={choice}
              aria-label={choice}
              onClick={() => choose(choice)}
              className={hint && choice === answer ? "show-answer" : misses.includes(choice) ? "tried" : ""}
            >
              {choice}
              {hint && choice === answer && <Check aria-hidden="true" />}
            </button>
          ))}
        </div>
        <div className="kids-actions">
          <button
            className="kids-hint"
            onClick={() => {
              setHelp(true);
              hintSound();
            }}
          >
            <Lightbulb fill="var(--gold)" /> Hint
          </button>
          {round.index > 0 && (
            <button className="kids-skip" onClick={onSkip}>
              <RefreshCw /> New puzzle
            </button>
          )}
        </div>
      </div>
    </>
  );
}

export default function Kids({ day, sound, volume }: Controls & { day: string }) {
  const [round, setRound] = useState(() => resume(day));
  const [stickers, setStickers] = useState(stickerBook);
  const [fresh, setFresh] = useState(false);
  const { trail, step, index } = round;
  const goal = trail[trail.length - 1];
  const finished = step === trail.length - 1;
  const free = index > 0;
  const board = useRef<HTMLElement>(null);

  // Give keyboard and screen reader users a stable place to continue
  // when the selected answer is replaced by a new set of buttons.
  useEffect(() => {
    if (document.activeElement === document.body && !document.querySelector("dialog[open]")) {
      board.current?.focus({ preventScroll: true });
    }
  }, [index, step]);

  useEffect(() => {
    function refresh(event: StorageEvent) {
      if (event.key && !event.key.startsWith(kidsKey)) return;
      setStickers(stickerBook());
      setRound(openPuzzle(day, free));
      setFresh(false);
    }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [day, free]);

  function show(next: Round) {
    remember(next);
    setFresh(false);
    setRound(next);
  }

  function solve() {
    const next = { ...round, step: step + 1 };
    show(next);
    if (next.step === trail.length - 1) {
      if (!free) {
        setFresh(collectDailySticker(next));
        setStickers(stickerBook());
      }
      playWin();
    } else playMorphSuccess();
  }

  function winMessage() {
    if (!free) return fresh ? "New sticker in your book!" : "You solved every clue!";
    const daily = puzzle(day).trail;
    return stickers.includes(daily[daily.length - 1]) ? "Great practice!" : "Solve today’s puzzle for a sticker!";
  }

  function more() {
    // Continue any unfinished free puzzle when leaving a completed daily.
    const practice = openPuzzle(day, true);
    show(free || practice.step === practice.trail.length - 1 ? newFreePlay(day) : practice);
  }

  return (
    <main className="kids-page chain">
      <h1>
        <KidsCat /> Morph Chain <span>Kids</span>
      </h1>
      <div className="kids-controls">
        <div className="tabs" aria-label="Puzzle type" role="group">
          <button aria-pressed={!free} onClick={() => show(openPuzzle(day, false))}>
            <Sun /> Today
          </button>
          <button aria-pressed={free} onClick={() => show(openPuzzle(day, true))}>
            <Dice5 /> Free play
          </button>
        </div>
        <StickerBook earned={stickers} prize={finished && !free ? goal : undefined} />
      </div>
      <section
        className="kids-board"
        ref={board}
        tabIndex={-1}
        aria-label={
          finished
            ? `You made ${goal}!`
            : `Picture word ladder. Your word is ${trail[step]}. ${round.riddles[step]}`
        }
      >
        <Trail {...round} />
        {finished ? (
          <div className="kids-win" role="status">
            {free ? (
              <span className="kids-picture" aria-hidden="true">{clues[goal][0]}</span>
            ) : (
              <div className="kids-prize" aria-hidden="true">
                <Star />
                <span>{clues[goal][0]}</span>
                <Star />
              </div>
            )}
            <h2>You made {goal}!</h2>
            <p>{winMessage()}</p>
            <button className="primary" onClick={more}>
              {free ? "Next puzzle" : "Try Free play"} <ArrowRight />
            </button>
            <button className="kids-hint" onClick={() => show({ ...round, step: 0 })}>
              <RotateCcw /> Play again
            </button>
          </div>
        ) : (
          <Riddle
            key={index + "-" + step}
            round={round}
            onSolve={solve}
            onSkip={more}
            sound={sound}
            volume={volume}
          />
        )}
      </section>
    </main>
  );
}
