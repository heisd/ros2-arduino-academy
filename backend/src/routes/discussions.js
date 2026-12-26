import { Router } from 'express';
import { getPool, getFallbackStore } from '../db/pool.js';

const router = Router();

// GET /api/discussions?lessonSlug=...
router.get('/', async (req, res, next) => {
  try {
    const { lessonSlug } = req.query;
    const pool = getPool();

    if (pool) {
      if (lessonSlug && typeof lessonSlug === 'string') {
        const { rows } = await pool.query(
          `SELECT id, lesson_slug, author_name, question, code_snippet, created_at
           FROM lesson_discussions
           WHERE lesson_slug = $1
           ORDER BY created_at DESC
           LIMIT 50`,
          [lessonSlug.slice(0, 120)]
        );
        return res.json({ discussions: rows });
      }
      const { rows } = await pool.query(
        `SELECT id, lesson_slug, author_name, question, code_snippet, created_at
         FROM lesson_discussions
         ORDER BY created_at DESC
         LIMIT 50`
      );
      return res.json({ discussions: rows });
    }

    const store = getFallbackStore();
    const list = lessonSlug
      ? store.discussions.filter((d) => d.lesson_slug === lessonSlug)
      : store.discussions;
    return res.json({
      discussions: [...list].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/discussions
router.post('/', async (req, res, next) => {
  try {
    const { lessonSlug, authorName, question, codeSnippet = '' } = req.body || {};
    if (!lessonSlug || !authorName || !question) {
      return res.status(400).json({ error: 'lessonSlug, authorName, and question are required' });
    }

    const slug = String(lessonSlug).trim().slice(0, 120);
    const author = String(authorName).trim().slice(0, 80);
    const body = String(question).trim().slice(0, 2000);
    const snippet = String(codeSnippet).trim().slice(0, 2000);

    if (!author || !body) {
      return res.status(400).json({ error: 'authorName and question cannot be empty' });
    }

    const pool = getPool();
    if (pool) {
      const { rows } = await pool.query(
        `INSERT INTO lesson_discussions (lesson_slug, author_name, question, code_snippet)
         VALUES ($1, $2, $3, $4)
         RETURNING id, lesson_slug, author_name, question, code_snippet, created_at`,
        [slug, author, body, snippet]
      );
      return res.status(201).json({ discussion: rows[0] });
    }

    const store = getFallbackStore();
    const item = {
      id: store.nextDiscussionId++,
      lesson_slug: slug,
      author_name: author,
      question: body,
      code_snippet: snippet,
      created_at: new Date().toISOString(),
    };
    store.discussions.unshift(item);
    return res.status(201).json({ discussion: item });
  } catch (err) {
    next(err);
  }
});

export default router;
