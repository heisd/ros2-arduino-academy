import { Router } from 'express';
import { getPool, getFallbackStore } from '../db/pool.js';

const router = Router();

function sanitizeLearnerId(raw) {
  if (!raw || typeof raw !== 'string') return 'guest-default';
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'guest-default';
}

// GET /api/learner/:learnerId/state — Fetch progress, notes, and bookmarks
router.get('/:learnerId/state', async (req, res, next) => {
  try {
    const learnerId = sanitizeLearnerId(req.params.learnerId);
    const pool = getPool();

    if (pool) {
      const [progressRes, notesRes, bookmarksRes] = await Promise.all([
        pool.query(
          'SELECT lesson_slug, completed, quiz_score, updated_at FROM learner_progress WHERE learner_id = $1',
          [learnerId]
        ),
        pool.query(
          'SELECT lesson_slug, content, updated_at FROM learner_notes WHERE learner_id = $1',
          [learnerId]
        ),
        pool.query(
          'SELECT lesson_slug, created_at FROM lesson_bookmarks WHERE learner_id = $1',
          [learnerId]
        ),
      ]);

      return res.json({
        learnerId,
        progress: progressRes.rows,
        notes: notesRes.rows,
        bookmarks: bookmarksRes.rows.map((r) => r.lesson_slug),
      });
    }

    const store = getFallbackStore();
    const progress = [];
    for (const [key, val] of store.progress.entries()) {
      if (key.startsWith(`${learnerId}:`)) progress.push(val);
    }
    const notes = [];
    for (const [key, val] of store.notes.entries()) {
      if (key.startsWith(`${learnerId}:`)) notes.push(val);
    }
    const bookmarks = [];
    for (const key of store.bookmarks.values()) {
      if (key.startsWith(`${learnerId}:`)) bookmarks.push(key.slice(learnerId.length + 1));
    }

    return res.json({ learnerId, progress, notes, bookmarks });
  } catch (err) {
    next(err);
  }
});

// PUT /api/learner/:learnerId/progress — Upsert completion & quiz score
router.put('/:learnerId/progress', async (req, res, next) => {
  try {
    const learnerId = sanitizeLearnerId(req.params.learnerId);
    const { lessonSlug, completed = true, quizScore = 0 } = req.body || {};

    if (!lessonSlug || typeof lessonSlug !== 'string') {
      return res.status(400).json({ error: 'lessonSlug is required' });
    }

    const slug = lessonSlug.slice(0, 120);
    const score = Number.isFinite(Number(quizScore)) ? Math.max(0, Math.min(100, Number(quizScore))) : 0;
    const isCompleted = Boolean(completed);
    const pool = getPool();

    if (pool) {
      const { rows } = await pool.query(
        `INSERT INTO learner_progress (learner_id, lesson_slug, completed, quiz_score, updated_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (learner_id, lesson_slug)
         DO UPDATE SET completed = EXCLUDED.completed, quiz_score = GREATEST(learner_progress.quiz_score, EXCLUDED.quiz_score), updated_at = NOW()
         RETURNING lesson_slug, completed, quiz_score, updated_at`,
        [learnerId, slug, isCompleted, score]
      );
      return res.json({ saved: true, record: rows[0] });
    }

    const store = getFallbackStore();
    const existing = store.progress.get(`${learnerId}:${slug}`);
    const record = {
      lesson_slug: slug,
      completed: isCompleted,
      quiz_score: Math.max(existing?.quiz_score || 0, score),
      updated_at: new Date().toISOString(),
    };
    store.progress.set(`${learnerId}:${slug}`, record);
    return res.json({ saved: true, record });
  } catch (err) {
    next(err);
  }
});

// PUT /api/learner/:learnerId/notes — Upsert personal study notes
router.put('/:learnerId/notes', async (req, res, next) => {
  try {
    const learnerId = sanitizeLearnerId(req.params.learnerId);
    const { lessonSlug, content = '' } = req.body || {};

    if (!lessonSlug || typeof lessonSlug !== 'string') {
      return res.status(400).json({ error: 'lessonSlug is required' });
    }

    const slug = lessonSlug.slice(0, 120);
    const safeContent = String(content).slice(0, 8000);
    const pool = getPool();

    if (pool) {
      const { rows } = await pool.query(
        `INSERT INTO learner_notes (learner_id, lesson_slug, content, updated_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (learner_id, lesson_slug)
         DO UPDATE SET content = EXCLUDED.content, updated_at = NOW()
         RETURNING lesson_slug, content, updated_at`,
        [learnerId, slug, safeContent]
      );
      return res.json({ saved: true, note: rows[0] });
    }

    const store = getFallbackStore();
    const note = {
      lesson_slug: slug,
      content: safeContent,
      updated_at: new Date().toISOString(),
    };
    store.notes.set(`${learnerId}:${slug}`, note);
    return res.json({ saved: true, note });
  } catch (err) {
    next(err);
  }
});

// POST /api/learner/:learnerId/bookmarks/toggle — Toggle lesson bookmark
router.post('/:learnerId/bookmarks/toggle', async (req, res, next) => {
  try {
    const learnerId = sanitizeLearnerId(req.params.learnerId);
    const { lessonSlug } = req.body || {};

    if (!lessonSlug || typeof lessonSlug !== 'string') {
      return res.status(400).json({ error: 'lessonSlug is required' });
    }

    const slug = lessonSlug.slice(0, 120);
    const pool = getPool();

    if (pool) {
      const existing = await pool.query(
        'SELECT id FROM lesson_bookmarks WHERE learner_id = $1 AND lesson_slug = $2',
        [learnerId, slug]
      );
      if (existing.rows.length > 0) {
        await pool.query(
          'DELETE FROM lesson_bookmarks WHERE learner_id = $1 AND lesson_slug = $2',
          [learnerId, slug]
        );
        return res.json({ bookmarked: false, lessonSlug: slug });
      }
      await pool.query(
        'INSERT INTO lesson_bookmarks (learner_id, lesson_slug) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [learnerId, slug]
      );
      return res.json({ bookmarked: true, lessonSlug: slug });
    }

    const store = getFallbackStore();
    const key = `${learnerId}:${slug}`;
    if (store.bookmarks.has(key)) {
      store.bookmarks.delete(key);
      return res.json({ bookmarked: false, lessonSlug: slug });
    }
    store.bookmarks.add(key);
    return res.json({ bookmarked: true, lessonSlug: slug });
  } catch (err) {
    next(err);
  }
});

// GET /api/learner/:learnerId/practice — Fetch all quiz practice attempts
router.get('/:learnerId/practice', async (req, res, next) => {
  try {
    const learnerId = sanitizeLearnerId(req.params.learnerId);
    const pool = getPool();

    if (pool) {
      const { rows } = await pool.query(
        'SELECT question_id, selected_index, is_correct, updated_at FROM learner_practice_attempts WHERE learner_id = $1',
        [learnerId]
      );
      return res.json({ learnerId, attempts: rows });
    }

    const store = getFallbackStore();
    const attempts = [];
    for (const [key, val] of store.practice.entries()) {
      if (key.startsWith(`${learnerId}:`)) attempts.push(val);
    }
    return res.json({ learnerId, attempts });
  } catch (err) {
    next(err);
  }
});

// PUT /api/learner/:learnerId/practice — Upsert a single practice answer
router.put('/:learnerId/practice', async (req, res, next) => {
  try {
    const learnerId = sanitizeLearnerId(req.params.learnerId);
    const { questionId, selectedIndex, isCorrect } = req.body || {};

    if (!questionId || typeof questionId !== 'string' || !Number.isInteger(selectedIndex)) {
      return res.status(400).json({ error: 'questionId and integer selectedIndex are required' });
    }

    const qid = questionId.slice(0, 120);
    const correct = Boolean(isCorrect);
    const pool = getPool();

    if (pool) {
      const { rows } = await pool.query(
        `INSERT INTO learner_practice_attempts (learner_id, question_id, selected_index, is_correct, updated_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (learner_id, question_id)
         DO UPDATE SET selected_index = EXCLUDED.selected_index, is_correct = EXCLUDED.is_correct, updated_at = NOW()
         RETURNING question_id, selected_index, is_correct, updated_at`,
        [learnerId, qid, selectedIndex, correct]
      );
      return res.json({ saved: true, attempt: rows[0] });
    }

    const store = getFallbackStore();
    const attempt = {
      question_id: qid,
      selected_index: selectedIndex,
      is_correct: correct,
      updated_at: new Date().toISOString(),
    };
    store.practice.set(`${learnerId}:${qid}`, attempt);
    return res.json({ saved: true, attempt });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/learner/:learnerId/practice — Reset practice history for learner
router.delete('/:learnerId/practice', async (req, res, next) => {
  try {
    const learnerId = sanitizeLearnerId(req.params.learnerId);
    const pool = getPool();

    if (pool) {
      await pool.query('DELETE FROM learner_practice_attempts WHERE learner_id = $1', [learnerId]);
      return res.json({ cleared: true });
    }

    const store = getFallbackStore();
    for (const key of Array.from(store.practice.keys())) {
      if (key.startsWith(`${learnerId}:`)) store.practice.delete(key);
    }
    return res.json({ cleared: true });
  } catch (err) {
    next(err);
  }
});

export default router;
