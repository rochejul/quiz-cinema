import { SyncStateModel } from './models.js';
import {
  SYNC_STORAGE_KEY,
  createSyncChannel,
  readSyncState,
  loadQuizQuestions,
  createEl,
} from './shared.js';

const CHOICE_LETTERS = ['A', 'B', 'C', 'D'];
const syncChannel = createSyncChannel();

let latestState = null;
let syncMode = 'waiting'; // 'waiting' | 'restored' | 'live'
let loadedQuizFile = null;
let renderToken = 0;

function updateSyncPill() {
  const pill = document.getElementById('sync-pill');
  pill.className = 'pill';
  if (syncMode === 'live') {
    pill.classList.add('sync-live');
    pill.textContent = '● Synchronisé';
  } else if (syncMode === 'restored') {
    pill.classList.add('sync-restored');
    pill.textContent = '● État restauré';
  } else {
    pill.textContent = '● En attente';
  }
}

function buildQuestionCard(
  question,
  { heading, isPreview = false, stateModel = null }
) {
  const card = createEl('section', isPreview ? 'card preview' : 'card');

  const header = createEl('div', 'card-header');
  header.appendChild(createEl('h2', 'card-title', heading));

  if (!isPreview && stateModel) {
    const badges = createEl('div', 'status-badges');
    badges.appendChild(
      createEl(
        'span',
        stateModel.choicesShown ? 'badge on' : 'badge',
        stateModel.choicesShown ? 'Choix affichés' : 'Choix masqués'
      )
    );
    badges.appendChild(
      createEl(
        'span',
        stateModel.answerRevealed ? 'badge revealed' : 'badge',
        stateModel.answerRevealed ? 'Réponse révélée' : 'Réponse masquée'
      )
    );
    header.appendChild(badges);
  }
  card.appendChild(header);

  card.appendChild(createEl('p', 'tagline', question.getFormattedTagline()));

  const answerRow = createEl('div', 'answer-row');
  if (question.hasPoster()) {
    const img = document.createElement('img');
    img.className = 'poster-thumb';
    img.decoding = 'async';
    img.src = question.getPosterUrl();
    img.alt = question.answer;
    answerRow.appendChild(img);
  }

  const answerDetails = createEl('div');
  answerDetails.appendChild(createEl('div', 'answer-label', 'Bonne réponse'));
  answerDetails.appendChild(createEl('p', 'answer-value', question.answer));

  const hostInfo = question.host;
  if (hostInfo && hostInfo.hasMeta()) {
    const chips = createEl('div', 'meta-chips');
    if (hostInfo.year) {
      chips.appendChild(createEl('span', 'meta-chip', `📅 ${hostInfo.year}`));
    }
    if (hostInfo.director) {
      chips.appendChild(
        createEl('span', 'meta-chip', `🎬 ${hostInfo.director}`)
      );
    }
    if (hostInfo.cast.length > 0) {
      chips.appendChild(
        createEl('span', 'meta-chip', `👥 ${hostInfo.formattedCast()}`)
      );
    }
    answerDetails.appendChild(chips);
  }
  answerRow.appendChild(answerDetails);
  card.appendChild(answerRow);

  const playerOrder =
    !isPreview && stateModel ? stateModel.choiceOrder : null;
  const orderedChoices = question.getOrderedChoices(playerOrder);
  if (orderedChoices.length > 0) {
    card.appendChild(
      createEl(
        'div',
        'section-label',
        playerOrder && playerOrder.length > 0
          ? 'Propositions (ordre affiché aux joueurs)'
          : 'Propositions'
      )
    );
    const list = createEl('ul', 'choices-list');
    orderedChoices.forEach((choice, idx) => {
      const isCorrect = question.isCorrectAnswer(choice);
      const isWrongSelected =
        !isPreview &&
        stateModel &&
        stateModel.isWrongSelected(choice, question);
      const isCorrectSelected =
        !isPreview &&
        stateModel &&
        stateModel.isCorrectSelected(choice, question);

      const li = createEl(
        'li',
        `choice-item${isCorrect ? ' correct' : ''}${isWrongSelected ? ' wrong-selected' : ''}`
      );

      const left = createEl('span', 'choice-left');
      left.appendChild(
        createEl('span', 'choice-letter', CHOICE_LETTERS[idx] || idx + 1)
      );
      left.appendChild(createEl('span', '', choice));
      li.appendChild(left);

      if (isCorrect) {
        li.appendChild(
          createEl(
            'span',
            'choice-tag ok',
            isCorrectSelected ? '✓ Choisie' : '✓ Réponse'
          )
        );
      } else if (isWrongSelected) {
        li.appendChild(createEl('span', 'choice-tag selected', '✗ Choisie'));
      }

      list.appendChild(li);
    });
    card.appendChild(list);
  }

  if (hostInfo && hostInfo.hasExtraContent()) {
    const hostBox = createEl('div', 'host-box');
    if (hostInfo.hasHints()) {
      hostBox.appendChild(
        createEl(
          'div',
          'section-label section-label-top',
          '💡 Indices supplémentaires'
        )
      );
      const ul = createEl('ul');
      hostInfo.hints.forEach((hint) => {
        ul.appendChild(createEl('li', '', hint));
      });
      hostBox.appendChild(ul);
    }
    if (hostInfo.hasInfo()) {
      hostBox.appendChild(
        createEl(
          'p',
          hostInfo.hasHints() ? 'host-info' : 'host-info host-info-standalone',
          `ℹ️ ${hostInfo.info}`
        )
      );
    }
    card.appendChild(hostBox);
  }

  return card;
}

function buildSimpleCard(heading, title, paragraphs) {
  const card = createEl('section', 'card');
  const header = createEl('div', 'card-header');
  header.appendChild(createEl('h2', 'card-title', heading));
  card.appendChild(header);
  if (title) {
    card.appendChild(createEl('h3', '', title));
  }
  paragraphs.forEach((text) => {
    card.appendChild(createEl('p', 'card-text', text));
  });
  return card;
}

function renderWaitingState() {
  const content = document.getElementById('host-content');
  content.innerHTML = '';
  const card = createEl('section', 'card empty-card');
  card.appendChild(createEl('h2', '', 'En attente d’une partie en cours'));
  card.appendChild(
    createEl(
      'p',
      '',
      'Ouvrez le quiz dans un autre onglet ou une autre fenêtre du même navigateur et sélectionnez un quiz : cette vue animateur se mettra automatiquement à jour.'
    )
  );
  const link = createEl(
    'a',
    'btn-secondary btn-link btn-host empty-card-cta',
    '🎬 Ouvrir la page du quiz'
  );
  link.href = './index.html';
  link.target = 'quiz-cinema-player';
  card.appendChild(link);
  content.appendChild(card);
}

async function renderState(stateModel) {
  const myToken = ++renderToken;
  updateSyncPill();

  const quizTitleEl = document.getElementById('host-quiz-title');
  const screenPill = document.getElementById('screen-pill');
  const scorePill = document.getElementById('score-pill');
  const content = document.getElementById('host-content');

  if (!stateModel || !stateModel.hasActiveQuiz()) {
    quizTitleEl.textContent = 'Page d’accueil affichée aux joueurs';
    screenPill.classList.remove('hidden');
    screenPill.textContent = 'Accueil';
    scorePill.classList.add('hidden');
    renderWaitingState();
    return;
  }

  const quiz = stateModel.quiz;
  quizTitleEl.textContent = quiz.title;
  screenPill.classList.remove('hidden');
  screenPill.textContent = stateModel.getScreenLabel();

  if (stateModel.shouldShowScore()) {
    scorePill.classList.remove('hidden');
    scorePill.textContent = stateModel.getFormattedScore();
  } else {
    scorePill.classList.add('hidden');
  }

  if (loadedQuizFile !== quiz.file) {
    content.innerHTML = '';
    content.appendChild(
      buildSimpleCard('Chargement', quiz.title, [
        'Chargement des données et indices du quiz…',
      ])
    );
    try {
      const questions = await loadQuizQuestions(quiz.file);
      if (myToken !== renderToken) return;
      quiz.setQuestions(questions);
      loadedQuizFile = quiz.file;
    } catch (err) {
      console.error('Failed to load quiz data for host view:', err);
      if (myToken !== renderToken) return;
      content.innerHTML = '';
      content.appendChild(
        buildSimpleCard('Erreur', quiz.title, [
          `Impossible de charger le fichier ${quiz.file}.`,
        ])
      );
      return;
    }
  } else {
    // Re-attach cached questions to the fresh SyncStateModel's QuizModel
    const questions = await loadQuizQuestions(quiz.file);
    if (myToken !== renderToken) return;
    quiz.setQuestions(questions);
  }

  content.innerHTML = '';

  if (stateModel.isIntroScreen()) {
    const grid = createEl('div', 'grid');
    grid.appendChild(
      buildSimpleCard('Écran actuel : Présentation', quiz.title, [
        quiz.description,
        `${quiz.getFormattedCount()} prête${quiz.getQuestionCount() > 1 ? 's' : ''}.`,
        'Les joueurs sont sur l’écran de présentation. Préparez la première question ci-contre.',
      ])
    );
    const firstQuestion = quiz.getQuestionAt(0);
    if (firstQuestion) {
      grid.appendChild(
        buildQuestionCard(firstQuestion, {
          heading: `Aperçu — Question 1 / ${quiz.getQuestionCount()}`,
          isPreview: true,
        })
      );
    }
    content.appendChild(grid);
    return;
  }

  if (stateModel.isExampleScreen()) {
    const grid = createEl('div', 'grid');
    if (quiz.hasExample()) {
      grid.appendChild(
        buildQuestionCard(quiz.example, {
          heading: 'Écran actuel : Exemple officiel',
          isPreview: true,
        })
      );
    } else {
      grid.appendChild(
        buildSimpleCard('Écran actuel : Exemple', quiz.title, [
          'Aucun exemple défini pour ce quiz.',
        ])
      );
    }
    const firstQuestion = quiz.getQuestionAt(0);
    if (firstQuestion) {
      grid.appendChild(
        buildQuestionCard(firstQuestion, {
          heading: `Aperçu — Question 1 / ${quiz.getQuestionCount()}`,
          isPreview: true,
        })
      );
    }
    content.appendChild(grid);
    return;
  }

  if (stateModel.isQuestionScreen()) {
    const currQ = quiz.getQuestionAt(stateModel.currentIndex);
    const nextQ = quiz.getNextQuestionAfter(stateModel.currentIndex);
    const grid = createEl('div', 'grid');

    if (currQ) {
      grid.appendChild(
        buildQuestionCard(currQ, {
          heading: `Question actuelle — ${stateModel.getQuestionNumber()} / ${quiz.getQuestionCount()}`,
          isPreview: false,
          stateModel,
        })
      );
    }

    if (nextQ) {
      grid.appendChild(
        buildQuestionCard(nextQ, {
          heading: `Prochaine question — ${stateModel.getNextQuestionNumber()} / ${quiz.getQuestionCount()}`,
          isPreview: true,
        })
      );
    } else {
      grid.appendChild(
        buildSimpleCard('Prochaine étape', '🏁 Dernière question en cours !', [
          'Il n’y a plus de question suivante.',
          'Le clic sur « Question suivante » affichera l’écran de score final.',
        ])
      );
    }

    content.appendChild(grid);
    return;
  }

  if (stateModel.isEndScreen()) {
    content.appendChild(
      buildSimpleCard(
        'Quiz terminé 🎉',
        `${quiz.title} — ${stateModel.getFormattedScore()}`,
        [
          'Les joueurs voient actuellement l’écran de fin de quiz.',
          'Ils peuvent rejouer ce quiz ou revenir à l’accueil pour en choisir un autre.',
        ]
      )
    );
    return;
  }

  renderWaitingState();
}

function applyIncomingState(rawState, sourceMode) {
  const nextState =
    rawState instanceof SyncStateModel
      ? rawState
      : SyncStateModel.fromRaw(rawState);
  if (!nextState || !nextState.isNewerOrEqualThan(latestState)) {
    return;
  }
  latestState = nextState;
  syncMode = sourceMode;
  renderState(nextState);
}

const savedState = readSyncState();
if (savedState) {
  applyIncomingState(savedState, 'restored');
} else {
  renderWaitingState();
}

if (syncChannel) {
  syncChannel.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'STATE_UPDATE') {
      applyIncomingState(event.data, 'live');
    }
  });
  syncChannel.postMessage({ type: 'REQUEST_STATE' });
}

window.addEventListener('storage', (event) => {
  if (event.key === SYNC_STORAGE_KEY && event.newValue) {
    try {
      applyIncomingState(JSON.parse(event.newValue), 'live');
    } catch (err) {
      console.warn('Invalid storage sync payload:', err);
    }
  }
});
