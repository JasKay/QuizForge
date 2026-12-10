import { BookOpen, Clapperboard, FlaskConical, Gamepad2, Globe2, Landmark, Music2, PawPrint, Sparkles, Volleyball } from "lucide-react";
import type { Ref } from "react";
import { everydayTopics } from "@/lib/everyday-topics";

export const topicMarks = { film: Clapperboard, music: Music2, sports: Volleyball, gaming: Gamepad2, animals: PawPrint, world: Globe2, science: FlaskConical, history: Landmark, general: BookOpen };

export function RoundPips({ total, completed, current = completed }: { total: number; completed: number; current?: number }) {
  return (
    <div className="tc-round-pips" role="progressbar" aria-label="Questions answered"
      aria-valuemin={0} aria-valuemax={total} aria-valuenow={completed}>
      {Array.from({ length: total }, (_, index) => (
        <i aria-hidden="true" key={index} data-state={index < completed ? "done" : index === current ? "current" : "next"} />
      ))}
    </div>
  );
}

export function RoundQuestion({ subject, prompt, headingRef, room = false }: { subject: string; prompt: string; headingRef?: Ref<HTMLHeadingElement>; room?: boolean }) {
  const topic = everydayTopics.find(item => item.subject === subject);
  const Mark = topic ? topicMarks[topic.icon] : Sparkles;
  return (
    <div className="solo-question tc-round-question" data-tone={topic?.tone ?? "lilac"}>
      <div className="solo-question-content">
        <span className="question-category"><Mark size={14} aria-hidden="true" />{topic?.label ?? subject}</span>
        {room ? <h2>{prompt}</h2> : <h1 ref={headingRef} tabIndex={-1}>{prompt}</h1>}
      </div>
      <Mark className="tc-round-watermark" size={112} strokeWidth={1.05} aria-hidden="true" />
    </div>
  );
}
