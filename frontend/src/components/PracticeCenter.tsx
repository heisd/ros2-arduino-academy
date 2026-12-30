import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  RotateCcw,
  Shuffle,
  XCircle,
} from 'lucide-react';
import { ALL_LESSONS, TRACKS, getTrackMeta } from '../data/curriculum';
import { ALL_PRACTICE_QUESTIONS, type PracticeQuestion } from '../data/practiceBank';
import type { Difficulty, PracticeAttemptRecord, TrackId } from '../types';
import { InlineText } from './InlineText';

interface PracticeCenterProps {
  attempts: Record<string, PracticeAttemptRecord>;
  onRecordAttempt: (questionId: string, selectedIndex: number, isCorrect: boolean) => void;
  onResetAll: () => void;
  onBackHome: () => void;
  onOpenLesson: (slug: string) => void;
}

type PracticeMode = 'free' | 'exam';
type StatusFilter = 'all' | 'wrong' | 'unanswered';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const PracticeCenter: React.FC<PracticeCenterProps> = ({
  attempts,
  onRecordAttempt,
  onResetAll,
  onBackHome,
  onOpenLesson,
}) => {
  const [mode, setMode] = useState<PracticeMode>('free');
  const [trackFilter, setTrackFilter] = useState<'all' | TrackId>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | Difficulty>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [currentIdx, setCurrentIdx] = useState(0);

  // Mock Exam state (15 randomized questions)
  const [examQuestions, setExamQuestions] = useState<PracticeQuestion[]>([]);
  const [examAnswers, setExamAnswers] = useState<Record<string, number>>({});
  const [examIdx, setExamIdx] = useState(0);
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [examElapsedSec, setExamElapsedSec] = useState(0);

  const lessonBySlug = useMemo(
    () => new Map(ALL_LESSONS.map((l) => [l.slug, l])),
    []
  );

  // Overall stats across the entire bank
  const stats = useMemo(() => {
    let answered = 0;
    let correct = 0;
    let wrong = 0;
    for (const q of ALL_PRACTICE_QUESTIONS) {
      const rec = attempts[q.id];
      if (!rec) continue;
      answered++;
      if (rec.is_correct) correct++;
      else wrong++;
    }
    const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 0;
    return { total: ALL_PRACTICE_QUESTIONS.length, answered, correct, wrong, accuracy };
  }, [attempts]);

  const filteredQuestions = useMemo(() => {
    return ALL_PRACTICE_QUESTIONS.filter((q) => {
      if (trackFilter !== 'all' && q.track !== trackFilter) return false;
      if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) return false;
      const rec = attempts[q.id];
      if (statusFilter === 'wrong' && (!rec || rec.is_correct)) return false;
      if (statusFilter === 'unanswered' && rec) return false;
      return true;
    });
  }, [trackFilter, difficultyFilter, statusFilter, attempts]);

  useEffect(() => {
    setCurrentIdx((idx) =>
      filteredQuestions.length === 0 ? 0 : Math.min(idx, filteredQuestions.length - 1)
    );
  }, [filteredQuestions.length]);

  const currentQuestion = filteredQuestions[currentIdx] || null;
  const currentAttempt = currentQuestion ? attempts[currentQuestion.id] : undefined;

  // Keyboard shortcuts in free practice mode (1-4 to pick option, Left/Right to navigate)
  useEffect(() => {
    if (mode !== 'free' || !currentQuestion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'ArrowRight' && currentIdx < filteredQuestions.length - 1) {
        setCurrentIdx((i) => i + 1);
      } else if (e.key === 'ArrowLeft' && currentIdx > 0) {
        setCurrentIdx((i) => i - 1);
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        const optIdx = Number(e.key) - 1;
        if (optIdx < currentQuestion.options.length) {
          onRecordAttempt(currentQuestion.id, optIdx, optIdx === currentQuestion.correctIndex);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, currentQuestion, currentIdx, filteredQuestions.length, onRecordAttempt]);

  // Exam timer
  useEffect(() => {
    if (mode !== 'exam' || examSubmitted || examQuestions.length === 0) return;
    const id = window.setInterval(() => {
      setExamElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, examSubmitted, examQuestions.length]);

  const startMockExam = (scopeTrack: 'all' | TrackId = trackFilter) => {
    const pool =
      scopeTrack === 'all'
        ? ALL_PRACTICE_QUESTIONS
        : ALL_PRACTICE_QUESTIONS.filter((q) => q.track === scopeTrack);
    const chosen = shuffleArray(pool).slice(0, Math.min(15, pool.length));
    setExamQuestions(chosen);
    setExamAnswers({});
    setExamIdx(0);
    setExamSubmitted(false);
    setExamElapsedSec(0);
    setMode('exam');
  };

  const handleSubmitExam = () => {
    for (const q of examQuestions) {
      const sel = examAnswers[q.id];
      if (sel !== undefined) {
        onRecordAttempt(q.id, sel, sel === q.correctIndex);
      }
    }
    setExamSubmitted(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const examSummary = useMemo(() => {
    if (!examSubmitted || examQuestions.length === 0) return null;
    let correct = 0;
    const byTrack: Record<TrackId, { total: number; correct: number }> = {
      ros2: { total: 0, correct: 0 },
      arduino: { total: 0, correct: 0 },
      embedded: { total: 0, correct: 0 },
      bridge: { total: 0, correct: 0 },
    };
    for (const q of examQuestions) {
      byTrack[q.track].total++;
      if (examAnswers[q.id] === q.correctIndex) {
        correct++;
        byTrack[q.track].correct++;
      }
    }
    const score = Math.round((correct / examQuestions.length) * 100);
    return { score, correct, total: examQuestions.length, byTrack };
  }, [examSubmitted, examQuestions, examAnswers]);

  const currentExamQ = examQuestions[examIdx] || null;

  return (
    <main className="lesson-view" id="practice-center-page">
      <div className="container">
        <div className="lesson-breadcrumb">
          <button type="button" className="back-btn" onClick={onBackHome} id="practice-back-home-btn">
            <ArrowLeft size={15} />
            返回首页
          </button>

          <div className="segmented-control" role="tablist" aria-label="练习模式切换">
            <button
              type="button"
              id="mode-free-btn"
              className={`segment-btn ${mode === 'free' ? 'active' : ''}`}
              onClick={() => setMode('free')}
            >
              自由刷题 ({ALL_PRACTICE_QUESTIONS.length} 题)
            </button>
            <button
              type="button"
              id="mode-exam-btn"
              className={`segment-btn ${mode === 'exam' ? 'active' : ''}`}
              onClick={() => {
                if (examQuestions.length === 0) startMockExam('all');
                else setMode('exam');
              }}
            >
              模拟综合测验 (15 题)
            </button>
          </div>
        </div>

        <header className="lesson-hero" style={{ marginBottom: 24 }}>
          <p className="eyebrow">Practice & Certification Studio</p>
          <h1 className="lesson-hero-title">ROS 2、Arduino 与嵌入式实战题库</h1>
          <p className="lesson-hero-summary">
            精选 {ALL_PRACTICE_QUESTIONS.length} 道覆盖 DDS/QoS、Nav2、MoveIt 2、Arduino 硬件、总线协议、FreeRTOS、CAN、FOC 与软硬协同的工程实战题。支持自动记录错题本（云端同步 Neon）、直达对应源码课程复盘，以及 15 题随机模拟考卷。
          </p>
        </header>

        {mode === 'free' ? (
          <>
            {/* Filters */}
            <div className="practice-filter-bar">
              <div className="segmented-control" role="tablist" aria-label="按方向筛题">
                <button
                  type="button"
                  className={`segment-btn ${trackFilter === 'all' ? 'active' : ''}`}
                  onClick={() => { setTrackFilter('all'); setCurrentIdx(0); }}
                >
                  全部 ({ALL_PRACTICE_QUESTIONS.length})
                </button>
                {TRACKS.map((t) => {
                  const cnt = ALL_PRACTICE_QUESTIONS.filter((q) => q.track === t.id).length;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={`segment-btn ${trackFilter === t.id ? 'active' : ''}`}
                      onClick={() => { setTrackFilter(t.id); setCurrentIdx(0); }}
                    >
                      {t.shortName} ({cnt})
                    </button>
                  );
                })}
              </div>

              <div className="difficulty-chips">
                {(['all', '入门', '进阶', '实战'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    className={`filter-chip ${difficultyFilter === lvl ? 'active' : ''}`}
                    onClick={() => { setDifficultyFilter(lvl); setCurrentIdx(0); }}
                  >
                    {lvl === 'all' ? '全部难度' : lvl}
                  </button>
                ))}
                <button
                  type="button"
                  id="filter-wrong-only-btn"
                  className={`filter-chip ${statusFilter === 'wrong' ? 'wrong-active' : ''}`}
                  onClick={() => {
                    setStatusFilter((s) => (s === 'wrong' ? 'all' : 'wrong'));
                    setCurrentIdx(0);
                  }}
                >
                  错题本 ({stats.wrong})
                </button>
                <button
                  type="button"
                  className={`filter-chip ${statusFilter === 'unanswered' ? 'active' : ''}`}
                  onClick={() => {
                    setStatusFilter((s) => (s === 'unanswered' ? 'all' : 'unanswered'));
                    setCurrentIdx(0);
                  }}
                >
                  未作答 ({stats.total - stats.answered})
                </button>
              </div>
            </div>

            <div className="practice-layout">
              {/* Left Focus Question Card */}
              <div className="practice-main-card">
                {currentQuestion ? (
                  <>
                    <div className="practice-q-head">
                      <div className="lesson-num-track">
                        <span className="lesson-num">
                          Q{String(currentIdx + 1).padStart(2, '0')} / {filteredQuestions.length}
                        </span>
                        <span className={`track-chip ${currentQuestion.track}`}>
                          {getTrackMeta(currentQuestion.track).shortName}
                        </span>
                        <span className="concept-tag">{currentQuestion.difficulty}</span>
                        <span className="concept-tag">{currentQuestion.topicTag}</span>
                      </div>
                      <span className="practice-kbd-tip">快捷键 1–4 答题 · ←/→ 切题</span>
                    </div>

                    <h2 className="practice-q-stem">
                      <InlineText text={currentQuestion.question} />
                    </h2>

                    {currentQuestion.codeSnippet && (
                      <pre className="practice-code-box">{currentQuestion.codeSnippet}</pre>
                    )}

                    <div className="practice-options">
                      {currentQuestion.options.map((opt, idx) => {
                        const isPicked = currentAttempt?.selected_index === idx;
                        const isRight = idx === currentQuestion.correctIndex;
                        let cls = 'practice-opt';
                        if (currentAttempt) {
                          if (isRight) cls += ' correct';
                          else if (isPicked) cls += ' wrong';
                        }
                        return (
                          <button
                            key={idx}
                            type="button"
                            className={cls}
                            onClick={() =>
                              onRecordAttempt(
                                currentQuestion.id,
                                idx,
                                idx === currentQuestion.correctIndex
                              )
                            }
                          >
                            <span className="practice-opt-letter">
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="practice-opt-text">
                              <InlineText text={opt} />
                            </span>
                            {currentAttempt && isRight && (
                              <CheckCircle2 size={18} color="var(--accent-green)" style={{ flexShrink: 0 }} />
                            )}
                            {currentAttempt && isPicked && !isRight && (
                              <XCircle size={18} color="#d93025" style={{ flexShrink: 0 }} />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {currentAttempt && (
                      <div className={`practice-feedback ${currentAttempt.is_correct ? 'ok' : 'err'}`}>
                        <div className="practice-feedback-title">
                          {currentAttempt.is_correct
                            ? '回答正确！已记录掌握状态'
                            : `回答有误，正确答案是 ${String.fromCharCode(65 + currentQuestion.correctIndex)}（已自动收入错题本）`}
                        </div>
                        <p className="practice-feedback-body">
                          <InlineText text={currentQuestion.explanation} />
                        </p>
                        {lessonBySlug.get(currentQuestion.lessonSlug) && (
                          <button
                            type="button"
                            className="practice-lesson-link"
                            onClick={() => onOpenLesson(currentQuestion.lessonSlug)}
                          >
                            <BookOpen size={14} />
                            复盘对应源码课：{lessonBySlug.get(currentQuestion.lessonSlug)?.number}{' '}
                            {lessonBySlug.get(currentQuestion.lessonSlug)?.title}
                            <ArrowRight size={14} />
                          </button>
                        )}
                      </div>
                    )}

                    <div className="practice-nav-bar">
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ height: 40, fontSize: 13.5 }}
                        disabled={currentIdx === 0}
                        onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                      >
                        <ArrowLeft size={15} />
                        上一题
                      </button>

                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ height: 40, fontSize: 13.5 }}
                        onClick={() => {
                          if (filteredQuestions.length <= 1) return;
                          let next = Math.floor(Math.random() * filteredQuestions.length);
                          if (next === currentIdx) next = (next + 1) % filteredQuestions.length;
                          setCurrentIdx(next);
                        }}
                      >
                        <Shuffle size={14} />
                        随机一题
                      </button>

                      <button
                        type="button"
                        className="btn-primary"
                        style={{ height: 40, fontSize: 13.5 }}
                        disabled={currentIdx >= filteredQuestions.length - 1}
                        onClick={() =>
                          setCurrentIdx((i) => Math.min(filteredQuestions.length - 1, i + 1))
                        }
                      >
                        下一题
                        <ArrowRight size={15} />
                      </button>
                    </div>
                  </>
                ) : (
                  <div style={{ textAlign: 'center', padding: '56px 20px' }}>
                    <p style={{ fontSize: 16, fontWeight: 600, margin: '0 0 8px' }}>
                      当前筛选条件下暂无题目
                    </p>
                    <p style={{ fontSize: 14, color: 'var(--ink-secondary)', margin: '0 0 18px' }}>
                      {statusFilter === 'wrong'
                        ? '太棒了，你的错题本目前是空的！'
                        : '试试切换到「全部」查看全部 61 道实战题目。'}
                    </p>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ height: 38, fontSize: 13.5 }}
                      onClick={() => {
                        setTrackFilter('all');
                        setDifficultyFilter('all');
                        setStatusFilter('all');
                        setCurrentIdx(0);
                      }}
                    >
                      重置筛选条件
                    </button>
                  </div>
                )}
              </div>

              {/* Right Sidebar: Score Summary & Question Sheet */}
              <aside className="practice-sidebar">
                <div className="practice-stats-card">
                  <div className="practice-stats-grid">
                    <div className="practice-stat-cell">
                      <span className="practice-stat-val">{stats.answered}/{stats.total}</span>
                      <span className="practice-stat-lbl">已作答</span>
                    </div>
                    <div className="practice-stat-cell">
                      <span className="practice-stat-val" style={{ color: 'var(--accent-blue)' }}>
                        {stats.accuracy}%
                      </span>
                      <span className="practice-stat-lbl">正确率</span>
                    </div>
                    <div className="practice-stat-cell">
                      <span className="practice-stat-val" style={{ color: '#d93025' }}>
                        {stats.wrong}
                      </span>
                      <span className="practice-stat-lbl">错题本</span>
                    </div>
                  </div>

                  <div className="progress-track" style={{ width: '100%', marginTop: 14 }}>
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.round((stats.answered / stats.total) * 100)}%` }}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ height: 36, fontSize: 12.5, flex: 1, padding: '0 12px' }}
                      onClick={() => startMockExam(trackFilter)}
                    >
                      <Award size={14} />
                      开始 15 题模拟考
                    </button>
                    {stats.answered > 0 && (
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ height: 36, fontSize: 12.5, padding: '0 12px' }}
                        onClick={onResetAll}
                        title="清空所有刷题记录"
                      >
                        <RotateCcw size={13} />
                        重置
                      </button>
                    )}
                  </div>
                </div>

                <div className="practice-sheet-card">
                  <div className="practice-sheet-head">
                    <span>答题卡（点击跳题）</span>
                    <span>{filteredQuestions.length} 题</span>
                  </div>
                  <div className="practice-sheet-grid">
                    {filteredQuestions.map((q, idx) => {
                      const rec = attempts[q.id];
                      let cls = 'sheet-cell';
                      if (idx === currentIdx) cls += ' current';
                      if (rec) cls += rec.is_correct ? ' right' : ' wrong';
                      return (
                        <button
                          key={q.id}
                          type="button"
                          className={cls}
                          onClick={() => setCurrentIdx(idx)}
                          title={`${q.topicTag} (${q.difficulty})`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </aside>
            </div>
          </>
        ) : (
          /* Mock Exam Mode (15 randomized questions) */
          <div className="exam-shell">
            {examSubmitted && examSummary ? (
              <div className="exam-report">
                <div className="exam-report-hero">
                  <div>
                    <span className="eyebrow">Mock Exam Report</span>
                    <h2 className="exam-score-big">{examSummary.score} 分</h2>
                    <p style={{ margin: '6px 0 0', color: 'var(--ink-secondary)', fontSize: 15 }}>
                      答对 {examSummary.correct} / {examSummary.total} 题 · 用时 {formatElapsed(examElapsedSec)} ·{' '}
                      <strong>
                        {examSummary.score >= 80
                          ? '优秀！具备扎实的机器人全栈工程功底'
                          : examSummary.score >= 60
                          ? '良好！建议复盘下方错题对应的源码课程'
                          : '继续加油！点击错题直达对应源码精讲巩固基础'}
                      </strong>
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ height: 40, fontSize: 13.5 }}
                      onClick={() => startMockExam('all')}
                    >
                      <Shuffle size={14} />
                      再抽一套 15 题新卷
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ height: 40, fontSize: 13.5 }}
                      onClick={() => {
                        setMode('free');
                        setStatusFilter('wrong');
                        setCurrentIdx(0);
                      }}
                    >
                      进入错题本复盘
                    </button>
                  </div>
                </div>

                <div className="exam-track-grid">
                  {TRACKS.map((t) => {
                    const b = examSummary.byTrack[t.id];
                    if (b.total === 0) return null;
                    const pct = Math.round((b.correct / b.total) * 100);
                    return (
                      <div className="exam-track-box" key={t.id}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                          <strong>{t.name}</strong>
                          <span>{b.correct}/{b.total} ({pct}%)</span>
                        </div>
                        <div className="progress-track" style={{ width: '100%' }}>
                          <div className="progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="exam-review-list">
                  {examQuestions.map((q, idx) => {
                    const picked = examAnswers[q.id];
                    const isRight = picked === q.correctIndex;
                    const lesson = lessonBySlug.get(q.lessonSlug);
                    return (
                      <div key={q.id} className={`exam-review-item ${isRight ? 'ok' : 'err'}`}>
                        <div className="practice-q-head" style={{ marginBottom: 8 }}>
                          <div className="lesson-num-track">
                            <span className="lesson-num">#{idx + 1}</span>
                            <span className={`track-chip ${q.track}`}>{getTrackMeta(q.track).shortName}</span>
                            <span style={{ fontSize: 12.5, fontWeight: 600, color: isRight ? 'var(--accent-green)' : '#d93025' }}>
                              {isRight ? '答对' : picked === undefined ? '未作答' : `选了 ${String.fromCharCode(65 + picked)} · 正确答案 ${String.fromCharCode(65 + q.correctIndex)}`}
                            </span>
                          </div>
                          {lesson && (
                            <button
                              type="button"
                              className="practice-lesson-link"
                              style={{ marginTop: 0 }}
                              onClick={() => onOpenLesson(lesson.slug)}
                            >
                              查看第 {lesson.number} 课源码 <ArrowRight size={13} />
                            </button>
                          )}
                        </div>
                        <p style={{ fontWeight: 600, margin: '0 0 6px', fontSize: 14.5 }}>
                          <InlineText text={q.question} />
                        </p>
                        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                          解析：<InlineText text={q.explanation} />
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : currentExamQ ? (
              <div className="practice-main-card">
                <div className="practice-q-head">
                  <div className="lesson-num-track">
                    <span className="lesson-num">
                      模拟考题 {examIdx + 1} / {examQuestions.length}
                    </span>
                    <span className={`track-chip ${currentExamQ.track}`}>
                      {getTrackMeta(currentExamQ.track).shortName}
                    </span>
                    <span className="concept-tag">{currentExamQ.difficulty}</span>
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontFamily: 'var(--font-mono)', color: 'var(--ink-secondary)' }}>
                    <Clock size={14} />
                    {formatElapsed(examElapsedSec)}
                  </div>
                </div>

                <div className="progress-track" style={{ width: '100%', marginBottom: 20 }}>
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.round(
                        (Object.keys(examAnswers).length / examQuestions.length) * 100
                      )}%`,
                    }}
                  />
                </div>

                <h2 className="practice-q-stem">
                  <InlineText text={currentExamQ.question} />
                </h2>

                {currentExamQ.codeSnippet && (
                  <pre className="practice-code-box">{currentExamQ.codeSnippet}</pre>
                )}

                <div className="practice-options">
                  {currentExamQ.options.map((opt, idx) => {
                    const selected = examAnswers[currentExamQ.id] === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        className={`practice-opt ${selected ? 'selected-exam' : ''}`}
                        onClick={() =>
                          setExamAnswers((prev) => ({ ...prev, [currentExamQ.id]: idx }))
                        }
                      >
                        <span className="practice-opt-letter">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="practice-opt-text">
                          <InlineText text={opt} />
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="practice-nav-bar">
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: 40, fontSize: 13.5 }}
                    disabled={examIdx === 0}
                    onClick={() => setExamIdx((i) => Math.max(0, i - 1))}
                  >
                    <ArrowLeft size={15} />
                    上一题
                  </button>

                  <span style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                    已答 {Object.keys(examAnswers).length} / {examQuestions.length} 题
                  </span>

                  {examIdx < examQuestions.length - 1 ? (
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ height: 40, fontSize: 13.5 }}
                      onClick={() => setExamIdx((i) => i + 1)}
                    >
                      下一题
                      <ArrowRight size={15} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      id="submit-mock-exam-btn"
                      className="btn-primary"
                      style={{ height: 40, fontSize: 13.5 }}
                      onClick={handleSubmitExam}
                    >
                      交卷并查看评估报告
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </main>
  );
};
