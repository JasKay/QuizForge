import { createHash } from "node:crypto";
import { choicesForQuestion, questionStem } from "./choices";
import { questions } from "./questions";
import { rankedQuestionCount, type RankedQuestion } from "./leagues";

export type PrivateRankedQuestion = RankedQuestion & { answerIndex: number };
const candidates = questions.filter(q => q.review_status === "approved" && q.text.includes(" Choices: "));

export function rankedQuestions(day: string, count = rankedQuestionCount): PrivateRankedQuestion[] {
  const shuffled = candidates.map(q => ({ q, key: createHash("sha256").update(day + q.id).digest("hex") }))
    .sort((a, b) => a.key.localeCompare(b.key));
  const picked: PrivateRankedQuestion[] = [];
  const seen = new Set<string>();
  const subjects = new Set<string>();
  for (const requireNewSubject of [true, false]) {
    for (const { q } of shuffled) {
      const prompt = questionStem(q.text).trim();
      const stem = prompt.toLocaleLowerCase("en");
      if (!prompt || seen.has(stem) || (requireNewSubject && subjects.has(q.subject))) continue;
      try {
        const choices = choicesForQuestion(q, candidates);
        const answerIndex = choices.indexOf(q.answer);
        if (choices.length !== 4 || new Set(choices).size !== 4 || answerIndex < 0) continue;
        picked.push({ prompt, subject: q.subject, choices, answerIndex });
        seen.add(stem);
        subjects.add(q.subject);
        if (picked.length === count) return picked;
      } catch {
        continue; // Skip source material without four usable choices.
      }
    }
  }
  throw Error("Not enough reviewed questions for the daily round.");
}

export function publicQuestions(data: PrivateRankedQuestion[]): RankedQuestion[] {
  return data.map(({ prompt, subject, choices }) => ({ prompt, subject, choices }));
}
