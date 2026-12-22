import { QuestionModel, SyncStateModel } from './models.js';

export const SYNC_CHANNEL_NAME = 'quiz-cinema-sync';
export const SYNC_STORAGE_KEY = 'quiz-cinema-state';

const quizCache = new Map();

export function createSyncChannel() {
  if (typeof BroadcastChannel === 'undefined') {
    return null;
  }
  return new BroadcastChannel(SYNC_CHANNEL_NAME);
}

export function saveSyncState(syncStateModel) {
  try {
    localStorage.setItem(
      SYNC_STORAGE_KEY,
      JSON.stringify(syncStateModel.toPayload())
    );
  } catch (err) {
    console.warn('Could not persist quiz sync state:', err);
  }
}

export function readSyncState() {
  try {
    const raw = localStorage.getItem(SYNC_STORAGE_KEY);
    return raw ? SyncStateModel.fromRaw(JSON.parse(raw)) : null;
  } catch (err) {
    console.warn('Could not read saved quiz state:', err);
    return null;
  }
}

export async function loadQuizQuestions(file) {
  if (quizCache.has(file)) {
    return quizCache.get(file);
  }
  const response = await fetch(file);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const raw = await response.json();
  const questions = raw.map((item) => QuestionModel.fromRaw(item));
  quizCache.set(file, questions);
  return questions;
}

export function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}
