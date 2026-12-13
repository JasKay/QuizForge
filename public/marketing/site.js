(() => {
  const nav = document.querySelector('#site-navigation');
  const menuToggle = document.querySelector('.mobile-toggle');
  const dropdowns = [...document.querySelectorAll('[data-dropdown]')];

  const closeDropdowns = (except = null) => {
    dropdowns.forEach(item => {
      if (item === except) return;
      item.classList.remove('open');
      item.querySelector('.nav-trigger')?.setAttribute('aria-expanded', 'false');
    });
  };

  dropdowns.forEach(item => {
    const trigger = item.querySelector('.nav-trigger');
    trigger?.addEventListener('click', event => {
      event.stopPropagation();
      const willOpen = !item.classList.contains('open');
      closeDropdowns(item);
      item.classList.toggle('open', willOpen);
      trigger.setAttribute('aria-expanded', String(willOpen));
    });
  });

  menuToggle?.addEventListener('click', () => {
    const willOpen = menuToggle.getAttribute('aria-expanded') !== 'true';
    menuToggle.setAttribute('aria-expanded', String(willOpen));
    menuToggle.setAttribute('aria-label', willOpen ? 'Close navigation' : 'Open navigation');
    nav?.classList.toggle('open', willOpen);
    if (!willOpen) closeDropdowns();
  });

  document.addEventListener('click', event => {
    if (!event.target.closest('.nav-item')) closeDropdowns();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeDropdowns();
      menuToggle?.setAttribute('aria-expanded', 'false');
      menuToggle?.setAttribute('aria-label', 'Open navigation');
      nav?.classList.remove('open');
      menuToggle?.focus();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 760) {
      menuToggle?.setAttribute('aria-expanded', 'false');
      menuToggle?.setAttribute('aria-label', 'Open navigation');
      nav?.classList.remove('open');
    }
  });

  const progress = document.querySelector('#page-progress');
  const updateProgress = () => {
    if (!progress) return;
    const available = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = available > 0 ? `${Math.min(100, window.scrollY / available * 100)}%` : '0%';
  };
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress);
  updateProgress();

  const demo = document.querySelector('#quiz-demo');
  if (!demo) return;
  const questions = [
    {subject:'Science', prompt:'Which planet has the shortest day?', choices:['Mercury','Jupiter','Mars','Venus'], answer:1, explanation:'Jupiter completes one rotation in just under ten hours, faster than any other planet in our solar system. Its rapid spin also contributes to the planet’s wide equatorial bulge.'},
    {subject:'Art & history', prompt:'Who painted The Night Watch?', choices:['Johannes Vermeer','Rembrandt van Rijn','Vincent van Gogh','Frans Hals'], answer:1, explanation:'The Night Watch is by Rembrandt van Rijn. Painted in 1642, it is known for its dramatic use of light and the sense of movement in what was a group portrait.'},
    {subject:'Geography', prompt:'What is the capital of Ghana?', choices:['Kumasi','Accra','Tamale','Cape Coast'], answer:1, explanation:'Accra is Ghana’s capital and largest city. Cape Coast was an important colonial-era administrative centre, which is why it can sound like a plausible alternative.'}
  ];
  // Rotate the warm-up order so returning visitors do not always see the same first question.
  for (let i = questions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [questions[i], questions[j]] = [questions[j], questions[i]];
  }
  let index = 0;
  let score = 0;
  let streak = 0;
  let answered = false;
  const total = String(questions.length).padStart(2, '0');
  const byId = id => document.getElementById(id);
  const choices = byId('demo-choices');
  const feedback = byId('demo-feedback');
  const next = byId('demo-next');

  function render() {
    const question = questions[index];
    answered = false;
    byId('demo-subject').textContent = question.subject;
    byId('demo-score').textContent = `${score} PTS`;
    byId('demo-streak').textContent = `${streak} STREAK`;
    byId('demo-step').textContent = `${String(index + 1).padStart(2, '0')} / ${total}`;
    byId('demo-count').textContent = `QUESTION ${String(index + 1).padStart(2, '0')} OF ${total}`;
    byId('demo-prompt').textContent = question.prompt;
    byId('demo-progress-fill').style.width = `${((index + 1) / questions.length) * 100}%`;
    byId('demo-hint').textContent = 'Choose an answer to see why.';
    byId('demo-feedback-title').textContent = '';
    byId('demo-explanation').textContent = '';
    feedback.hidden = true;
    choices.replaceChildren();
    next.disabled = true;
    next.textContent = 'Choose an answer';

    question.choices.forEach((label, choiceIndex) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'demo-choice';
      const letter = document.createElement('span');
      letter.className = 'demo-letter';
      letter.textContent = String.fromCharCode(65 + choiceIndex);
      const text = document.createElement('span');
      text.textContent = label;
      const mark = document.createElement('span');
      mark.className = 'demo-mark';
      button.append(letter, text, mark);
      button.addEventListener('click', () => selectAnswer(choiceIndex));
      choices.append(button);
    });
  }

  function selectAnswer(selected) {
    if (answered) return;
    answered = true;
    const question = questions[index];
    if (selected === question.answer) {
      score += 100;
      streak += 1;
    } else {
      streak = 0;
    }
    byId('demo-score').textContent = `${score} PTS`;
    byId('demo-streak').textContent = `${streak} STREAK`;
    [...choices.children].forEach((button, choiceIndex) => {
      button.disabled = true;
      if (choiceIndex === question.answer) button.classList.add('correct');
      else if (choiceIndex === selected) button.classList.add('incorrect');
    });
    byId('demo-feedback-title').textContent = selected === question.answer ? 'That’s right.' : 'Not quite. Here’s the distinction.';
    byId('demo-explanation').textContent = question.explanation;
    feedback.hidden = false;
    byId('demo-hint').textContent = `${index + 1} of ${questions.length} answered`;
    next.disabled = false;
    next.textContent = index === questions.length - 1 ? 'Play the round again' : 'Next question';
  }

  next?.addEventListener('click', () => {
    if (!answered) return;
    if (index === questions.length - 1) {
      score = 0;
      streak = 0;
    }
    index = (index + 1) % questions.length;
    render();
  });
  render();
})();
