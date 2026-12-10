"use strict";

const ROUND_SIZE = 10;
const seen = new Set();
let best = 0;
const screens = {
  home: document.getElementById("home-screen"),
  game: document.getElementById("game-screen"),
  result: document.getElementById("result-screen"),
};
const state = { questions: [], index: 0, score: 0, correct: 0, category: "all", locked: false };
const el = (id) => document.getElementById(id);

function showScreen(name) {
  Object.entries(screens).forEach(([key, screen]) => screen.classList.toggle("hidden", key !== name));
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function startRound() {
  const category = el("category").value;
  const pool = TRIVIA_QUESTIONS.filter((question) => category === "all" || question.category === category);
  if (!pool.length) return;
  state.category = category;
  const fresh = shuffle(pool.filter(q => !seen.has(q.question)));
  const recycled = shuffle(pool.filter(q => seen.has(q.question)));
  state.questions = [...fresh, ...recycled].slice(0, ROUND_SIZE);
  if (fresh.length < ROUND_SIZE) recycled.forEach(q => seen.delete(q.question));
  state.questions.forEach(q => seen.add(q.question));
  state.index = 0;
  state.score = 0;
  state.correct = 0;
  state.locked = false;
  showScreen("game");
  renderQuestion();
}

function renderQuestion() {
  const question = state.questions[state.index];
  const number = state.index + 1;
  state.locked = false;
  el("round-label").textContent = `QUESTION ${number} OF ${state.questions.length}`;
  el("score-chip").textContent = `${state.score} pts`;
  el("progress-fill").style.width = `${(number - 1) / state.questions.length * 100}%`;
  el("question-category").textContent = question.category.toUpperCase();
  el("question-text").textContent = question.question;
  el("question-text").focus();
  el("feedback").classList.add("hidden");
  el("next-button").classList.add("hidden");
  el("choices").replaceChildren();
  shuffle(question.choices).forEach((choice, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice";
    button.innerHTML = `<span class="choice-letter">${String.fromCharCode(65 + index)}</span><span></span>`;
    button.lastElementChild.textContent = choice;
    button.addEventListener("click", () => chooseAnswer(button, choice, question));
    el("choices").append(button);
  });
}

function chooseAnswer(button, choice, question) {
  if (state.locked) return;
  state.locked = true;
  const correct = choice === question.answer;
  if (correct) {
    state.score += 100;
    state.correct += 1;
  }
  el("score-chip").textContent = `${state.score} pts`;
  el("progress-fill").style.width = `${(state.index + 1) / state.questions.length * 100}%`;
  document.querySelectorAll(".choice").forEach((option) => {
    option.disabled = true;
    if (option.lastElementChild.textContent === question.answer) option.classList.add("correct");
  });
  if (!correct) button.classList.add("incorrect");
  el("feedback-title").textContent = correct ? "That’s right · +100" : `The answer is ${question.answer}`;
  el("feedback-title").classList.toggle("incorrect", !correct);
  el("feedback-copy").textContent = question.explanation;
  el("feedback").classList.remove("hidden");
  el("next-button").textContent = state.index + 1 === state.questions.length ? "See my score →" : "Next question →";
  el("next-button").classList.remove("hidden");
}

function nextQuestion() {
  state.index += 1;
  if (state.index < state.questions.length) {
    renderQuestion();
    return;
  }
  el("final-score").textContent = state.score;
  el("result-heading").textContent = state.correct === state.questions.length ? "Perfect round." : state.correct >= Math.ceil(state.questions.length * 0.6) ? "Nicely played." : "Good start.";
  el("result-copy").textContent = `${state.correct} of ${state.questions.length} answers right.`;
  const personalBest = state.score > best && best > 0;
  best = Math.max(best, state.score);
  el("personal-best").textContent = personalBest ? `New best · ${best} pts` : `This session’s best · ${best} pts`;
  showScreen("result");
  el("result-heading").focus();
}

function goHome() {
  showScreen("home");
  el("start-button").focus();
}
el("start-button").addEventListener("click", startRound);
el("next-button").addEventListener("click", nextQuestion);
el("replay-button").addEventListener("click", startRound);
el("home-button").addEventListener("click", goHome);
el("quit-button").addEventListener("click", goHome);
document.addEventListener("keydown", (event) => {
  if (screens.game.classList.contains("hidden") || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  if (!state.locked && /^[1-4]$/.test(event.key)) {
    document.querySelectorAll(".choice")[Number(event.key) - 1]?.click();
  } else if (state.locked && event.key === "Enter" && document.activeElement?.tagName !== "BUTTON") {
    event.preventDefault();
    nextQuestion();
  }
});
el("start-button").disabled = false;
