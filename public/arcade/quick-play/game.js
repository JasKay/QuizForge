"use strict";

const ROUND_SIZE = 10;
const seen = new Set();
let best = 0;
const MAX_HEARTS = 3;
const LEVEL_XP = 100;
const SAVE_KEY = "trivia-clan-quick-play-v2";
function loadProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}") || {};
    return { xp: Number.isSafeInteger(saved.xp) ? Math.max(0, saved.xp) : 0, music: saved.music !== false };
  } catch {
    return { xp: 0, music: true };
  }
}
const profile = loadProfile();
function saveProfile() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(profile)); } catch { /* session still works */ }
}
function level() { return Math.floor(profile.xp / LEVEL_XP) + 1; }

const screens = {
  home: document.getElementById("home-screen"),
  game: document.getElementById("game-screen"),
  result: document.getElementById("result-screen"),
};
const state = { questions: [], index: 0, score: 0, correct: 0, category: "all", locked: false, hearts: MAX_HEARTS, streak: 0, xp: 0, settled: false };
const el = (id) => document.getElementById(id);

// Original, quiet eight-bar synth motif. No downloads or external audio.
const chords = [[48,55,62,64],[45,52,59,60],[41,48,55,57],[43,50,57,59]];
const melody = [76,0,74,72,0,74,79,0,76,0,72,69,0,72,74,0,72,0,69,67,0,69,76,0,74,0,71,69,0,71,72,0];
let ctx, bus, musicTimer, beatIndex = 0, nextBeat = 0, activeRound = false;
const beat = .64;
function note(midi, when, length, gain, wave = "sine") {
  if (!midi) return;
  const oscillator = ctx.createOscillator();
  const envelope = ctx.createGain();
  oscillator.type = wave;
  oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  envelope.gain.setValueAtTime(.0001, when);
  envelope.gain.exponentialRampToValueAtTime(gain, when + .035);
  envelope.gain.exponentialRampToValueAtTime(.0001, when + length);
  oscillator.connect(envelope);
  envelope.connect(bus);
  oscillator.start(when);
  oscillator.stop(when + length + .015);
  oscillator.onended = () => envelope.disconnect();
}
function stopMusic() {
  if (musicTimer !== undefined) clearInterval(musicTimer);
  musicTimer = undefined;
  if (bus && ctx) {
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setTargetAtTime(0, ctx.currentTime, .025);
  }
}
function scheduleMusic() {
  if (ctx.state !== "running" || !profile.music || !activeRound || document.hidden) return;
  if (nextBeat < ctx.currentTime) nextBeat = ctx.currentTime + .045;
  while (nextBeat < ctx.currentTime + .16) {
    const bar = Math.floor(beatIndex / 4) % chords.length;
    const step = beatIndex % 4;
    note(chords[bar][step], nextBeat, step === 0 ? 1.3 : .68, step === 0 ? .11 : .07, "triangle");
    note(melody[beatIndex % melody.length], nextBeat + (step % 2 ? .12 : 0), .45, .045);
    nextBeat += beat;
    beatIndex += 1;
  }
}
async function startMusic() {
  if (!profile.music || !activeRound || document.hidden || musicTimer !== undefined) return;
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  try {
    if (!ctx) { ctx = new AudioEngine(); bus = ctx.createGain(); bus.gain.value = 0; bus.connect(ctx.destination); }
    if (ctx.state === "suspended" || ctx.state === "interrupted") await ctx.resume();
    if (ctx.state !== "running" || !activeRound || !profile.music || document.hidden || musicTimer !== undefined) return;
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setTargetAtTime(.35, ctx.currentTime, .06);
    nextBeat = ctx.currentTime + .05;
    scheduleMusic();
    musicTimer = setInterval(scheduleMusic, 90);
  } catch { /* audio unavailable; quiz continues */ }
}
function renderProfile() {
  el("profile-xp").textContent = "Level " + level() + " · " + profile.xp + " XP";
  el("music-button").setAttribute("aria-pressed", String(profile.music));
  el("music-label").textContent = profile.music ? "Music on" : "Music off";
}
function renderRoundStats() {
  const hearts = el("hearts");
  hearts.setAttribute("aria-label", state.hearts + " of " + MAX_HEARTS + " hearts left");
  hearts.innerHTML = '<span aria-hidden="true">' + "♥".repeat(state.hearts) + '<span class="spent">' + "♡".repeat(MAX_HEARTS-state.hearts) + "</span></span>";
  el("round-xp").textContent = "+" + state.xp + " XP";
  el("streak").textContent = state.streak >= 2 ? state.streak + " in a row" : "";
}
function showScreen(name) {
  activeRound = name === "game";
  if (!activeRound) stopMusic();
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
  state.hearts = MAX_HEARTS;
  state.streak = 0;
  state.xp = 0;
  state.settled = false;
  state.locked = false;
  showScreen("game");
  renderQuestion();
  void startMusic();
}

function renderQuestion() {
  const question = state.questions[state.index];
  const number = state.index + 1;
  state.locked = false;
  renderRoundStats();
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
  let gained = 0;
  const lostHeart = !correct && state.hearts > 0;
  if (correct) {
    state.score += 100;
    state.correct += 1;
    state.streak += 1;
    gained = 10 + (state.streak % 3 === 0 ? 5 : 0);
    state.xp += gained;
  } else {
    state.streak = 0;
    state.hearts = Math.max(0, state.hearts - 1);
  }
  renderRoundStats();
  el("score-chip").textContent = `${state.score} pts`;
  el("progress-fill").style.width = `${(state.index + 1) / state.questions.length * 100}%`;
  document.querySelectorAll(".choice").forEach((option) => {
    option.disabled = true;
    if (option.lastElementChild.textContent === question.answer) option.classList.add("correct");
  });
  if (!correct) button.classList.add("incorrect");
  el("feedback-title").textContent = correct ? `That’s right · +${gained} XP` : `The answer is ${question.answer}${lostHeart ? " · −1 heart" : ""}`;
  el("feedback-title").classList.toggle("incorrect", !correct);
  el("feedback-copy").textContent = question.explanation;
  el("feedback").classList.remove("hidden");
  el("next-button").textContent = state.index + 1 === state.questions.length ? "See my score →" : "Next question →";
  el("next-button").classList.remove("hidden");
}

function nextQuestion() {
  if (!activeRound || !state.locked || state.settled) return;
  state.index += 1;
  if (state.index < state.questions.length) {
    renderQuestion();
    return;
  }
  state.settled = true;
  const before = level();
  const heartBonus = state.hearts * 5;
  const earned = state.xp + heartBonus;
  profile.xp += earned;
  saveProfile();
  renderProfile();
  el("result-xp").textContent = "+" + earned + " XP · " + heartBonus + " heart bonus · Level " + level() + (level() > before ? " ↑" : "");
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
el("music-button").addEventListener("click", () => {
  profile.music = !profile.music;
  saveProfile();
  renderProfile();
  if (profile.music) void startMusic(); else stopMusic();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopMusic(); else void startMusic();
});
document.addEventListener("pagehide", stopMusic);
renderProfile();
el("start-button").disabled = false;
