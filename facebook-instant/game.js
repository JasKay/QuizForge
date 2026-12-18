"use strict";

const ROUND_SIZE = 5;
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
  const pool = window.triviaQuestions.filter((question) => category === "all" || question.category === category);
  state.category = category;
  state.questions = shuffle(pool).slice(0, ROUND_SIZE);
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
  el("source-link").href = question.url;
  el("source-link").textContent = `Source: ${question.source} ↗`;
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
  el("result-heading").textContent = state.correct === state.questions.length ? "Perfect round." : state.correct >= 3 ? "Nicely played." : "Good start.";
  el("result-copy").textContent = `${state.correct} of ${state.questions.length} answers right. Every round leaves you with something new.`;
  showScreen("result");
}

async function initializeInstantGame() {
  if (!window.FBInstant) return;
  try {
    await window.FBInstant.initializeAsync();
    window.FBInstant.setLoadingProgress(100);
    await window.FBInstant.startGameAsync();
    document.documentElement.dataset.host = "facebook";
  } catch (error) {
    console.warn("Instant Games initialization did not complete.", error);
  }
}

el("start-button").addEventListener("click", startRound);
el("next-button").addEventListener("click", nextQuestion);
el("replay-button").addEventListener("click", startRound);
el("home-button").addEventListener("click", () => showScreen("home"));
el("quit-button").addEventListener("click", () => showScreen("home"));

fetch("questions.json")
  .then((response) => {
    if (!response.ok) throw new Error("Could not load this round.");
    return response.json();
  })
  .then((questions) => {
    window.triviaQuestions = questions;
    void initializeInstantGame();
  })
  .catch((error) => {
    el("home-screen").innerHTML = `<p class="eyebrow">ONE MOMENT</p><h1>We couldn’t load the questions.</h1><p class="intro">${error.message}</p>`;
  });
