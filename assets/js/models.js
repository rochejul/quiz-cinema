export const SCREENS = Object.freeze({
  HOME: 'home-screen',
  INTRO: 'intro-screen',
  EXAMPLE: 'example-screen',
  QUESTION: 'question-screen',
  END: 'end-screen',
});

const SCREEN_LABELS = Object.freeze({
  [SCREENS.HOME]: 'Accueil',
  [SCREENS.INTRO]: 'Présentation',
  [SCREENS.EXAMPLE]: 'Exemple',
  [SCREENS.QUESTION]: 'En jeu',
  [SCREENS.END]: 'Terminé',
});

export class HostInfoModel {
  constructor({ year = null, director = '', cast = [], hints = [], info = '' }) {
    this.year = year;
    this.director = director;
    this.cast = Array.isArray(cast) ? cast : [];
    this.hints = Array.isArray(hints) ? hints : [];
    this.info = info || '';
  }

  static fromRaw(raw) {
    if (!raw || typeof raw !== 'object') return null;
    return new HostInfoModel(raw);
  }

  hasMeta() {
    return Boolean(this.year || this.director || this.cast.length > 0);
  }

  hasHints() {
    return this.hints.length > 0;
  }

  hasInfo() {
    return Boolean(this.info);
  }

  hasExtraContent() {
    return this.hasHints() || this.hasInfo();
  }

  formattedCast() {
    return this.cast.join(', ');
  }
}

export class QuestionModel {
  constructor({
    tagline = '',
    answer = '',
    poster = null,
    choices = [],
    host = null,
  }) {
    this.tagline = tagline;
    this.answer = answer;
    this.poster =
      typeof poster === 'string' ? { src: poster, base64: '' } : poster;
    this.choices = Array.isArray(choices) ? choices : [];
    this.host =
      host instanceof HostInfoModel ? host : HostInfoModel.fromRaw(host);
  }

  static fromRaw(raw) {
    if (!raw || typeof raw !== 'object') return null;
    return new QuestionModel(raw);
  }

  hasPoster() {
    return Boolean(this.getPosterUrl());
  }

  getPosterUrl() {
    return this.poster?.base64 || this.poster?.src || '';
  }

  hasChoices() {
    return this.choices.length > 0;
  }

  isCorrectAnswer(choice) {
    return choice === this.answer;
  }

  getShuffledChoices() {
    return [...this.choices].sort(() => Math.random() - 0.5);
  }

  getOrderedChoices(order = null) {
    return Array.isArray(order) && order.length > 0 ? order : this.choices;
  }

  getFormattedTagline(open = '« ', close = ' »') {
    return `${open}${this.tagline}${close}`;
  }
}

export class QuizModel {
  constructor({
    id = '',
    title = '',
    description = '',
    file = '',
    example = null,
    questions = [],
  }) {
    this.id = id;
    this.title = title;
    this.description = description;
    this.file = file;
    this.example =
      example instanceof QuestionModel
        ? example
        : QuestionModel.fromRaw(example);
    this.questions = Array.isArray(questions)
      ? questions.map((q) =>
          q instanceof QuestionModel ? q : QuestionModel.fromRaw(q)
        )
      : [];
  }

  static fromCatalog(raw) {
    if (!raw || typeof raw !== 'object') return null;
    return new QuizModel(raw);
  }

  hasExample() {
    return Boolean(this.example);
  }

  setQuestions(rawQuestions) {
    this.questions = Array.isArray(rawQuestions)
      ? rawQuestions.map((q) =>
          q instanceof QuestionModel ? q : QuestionModel.fromRaw(q)
        )
      : [];
  }

  getQuestionCount() {
    return this.questions.length;
  }

  getFormattedCount() {
    const count = this.getQuestionCount();
    return `${count} question${count > 1 ? 's' : ''}`;
  }

  getQuestionAt(index) {
    return this.questions[index] || null;
  }

  getNextQuestionAfter(index) {
    return this.questions[index + 1] || null;
  }

  toSyncSummary() {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      file: this.file,
      example: this.example
        ? {
            tagline: this.example.tagline,
            answer: this.example.answer,
            poster: this.example.getPosterUrl(),
          }
        : null,
    };
  }
}

export class CatalogModel {
  constructor(themes = []) {
    this.themes = Array.isArray(themes)
      ? themes.map((group) => ({
          ...group,
          quizzes: Array.isArray(group.quizzes)
            ? group.quizzes.map((q) => QuizModel.fromCatalog(q))
            : [],
        }))
      : [];
  }

  static fromRaw(rawThemes) {
    return new CatalogModel(rawThemes);
  }

  findQuizById(quizId) {
    if (!quizId) return null;
    for (const group of this.themes) {
      const found = group.quizzes.find((q) => q.id === quizId);
      if (found) return found;
    }
    return null;
  }
}

export class SyncStateModel {
  constructor({
    screen = SCREENS.HOME,
    quiz = null,
    currentIndex = 0,
    total = 0,
    choicesShown = false,
    answerRevealed = false,
    choiceOrder = [],
    selectedChoice = null,
    score = 0,
    updatedAt = Date.now(),
  } = {}) {
    this.screen = screen;
    this.quiz = quiz instanceof QuizModel ? quiz : QuizModel.fromCatalog(quiz);
    this.currentIndex = currentIndex;
    this.total = total;
    this.choicesShown = Boolean(choicesShown);
    this.answerRevealed = Boolean(answerRevealed);
    this.choiceOrder = Array.isArray(choiceOrder) ? choiceOrder : [];
    this.selectedChoice = selectedChoice || null;
    this.score = score;
    this.updatedAt = updatedAt;
  }

  static fromRaw(raw) {
    if (!raw || typeof raw !== 'object') return null;
    return new SyncStateModel(raw);
  }

  isHomeScreen() {
    return this.screen === SCREENS.HOME;
  }

  isIntroScreen() {
    return this.screen === SCREENS.INTRO;
  }

  isExampleScreen() {
    return this.screen === SCREENS.EXAMPLE;
  }

  isQuestionScreen() {
    return this.screen === SCREENS.QUESTION;
  }

  isEndScreen() {
    return this.screen === SCREENS.END;
  }

  hasActiveQuiz() {
    return Boolean(this.quiz) && !this.isHomeScreen();
  }

  shouldShowScore() {
    return this.isQuestionScreen() || this.isEndScreen();
  }

  getQuestionNumber() {
    return this.currentIndex + 1;
  }

  getNextQuestionNumber() {
    return this.currentIndex + 2;
  }

  getScreenLabel() {
    if (this.isQuestionScreen() && this.total > 0) {
      return `Question ${this.getQuestionNumber()} / ${this.total}`;
    }
    return SCREEN_LABELS[this.screen] || this.screen;
  }

  getFormattedScore() {
    return `Score : ${this.score} / ${this.total}`;
  }

  isNewerOrEqualThan(other) {
    if (!other || !this.updatedAt || !other.updatedAt) return true;
    return this.updatedAt >= other.updatedAt;
  }

  isCorrectSelected(choice, question) {
    return (
      Boolean(this.selectedChoice) &&
      this.selectedChoice === choice &&
      question.isCorrectAnswer(choice)
    );
  }

  isWrongSelected(choice, question) {
    return (
      Boolean(this.selectedChoice) &&
      this.selectedChoice === choice &&
      !question.isCorrectAnswer(choice)
    );
  }

  toPayload() {
    return {
      type: 'STATE_UPDATE',
      screen: this.screen,
      quiz: this.quiz ? this.quiz.toSyncSummary() : null,
      currentIndex: this.currentIndex,
      total: this.total,
      choicesShown: this.choicesShown,
      answerRevealed: this.answerRevealed,
      choiceOrder: this.choiceOrder,
      selectedChoice: this.selectedChoice,
      score: this.score,
      updatedAt: this.updatedAt,
    };
  }
}

export class QuizSessionModel {
  constructor() {
    this.screen = SCREENS.HOME;
    this.quiz = null;
    this.currentIndex = 0;
    this.score = 0;
    this.choicesShown = false;
    this.answerRevealed = false;
    this.choiceOrder = [];
    this.selectedChoice = null;
    this.isLoading = false;
  }

  setScreen(screen) {
    this.screen = screen;
  }

  openQuiz(quiz) {
    this.quiz = quiz;
    this.currentIndex = 0;
    this.score = 0;
    this.choicesShown = false;
    this.answerRevealed = false;
    this.choiceOrder = [];
    this.selectedChoice = null;
    this.screen = SCREENS.INTRO;
  }

  canStart() {
    return Boolean(this.quiz) && this.quiz.getQuestionCount() > 0;
  }

  start() {
    this.currentIndex = 0;
    this.score = 0;
    this.loadCurrentQuestion();
    this.screen = SCREENS.QUESTION;
  }

  getCurrentQuestion() {
    return this.quiz ? this.quiz.getQuestionAt(this.currentIndex) : null;
  }

  loadCurrentQuestion() {
    const q = this.getCurrentQuestion();
    this.choicesShown = false;
    this.answerRevealed = false;
    this.selectedChoice = null;
    this.choiceOrder = q ? q.getShuffledChoices() : [];
    return q;
  }

  showChoices() {
    this.choicesShown = true;
  }

  answerWith(choice) {
    const q = this.getCurrentQuestion();
    this.selectedChoice = choice;
    if (q && q.isCorrectAnswer(choice)) {
      this.score++;
    }
    this.answerRevealed = true;
    return q;
  }

  revealAnswer() {
    this.answerRevealed = true;
    return this.getCurrentQuestion();
  }

  advance() {
    this.currentIndex++;
    if (this.quiz && this.currentIndex < this.quiz.getQuestionCount()) {
      this.loadCurrentQuestion();
      return true;
    }
    this.screen = SCREENS.END;
    return false;
  }

  getProgressLabel() {
    const total = this.quiz ? this.quiz.getQuestionCount() : 0;
    return `Question ${this.currentIndex + 1} / ${total}`;
  }

  getFinalScoreLabel() {
    const total = this.quiz ? this.quiz.getQuestionCount() : 0;
    return `${this.score} / ${total}`;
  }

  toSyncState() {
    return new SyncStateModel({
      screen: this.screen,
      quiz: this.quiz,
      currentIndex: this.currentIndex,
      total: this.quiz ? this.quiz.getQuestionCount() : 0,
      choicesShown: this.choicesShown,
      answerRevealed: this.answerRevealed,
      choiceOrder: this.choiceOrder,
      selectedChoice: this.selectedChoice,
      score: this.score,
      updatedAt: Date.now(),
    });
  }
}
