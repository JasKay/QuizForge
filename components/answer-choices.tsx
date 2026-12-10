"use client";
import { Check, X } from "lucide-react";
export function AnswerChoices({
  options,
  disabled,
  onChoose,
  selected,
  correctChoice,
}: {
  options: string[];
  disabled: boolean;
  onChoose: (value: string) => void;
  selected?: string;
  correctChoice?: string;
}) {
  return (
    <div
      className={
        "answer-choices" +
        (options.some((v) => v.length > 65) ? " long-choices" : "")
      }
      role="group"
      aria-label="Answer choices"
    >
      {options.map((option, i) => {
        const state = correctChoice === option ? "correct"
          : correctChoice !== undefined && option === selected ? "incorrect" : undefined;
        return (
        <button
          type="button"
          key={option}
          aria-label={state ? option + (state === "correct" ? ", correct answer" : ", incorrect answer") : option}
          data-answer-state={state}
          aria-pressed={selected === option}
          disabled={disabled}
          onClick={() => onChoose(option)}
        >
          <span className="choice-letter" aria-hidden="true">
            {state === "correct" ? <Check size={15} /> : state === "incorrect" ? <X size={15} /> : String.fromCharCode(65 + i)}
          </span>
          <span>{option}</span>
        </button>
        );
      })}
    </div>
  );
}
