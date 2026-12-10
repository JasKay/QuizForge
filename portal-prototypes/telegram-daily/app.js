"use strict";
(function () {
  const $ = id => document.getElementById(id);
  const daily = window.TriviaClanDaily;
  const tg = window.Telegram?.WebApp;
  const config = window.TRIVIA_TELEGRAM_CONFIG || {};
  // The date hint is not identity or authorization. No Telegram user data is read.
  const params = new URLSearchParams(window.location.search);
  const today = daily.utcDay();
  const day = daily.pickDay(params.get("tgWebAppStartParam") || params.get("day"));
  const round = daily.roundFor(TRIVIA_QUESTIONS, day);
  let index = 0, correct = 0, hearts = 3, locked = false, started = false, done = false;
  const shownDate = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long", timeZone: "UTC"
  }).format(new Date(day + "T00:00:00Z"));
  $("date").textContent = shownDate + " · UTC";
  $("round-heading").textContent = day === today ? "Today’s trivia" : "A past daily round";
  if (tg) try { tg.ready(); } catch { /* web preview still works */ }

  function renderStats() {
    $("progress").textContent = "Question " + (index + 1) + " of " + daily.ROUND_SIZE;
    $("hearts").textContent = "♥".repeat(hearts) + "♡".repeat(3 - hearts);
    $("hearts").setAttribute("aria-label", hearts + " of 3 hearts remaining");
  }
  function chooseAnswer(selected, choice, question) {
    if (locked || done) return;
    locked = true;
    const right = choice === question.answer;
    if (right) correct++; else hearts = Math.max(0, hearts - 1);
    renderStats();
    for (const button of $("choices").children) {
      button.disabled = true;
      if (button.textContent === question.answer) button.dataset.result = "correct";
    }
    if (!right) selected.dataset.result = "incorrect";
    $("feedback").textContent = (right ? "That’s right. " : "Answer: " + question.answer + ". ") + question.explanation;
    $("feedback").hidden = false;
    $("next").hidden = false;
    $("next").textContent = index + 1 === round.length ? "See my score" : "Next question";
    $("next").focus();
  }
  function renderQuestion() {
    locked = false;
    const question = round[index];
    renderStats();
    $("category").textContent = question.category;
    $("question").textContent = question.question;
    $("choices").replaceChildren();
    $("feedback").hidden = true;
    $("next").hidden = true;
    for (const choice of question.choices) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = choice;
      button.addEventListener("click", () => chooseAnswer(button, choice, question));
      $("choices").append(button);
    }
    $("question").focus();
  }
  function finish() {
    done = true;
    $("quiz").hidden = true;
    $("result").hidden = false;
    $("score").textContent = correct + "/" + daily.ROUND_SIZE;
    $("score").focus();
    const url = daily.scoreShare(config.botUsername, day, correct);
    if (url) {
      $("share").href = url;
      $("share").hidden = false;
      $("share").addEventListener("click", event => {
        if (tg && tg.platform && tg.platform !== "unknown" && typeof tg.openTelegramLink === "function") {
          try { tg.openTelegramLink(url); event.preventDefault(); } catch { /* normal link fallback */ }
        }
      });
      $("share-caption").textContent = "Share with a chat you choose. This is a friendly, self-reported score.";
    } else {
      $("share-caption").textContent = "Score sharing will be available once the Telegram bot is connected.";
    }
  }
  $("start").addEventListener("click", () => {
    if (started || round.length !== daily.ROUND_SIZE) return;
    started = true;
    $("lobby").hidden = true;
    $("quiz").hidden = false;
    renderQuestion();
  });
  $("next").addEventListener("click", () => {
    if (!locked || done || !started) return;
    index++;
    if (index === round.length) finish(); else renderQuestion();
  });
  if (round.length === daily.ROUND_SIZE) $("start").disabled = false;
  else $("lobby-note").textContent = "The question pack is unavailable. Please try again later.";
})();
