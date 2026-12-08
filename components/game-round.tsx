"use client";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Award, Check, Flame, Heart, RotateCcw, Star, Trophy, X, Zap } from "lucide-react";
import type { Question } from "@/lib/questions";
import { remainingHearts } from "@/lib/solo-round";
import type { Result } from "@/lib/types";
import { useEffect, useRef, type RefObject } from "react";
import { RoundPips, RoundQuestion } from "./round-art";
import { AnswerChoices } from "./answer-choices";
import { choicesForQuestion, questionStem } from "@/lib/choices";
import { questions } from "@/lib/questions";
type Props = {
  question: Question;
  index: number;
  length: number;
  timed: boolean;
  seconds: number;
  answer: string;
  setAnswer: (v: string) => void;
  result: Result | null;
  busy: boolean;
  submit: (v?: string) => void;
  next: () => void;
  summary: boolean;
  correct: number;
  points: number;
  lastPoints: number;
  combo: number;
  bestCombo: number;
  input: RefObject<HTMLInputElement | null>;
  party: boolean;
  players: string[];
  playerScores: number[];
  onReplay: () => void;
  onExit?: () => void;
  returnTo: { href: string; label: string };
};
export function GameRound(p: Props) {
  const nextButton = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, [p.index, p.summary]);
  useEffect(() => {
    if (!p.result || p.busy || !nextButton.current) return;
    nextButton.current.focus({ preventScroll: true });
    nextButton.current.scrollIntoView({ block: "nearest" });
  }, [p.result, p.busy]);
  if (p.summary) {
    const stars = p.correct === p.length ? 3 : p.correct * 2 >= p.length ? 2 : p.correct > 0 ? 1 : 0;
    return (
      <section className="solo-results tc-game-results" data-focus="true">
        <div className="tc-result-hero">
          <span className="tc-result-emblem"><Trophy size={29} strokeWidth={1.75} aria-hidden="true" /></span>
          <p className="overline">Round complete</p>
          <h1 ref={title} tabIndex={-1}>{p.correct}<span> / {p.length}</span></h1>
          <p>Correct answers</p>
          <div className="tc-result-stars" role="img" aria-label={`${stars} out of 3 round stars`}>
            {[0, 1, 2].map(mark => <Star size={22} key={mark} aria-hidden="true" data-earned={mark < stars} />)}
          </div>
        </div>
        <dl className="tc-result-stats">
          <div><Zap size={18} aria-hidden="true" /><dt>Points</dt><dd>{p.points.toLocaleString()}</dd></div>
          <div><Flame size={18} aria-hidden="true" /><dt>Best streak</dt><dd>{p.bestCombo}</dd></div>
        </dl>
        <button className="trivia-primary" onClick={p.onReplay}>
          <RotateCcw size={17} aria-hidden="true" />
          Play again
        </button>
        <Link href={p.returnTo.href} onNavigate={p.onExit} className="trivia-secondary">{p.returnTo.label}</Link>
        {["/home", "/play"].includes(p.returnTo.href) && <Link href="/badges" className="tc-result-collection">
          <Award size={16} aria-hidden="true" />View badges
        </Link>}
      </section>
    );
  }
  const options = choicesForQuestion(p.question, questions);
  const correctChoice = p.result ? options.find(option => option === p.result?.answer) ?? p.question.answer : undefined;
  const lives = remainingHearts(p.length, p.index + Number(!!p.result), p.correct);
  const explanation = p.result?.explanation;
  const hasExplanation = explanation && !/^Open Trivia DB(?:'s)? community answer is\b/i.test(explanation);
  return (
    <section className="solo-game tc-game-round" data-focus="true">
      <header className="play-top">
        <Link href={p.returnTo.href} onNavigate={p.onExit} aria-label="Exit game">
          <ArrowLeft size={20} />
        </Link>
        <span>
          Question {p.index + 1} of {p.length}
        </span>
        <div className="tc-round-counters">
          <span className="tc-round-lives" data-empty={lives === 0}><Heart size={14} fill="currentColor" aria-hidden="true" />{lives}<span className="sr-only"> lives remaining</span></span>
          {p.timed ? <span role="timer" className="tc-round-score">{p.seconds}s</span>
            : <span className="tc-round-score" aria-label={p.points + " round points"}><Zap size={15} aria-hidden="true" />{p.points.toLocaleString()}</span>}
        </div>
      </header>
      <RoundPips total={p.length} completed={p.index + (p.result ? 1 : 0)} current={p.index} />
      <RoundQuestion subject={p.question.subject} prompt={questionStem(p.question.text)} headingRef={title} />
      <AnswerChoices
        options={options}
        correctChoice={correctChoice}
        disabled={!!p.result || p.busy}
        selected={p.answer}
        onChoose={p.submit}
      />
      {p.busy && (
        <p className="solo-feedback-loading" role="status">
          Checking answer…
        </p>
      )}
      {p.result && (
        <div
          className={
            "solo-feedback " + (p.result.correct ? "correct" : "incorrect")
          }
          role="status"
        >
          <div>
            <strong>
              {p.result.correct ? <Check size={17} aria-hidden="true" /> : <X size={17} aria-hidden="true" />}
              {p.result.correct ? "Correct" : "Not quite"}
              {p.result.correct && p.lastPoints > 0 && <span className="tc-answer-earned">+{p.lastPoints} pts</span>}
            </strong>
            {!p.result.correct && <p>Correct answer: <b>{p.result.answer}</b></p>}
            {hasExplanation && <p className="tc-answer-explanation">{explanation}</p>}
          </div>
          <button ref={nextButton} className="trivia-primary" onClick={p.next} disabled={p.busy}>
            {p.index + 1 === p.length ? "Results" : "Next"}
            <ArrowRight size={18} />
          </button>
        </div>
      )}
    </section>
  );
}
