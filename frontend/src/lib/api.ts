import type { ApiHealth, DiscussionItem, LearnerNoteRecord, LearnerProgressRecord } from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

const LEARNER_ID_KEY = 'robostudio_learner_id';
const LOCAL_CACHE_KEY = 'robostudio_local_state_v1';

export function getOrCreateLearnerId(): string {
  let id = localStorage.getItem(LEARNER_ID_KEY);
  if (!id) {
    id = `learner_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(LEARNER_ID_KEY, id);
  }
  return id;
}

export function setCustomLearnerId(newId: string): string {
  const clean = newId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || getOrCreateLearnerId();
  localStorage.setItem(LEARNER_ID_KEY, clean);
  return clean;
}

interface LocalCache {
  progress: Record<string, LearnerProgressRecord>;
  notes: Record<string, LearnerNoteRecord>;
  bookmarks: string[];
}

function readLocalCache(): LocalCache {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (raw) return JSON.parse(raw) as LocalCache;
  } catch {
    // ignore corrupted storage
  }
  return { progress: {}, notes: {}, bookmarks: [] };
}

function writeLocalCache(cache: LocalCache) {
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchApiHealth(retries = 2): Promise<ApiHealth> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(`${API_BASE}/api/health`, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        return (await res.json()) as ApiHealth;
      }
    } catch {
      // Render free tier may be waking up from cold start
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  return {
    status: 'offline',
    service: 'ros2-arduino-academy-api',
    storage: 'offline',
    timestamp: new Date().toISOString(),
  };
}

export async function fetchLearnerState(learnerId: string): Promise<{
  progress: Record<string, LearnerProgressRecord>;
  notes: Record<string, LearnerNoteRecord>;
  bookmarks: string[];
  synced: boolean;
}> {
  const local = readLocalCache();
  try {
    const res = await fetch(`${API_BASE}/api/learner/${encodeURIComponent(learnerId)}/state`);
    if (!res.ok) throw new Error('Failed to fetch learner state');
    const data = (await res.json()) as {
      progress: LearnerProgressRecord[];
      notes: LearnerNoteRecord[];
      bookmarks: string[];
    };

    const progressMap: Record<string, LearnerProgressRecord> = { ...local.progress };
    for (const item of data.progress) {
      progressMap[item.lesson_slug] = item;
    }
    const notesMap: Record<string, LearnerNoteRecord> = { ...local.notes };
    for (const item of data.notes) {
      notesMap[item.lesson_slug] = item;
    }
    const bookmarksSet = new Set<string>([...local.bookmarks, ...data.bookmarks]);
    const merged = {
      progress: progressMap,
      notes: notesMap,
      bookmarks: Array.from(bookmarksSet),
    };
    writeLocalCache(merged);
    return { ...merged, synced: true };
  } catch {
    return { ...local, synced: false };
  }
}

export async function saveLessonProgress(
  learnerId: string,
  lessonSlug: string,
  completed: boolean,
  quizScore = 0
): Promise<LearnerProgressRecord> {
  const local = readLocalCache();
  const optimistic: LearnerProgressRecord = {
    lesson_slug: lessonSlug,
    completed,
    quiz_score: Math.max(local.progress[lessonSlug]?.quiz_score || 0, quizScore),
    updated_at: new Date().toISOString(),
  };
  local.progress[lessonSlug] = optimistic;
  writeLocalCache(local);

  try {
    const res = await fetch(`${API_BASE}/api/learner/${encodeURIComponent(learnerId)}/progress`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lessonSlug, completed, quizScore }),
    });
    if (res.ok) {
      const data = (await res.json()) as { record: LearnerProgressRecord };
      local.progress[lessonSlug] = data.record;
      writeLocalCache(local);
      return data.record;
    }
  } catch {
    // keep optimistic local state
  }
  return optimistic;
}

export async function saveLessonNote(
  learnerId: string,
  lessonSlug: string,
  content: string
): Promise<{ record: LearnerNoteRecord; synced: boolean }> {
  const local = readLocalCache();
  const optimistic: LearnerNoteRecord = {
    lesson_slug: lessonSlug,
    content,
    updated_at: new Date().toISOString(),
  };
  local.notes[lessonSlug] = optimistic;
  writeLocalCache(local);

  try {
    const res = await fetch(`${API_BASE}/api/learner/${encodeURIComponent(learnerId)}/notes`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lessonSlug, content }),
    });
    if (res.ok) {
      const data = (await res.json()) as { note: LearnerNoteRecord };
      local.notes[lessonSlug] = data.note;
      writeLocalCache(local);
      return { record: data.note, synced: true };
    }
  } catch {
    // offline fallback
  }
  return { record: optimistic, synced: false };
}

export async function toggleLessonBookmark(
  learnerId: string,
  lessonSlug: string
): Promise<{ bookmarked: boolean }> {
  const local = readLocalCache();
  const exists = local.bookmarks.includes(lessonSlug);
  const nextBookmarked = !exists;
  local.bookmarks = nextBookmarked
    ? [...local.bookmarks, lessonSlug]
    : local.bookmarks.filter((s) => s !== lessonSlug);
  writeLocalCache(local);

  try {
    const res = await fetch(`${API_BASE}/api/learner/${encodeURIComponent(learnerId)}/bookmarks/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lessonSlug }),
    });
    if (res.ok) {
      return (await res.json()) as { bookmarked: boolean };
    }
  } catch {
    // keep optimistic local state
  }
  return { bookmarked: nextBookmarked };
}

export async function fetchDiscussions(lessonSlug: string): Promise<DiscussionItem[]> {
  try {
    const res = await fetch(
      `${API_BASE}/api/discussions?lessonSlug=${encodeURIComponent(lessonSlug)}`
    );
    if (!res.ok) throw new Error('Failed to fetch discussions');
    const data = (await res.json()) as { discussions: DiscussionItem[] };
    return data.discussions;
  } catch {
    return [];
  }
}

export async function postDiscussion(payload: {
  lessonSlug: string;
  authorName: string;
  question: string;
  codeSnippet?: string;
}): Promise<DiscussionItem | null> {
  try {
    const res = await fetch(`${API_BASE}/api/discussions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { discussion: DiscussionItem };
    return data.discussion;
  } catch {
    return null;
  }
}

const PRACTICE_CACHE_KEY = 'robostudio_practice_v1';

function readPracticeCache(): Record<string, import('../types').PracticeAttemptRecord> {
  try {
    const raw = localStorage.getItem(PRACTICE_CACHE_KEY);
    if (raw) return JSON.parse(raw) as Record<string, import('../types').PracticeAttemptRecord>;
  } catch {
    // ignore
  }
  return {};
}

function writePracticeCache(map: Record<string, import('../types').PracticeAttemptRecord>) {
  try {
    localStorage.setItem(PRACTICE_CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export async function fetchPracticeAttempts(
  learnerId: string
): Promise<Record<string, import('../types').PracticeAttemptRecord>> {
  const local = readPracticeCache();
  try {
    const res = await fetch(`${API_BASE}/api/learner/${encodeURIComponent(learnerId)}/practice`);
    if (!res.ok) throw new Error('Failed to fetch practice attempts');
    const data = (await res.json()) as {
      attempts: import('../types').PracticeAttemptRecord[];
    };
    const merged: Record<string, import('../types').PracticeAttemptRecord> = { ...local };
    for (const item of data.attempts) {
      merged[item.question_id] = item;
    }
    writePracticeCache(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function savePracticeAttempt(
  learnerId: string,
  questionId: string,
  selectedIndex: number,
  isCorrect: boolean
): Promise<import('../types').PracticeAttemptRecord> {
  const local = readPracticeCache();
  const optimistic: import('../types').PracticeAttemptRecord = {
    question_id: questionId,
    selected_index: selectedIndex,
    is_correct: isCorrect,
    updated_at: new Date().toISOString(),
  };
  local[questionId] = optimistic;
  writePracticeCache(local);

  try {
    const res = await fetch(`${API_BASE}/api/learner/${encodeURIComponent(learnerId)}/practice`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId, selectedIndex, isCorrect }),
    });
    if (res.ok) {
      const data = (await res.json()) as { attempt: import('../types').PracticeAttemptRecord };
      local[questionId] = data.attempt;
      writePracticeCache(local);
      return data.attempt;
    }
  } catch {
    // keep optimistic local cache
  }
  return optimistic;
}

export async function resetPracticeAttempts(learnerId: string): Promise<void> {
  writePracticeCache({});
  try {
    await fetch(`${API_BASE}/api/learner/${encodeURIComponent(learnerId)}/practice`, {
      method: 'DELETE',
    });
  } catch {
    // ignore offline reset error
  }
}
