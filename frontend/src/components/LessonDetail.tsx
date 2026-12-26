import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  MessageSquare,
  NotebookPen,
  Send,
  Terminal,
} from 'lucide-react';
import type { DiscussionItem, Lesson } from '../types';
import { getTrackMeta } from '../data/curriculum';
import { CodeStudio } from './CodeStudio';
import { InlineText } from './InlineText';
import { fetchDiscussions, postDiscussion } from '../lib/api';

interface LessonDetailProps {
  lesson: Lesson;
  isCompleted: boolean;
  isBookmarked: boolean;
  initialNote: string;
  onBack: () => void;
  onToggleComplete: (slug: string, quizScore?: number) => void;
  onToggleBookmark: (slug: string) => void;
  onSaveNote: (slug: string, content: string) => Promise<boolean>;
  onSelectLesson: (slug: string) => void;
  prevLesson?: Lesson;
  nextLesson?: Lesson;
}

export const LessonDetail: React.FC<LessonDetailProps> = ({
  lesson,
  isCompleted,
  isBookmarked,
  initialNote,
  onBack,
  onToggleComplete,
  onToggleBookmark,
  onSaveNote,
  onSelectLesson,
  prevLesson,
  nextLesson,
}) => {
  const track = getTrackMeta(lesson.track);
  const [noteText, setNoteText] = useState(initialNote);
  const [noteStatus, setNoteStatus] = useState<string>('');
  const [copiedCmdIdx, setCopiedCmdIdx] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  // Q&A discussions backed by Render + Neon PostgreSQL
  const [discussions, setDiscussions] = useState<DiscussionItem[]>([]);
  const [authorName, setAuthorName] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    setNoteText(initialNote);
  }, [initialNote, lesson.slug]);

  useEffect(() => {
    setNoteStatus('');
    setAnswers({});
    let active = true;
    fetchDiscussions(lesson.slug).then((rows) => {
      if (active) setDiscussions(rows);
    });
    return () => {
      active = false;
    };
  }, [lesson.slug]);

  const handleCopyCommand = async (cmd: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmdIdx(idx);
      setTimeout(() => setCopiedCmdIdx(null), 1600);
    } catch {
      // ignore
    }
  };

  const handleSaveNoteClick = async () => {
    setNoteStatus('正在保存...');
    const synced = await onSaveNote(lesson.slug, noteText);
    setNoteStatus(synced ? '已同步至云端数据库 (Neon)' : '已保存到本地浏览器缓存');
  };

  const handleSelectOption = (questionId: string, optIdx: number) => {
    const next = { ...answers, [questionId]: optIdx };
    setAnswers(next);

    // Compute score if all questions answered
    const allAnswered = lesson.quiz.every((q) => next[q.id] !== undefined);
    if (allAnswered) {
      const correctCount = lesson.quiz.filter((q) => next[q.id] === q.correctIndex).length;
      const score = Math.round((correctCount / lesson.quiz.length) * 100);
      if (score === 100 && !isCompleted) {
        onToggleComplete(lesson.slug, score);
      }
    }
  };

  const handleSubmitDiscussion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || !questionText.trim()) return;
    setPosting(true);
    const created = await postDiscussion({
      lessonSlug: lesson.slug,
      authorName: authorName.trim(),
      question: questionText.trim(),
      codeSnippet: codeSnippet.trim(),
    });
    setPosting(false);
    if (created) {
      setDiscussions((prev) => [created, ...prev]);
      setQuestionText('');
      setCodeSnippet('');
    }
  };

  return (
    <main className="lesson-view">
      <div className="container">
        <div className="lesson-breadcrumb">
          <button type="button" className="back-btn" onClick={onBack} id="back-to-catalog-btn">
            <ArrowLeft size={15} />
            返回全部课程
          </button>

          <div className="lesson-header-actions">
            <button
              type="button"
              id="bookmark-lesson-btn"
              className={`pill-action ${isBookmarked ? 'bookmarked' : ''}`}
              onClick={() => onToggleBookmark(lesson.slug)}
            >
              <Bookmark size={14} fill={isBookmarked ? 'currentColor' : 'none'} />
              {isBookmarked ? '已收藏' : '收藏本节'}
            </button>
            <button
              type="button"
              id="complete-lesson-btn"
              className={`pill-action ${isCompleted ? 'completed' : ''}`}
              onClick={() => onToggleComplete(lesson.slug)}
            >
              <CheckCircle2 size={15} />
              {isCompleted ? '已掌握本课' : '标记为已掌握'}
            </button>
          </div>
        </div>

        <header className="lesson-hero">
          <div className="lesson-num-track">
            <span className="lesson-num">LESSON {lesson.number}</span>
            <span className={`track-chip ${lesson.track}`}>{track.name}</span>
            <span className="concept-tag">{lesson.difficulty} · {lesson.duration}</span>
          </div>
          <h1 className="lesson-hero-title">{lesson.title}</h1>
          <p className="lesson-hero-summary">
            <InlineText text={lesson.summary} />
          </p>
        </header>

        {/* Architecture Flow Visualizer */}
        <section className="flow-strip" aria-label="系统数据流架构">
          <p className="flow-strip-label">系统数据流与信号架构</p>
          <div className="flow-nodes">
            {lesson.architectureFlow.map((node, idx) => (
              <React.Fragment key={node.id}>
                <div className="flow-node">
                  <div className="flow-node-title">{node.label}</div>
                  <div className="flow-node-sub">{node.sublabel}</div>
                </div>
                {idx < lesson.architectureFlow.length - 1 && (
                  <ArrowRight size={18} className="flow-arrow" />
                )}
              </React.Fragment>
            ))}
          </div>
        </section>

        {/* Interactive Code Studio */}
        <CodeStudio files={lesson.files} />

        {/* Wiring & Terminal & Quiz & Notes */}
        <div className="detail-blocks">
          {lesson.wiring && lesson.wiring.length > 0 && (
            <section className="detail-card full">
              <h2 className="detail-card-title">
                <Cpu size={18} />
                硬件引脚接线与电气规范
              </h2>
              <table className="wiring-table">
                <thead>
                  <tr>
                    <th>外设 / 模块引脚</th>
                    <th>主控 MCU 引脚</th>
                    <th>信号类型</th>
                    <th>工程注意事项</th>
                  </tr>
                </thead>
                <tbody>
                  {lesson.wiring.map((row, idx) => (
                    <tr key={idx}>
                      <td><strong>{row.modulePin}</strong></td>
                      <td><code>{row.mcuPin}</code></td>
                      <td>{row.signalType}</td>
                      <td>{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          <section className="detail-card">
            <h2 className="detail-card-title">
              <Terminal size={18} />
              编译、烧录与终端调试命令
            </h2>
            <div className="cmd-list">
              {lesson.terminalCommands.map((item, idx) => (
                <div className="cmd-item" key={idx}>
                  <div className="cmd-label">
                    <span>{item.label}</span>
                    <button
                      type="button"
                      className="copy-btn"
                      onClick={() => handleCopyCommand(item.command, idx)}
                    >
                      {copiedCmdIdx === idx ? <Check size={12} /> : <Copy size={12} />}
                      {copiedCmdIdx === idx ? '已复制' : '复制'}
                    </button>
                  </div>
                  <div className="cmd-code">$ {item.command}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="detail-card">
            <h2 className="detail-card-title">
              <CheckCircle2 size={18} />
              知识点自测（答对自动打卡）
            </h2>
            {lesson.quiz.map((q) => {
              const selected = answers[q.id];
              return (
                <div key={q.id} style={{ marginBottom: 16 }}>
                  <p className="quiz-question">
                    <InlineText text={q.question} />
                  </p>
                  <div className="quiz-options">
                    {q.options.map((opt, idx) => {
                      let cls = 'quiz-opt';
                      if (selected !== undefined) {
                        if (idx === q.correctIndex) cls += ' correct';
                        else if (idx === selected) cls += ' wrong';
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          className={cls}
                          onClick={() => handleSelectOption(q.id, idx)}
                        >
                          {String.fromCharCode(65 + idx)}. {opt}
                        </button>
                      );
                    })}
                  </div>
                  {selected !== undefined && (
                    <div className="quiz-explain">
                      <strong>{selected === q.correctIndex ? '回答正确：' : '解析参考：'}</strong>
                      <InlineText text={q.explanation} />
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          <section className="detail-card">
            <h2 className="detail-card-title">
              <NotebookPen size={18} />
              个人学习笔记（支持 Neon PostgreSQL 云同步）
            </h2>
            <textarea
              id="lesson-note-textarea"
              className="notes-textarea"
              placeholder="记录你的硬件调试参数（如实测 PID Kp/Ki、串口号、编译坑点）..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />
            <div className="notes-footer">
              <span>{noteStatus || '输入后点击保存，自动持久化到后端数据库'}</span>
              <button
                type="button"
                id="save-note-btn"
                className="btn-primary"
                style={{ height: 34, padding: '0 16px', fontSize: 13 }}
                onClick={handleSaveNoteClick}
              >
                保存笔记
              </button>
            </div>
          </section>

          <section className="detail-card">
            <h2 className="detail-card-title">
              <MessageSquare size={18} />
              本节代码问答社区（{discussions.length}）
            </h2>
            <form onSubmit={handleSubmitDiscussion}>
              <div className="discussion-form">
                <input
                  type="text"
                  className="field-input"
                  placeholder="你的昵称（如：王工）"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  required
                />
                <input
                  type="text"
                  className="field-input"
                  placeholder="提出你在 ROS 2 / Arduino 调试中遇到的问题..."
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                <input
                  type="text"
                  className="field-input"
                  placeholder="可选：贴一行报错或代码片段"
                  value={codeSnippet}
                  onChange={(e) => setCodeSnippet(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={posting}
                  className="btn-primary"
                  style={{ height: 40, padding: '0 18px', fontSize: 13.5, flexShrink: 0 }}
                >
                  <Send size={14} />
                  {posting ? '发布中...' : '发布'}
                </button>
              </div>
            </form>

            <div className="discussion-list">
              {discussions.length === 0 ? (
                <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', margin: 0 }}>
                  本节暂无提问，欢迎写下第一条实战心得或疑问。
                </p>
              ) : (
                discussions.map((d) => (
                  <div className="discussion-item" key={d.id}>
                    <div className="discussion-meta">
                      <span className="discussion-author">{d.author_name}</span>
                      <span className="discussion-date">
                        {new Date(d.created_at).toLocaleDateString('zh-CN')}
                      </span>
                    </div>
                    <p className="discussion-text">{d.question}</p>
                    {d.code_snippet && <pre className="discussion-code">{d.code_snippet}</pre>}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {(prevLesson || nextLesson) && (
          <div className="lesson-pager">
            <div>
              {prevLesson && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    onSelectLesson(prevLesson.slug);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <ArrowLeft size={16} />
                  上一节：{prevLesson.number} {prevLesson.title}
                </button>
              )}
            </div>
            <div>
              {nextLesson && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    onSelectLesson(nextLesson.slug);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  下一节：{nextLesson.number} {nextLesson.title}
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
