import { SCREENS, CatalogModel, QuizSessionModel } from './models.js';
import {
  createSyncChannel,
  saveSyncState,
  loadQuizQuestions,
} from './shared.js';

const SCREEN_IDS = Object.values(SCREENS);
const syncChannel = createSyncChannel();
const session = new QuizSessionModel();

let catalog = new CatalogModel();

function getQuizIdFromUrl() {
  return new URLSearchParams(window.location.search).get('quiz');
}

function setQuizIdInUrl(quizId, { replace = false } = {}) {
  const url = new URL(window.location.href);
  if (quizId) {
    url.searchParams.set('quiz', quizId);
  } else {
    url.searchParams.delete('quiz');
  }
  const nextUrl = url.pathname + url.search + url.hash;
  const currUrl =
    window.location.pathname + window.location.search + window.location.hash;
  if (nextUrl === currUrl) return;
  const stateObj = { quiz: quizId || null };
  if (replace) {
    window.history.replaceState(stateObj, '', nextUrl);
  } else {
    window.history.pushState(stateObj, '', nextUrl);
  }
}

function publishState() {
  const syncState = session.toSyncState();
  saveSyncState(syncState);
  if (syncChannel) {
    syncChannel.postMessage(syncState.toPayload());
  }
}

function setHomeStatus(message = '', isError = false) {
  const statusEl = document.getElementById('home-status');
  if (!message) {
    statusEl.classList.add('hidden');
    statusEl.classList.remove('error');
    statusEl.textContent = '';
    return;
  }
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
  statusEl.classList.remove('hidden');
}

function renderActiveScreen() {
  SCREEN_IDS.forEach((id) => {
    document
      .getElementById(id)
      .classList.toggle('hidden', id !== session.screen);
  });
  publishState();
}

function showScreen(screenId) {
  session.setScreen(screenId);
  renderActiveScreen();
}

function showHomeScreen({ updateUrl = true } = {}) {
  if (updateUrl) {
    setQuizIdInUrl(null);
  }
  setHomeStatus('');
  showScreen(SCREENS.HOME);
}

function showIntroScreen() {
  showScreen(SCREENS.INTRO);
}

function showExample() {
  if (!session.quiz || !session.quiz.hasExample()) return;
  const example = session.quiz.example;
  document.getElementById('example-tagline').textContent =
    example.getFormattedTagline('"', '"');
  const posterImg = document.getElementById('example-poster');
  posterImg.src = example.getPosterUrl();
  posterImg.alt = example.answer;
  document.getElementById('example-answer').textContent =
    `Réponse : ${example.answer}`;
  showScreen(SCREENS.EXAMPLE);
}

function renderCatalog() {
  const container = document.getElementById('catalog-container');
  container.innerHTML = '';

  catalog.themes.forEach((group) => {
    const section = document.createElement('section');
    section.className = 'theme-section';

    const heading = document.createElement('h2');
    heading.className = 'theme-title';
    heading.textContent = `${group.icon ? `${group.icon} ` : ''}${group.theme}`;
    section.appendChild(heading);

    const grid = document.createElement('div');
    grid.className = 'quiz-grid';

    group.quizzes.forEach((quiz) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'quiz-card';
      card.addEventListener('click', () => startQuiz(quiz));

      const title = document.createElement('span');
      title.className = 'quiz-card-title';
      title.textContent = quiz.title;

      const desc = document.createElement('span');
      desc.className = 'quiz-card-desc';
      desc.textContent = quiz.description;

      const cta = document.createElement('span');
      cta.className = 'quiz-card-cta';
      cta.textContent = 'Jouer →';

      card.appendChild(title);
      card.appendChild(desc);
      card.appendChild(cta);
      grid.appendChild(card);
    });

    section.appendChild(grid);
    container.appendChild(section);
  });
}

async function loadCatalog() {
  setHomeStatus('Chargement des quiz...');
  try {
    const response = await fetch('./quiz/catalog.json');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    catalog = CatalogModel.fromRaw(await response.json());
    renderCatalog();
    setHomeStatus('');

    const initialQuizId = getQuizIdFromUrl();
    if (initialQuizId) {
      const initialQuiz = catalog.findQuizById(initialQuizId);
      if (initialQuiz) {
        await startQuiz(initialQuiz, { updateUrl: false });
      } else {
        setHomeStatus(
          `Quiz introuvable dans le catalogue : « ${initialQuizId} ».`,
          true
        );
        publishState();
      }
    } else {
      publishState();
    }
  } catch (err) {
    console.error('Failed to load catalog:', err);
    setHomeStatus(
      'Impossible de charger la liste des quiz disponibles.',
      true
    );
    publishState();
  }
}

async function startQuiz(quiz, { updateUrl = true } = {}) {
  if (session.isLoading) return;
  session.isLoading = true;

  const cards = document.querySelectorAll('.quiz-card');
  cards.forEach((card) => (card.disabled = true));
  setHomeStatus(`Chargement de « ${quiz.title} »...`);

  try {
    const questions = await loadQuizQuestions(quiz.file);
    quiz.setQuestions(questions);
    session.openQuiz(quiz);
    if (updateUrl) {
      setQuizIdInUrl(quiz.id);
    }
    setHomeStatus('');

    document.getElementById('intro-title').textContent = quiz.title;
    document.getElementById('intro-description').textContent = quiz.description;
    document.getElementById('intro-count').textContent =
      quiz.getFormattedCount();
    document
      .getElementById('intro-example-btn')
      .classList.toggle('hidden', !quiz.hasExample());

    renderActiveScreen();
  } catch (err) {
    console.error('Failed to load quiz data:', err);
    setHomeStatus(`Impossible de charger le quiz « ${quiz.title} ».`, true);
    publishState();
  } finally {
    session.isLoading = false;
    cards.forEach((card) => (card.disabled = false));
  }
}

function beginQuiz() {
  if (!session.canStart()) {
    showHomeScreen();
    return;
  }
  session.start();
  document.getElementById('q-quiz-title').textContent = session.quiz.title;
  renderCurrentQuestion();
  renderActiveScreen();
}

function renderCurrentQuestion() {
  const question = session.getCurrentQuestion();
  if (!question) return;

  document.getElementById('q-counter').textContent = session.getProgressLabel();
  document.getElementById('q-tagline').textContent =
    question.getFormattedTagline('"', '"');

  document.getElementById('action-buttons').style.display = 'block';
  document.getElementById('choices-container').style.display = 'none';
  document.getElementById('poster-container').style.display = 'none';

  const choicesContainer = document.getElementById('choices-container');
  choicesContainer.innerHTML = '';
  session.choiceOrder.forEach((choice) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice-btn';
    btn.textContent = choice;
    btn.addEventListener('click', () => handleChoiceSelection(choice));
    choicesContainer.appendChild(btn);
  });
}

function renderRevealedAnswer(question) {
  if (!question) return;
  document.getElementById('action-buttons').style.display = 'none';
  document.getElementById('choices-container').style.display = 'none';

  document.getElementById('answer-title').textContent =
    `Réponse : ${question.answer}`;
  const posterImg = document.getElementById('answer-poster');
  posterImg.src = question.getPosterUrl();
  posterImg.alt = question.answer;
  document.getElementById('poster-container').style.display = 'block';
}

function showChoices() {
  session.showChoices();
  document.getElementById('choices-container').style.display = 'flex';
  publishState();
}

function handleChoiceSelection(choice) {
  const question = session.answerWith(choice);
  renderRevealedAnswer(question);
  publishState();
}

function revealAnswer() {
  const question = session.revealAnswer();
  renderRevealedAnswer(question);
  publishState();
}

function nextQuestion() {
  if (session.advance()) {
    renderCurrentQuestion();
    publishState();
  } else {
    document.getElementById('end-quiz-title').textContent = session.quiz
      ? session.quiz.title
      : '';
    document.getElementById('end-score').textContent =
      session.getFinalScoreLabel();
    renderActiveScreen();
  }
}

function bindEvents() {
  document.querySelectorAll('[data-action="go-home"]').forEach((el) => {
    el.addEventListener('click', () => showHomeScreen());
  });
  document
    .getElementById('intro-example-btn')
    .addEventListener('click', showExample);
  document.querySelectorAll('[data-action="begin-quiz"]').forEach((el) => {
    el.addEventListener('click', beginQuiz);
  });
  document
    .querySelector('[data-action="show-intro"]')
    .addEventListener('click', showIntroScreen);
  document
    .querySelector('[data-action="show-choices"]')
    .addEventListener('click', showChoices);
  document
    .querySelector('[data-action="reveal-answer"]')
    .addEventListener('click', revealAnswer);
  document
    .querySelector('[data-action="next-question"]')
    .addEventListener('click', nextQuestion);

  if (syncChannel) {
    syncChannel.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'REQUEST_STATE') {
        publishState();
      }
    });
  }

  window.addEventListener('popstate', () => {
    const quizId = getQuizIdFromUrl();
    if (quizId) {
      const quiz = catalog.findQuizById(quizId);
      if (quiz) {
        startQuiz(quiz, { updateUrl: false });
      } else {
        showHomeScreen({ updateUrl: false });
        setHomeStatus(
          `Quiz introuvable dans le catalogue : « ${quizId} ».`,
          true
        );
      }
    } else {
      showHomeScreen({ updateUrl: false });
    }
  });
}

bindEvents();
loadCatalog();
