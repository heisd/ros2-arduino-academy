import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, CornerDownLeft, Search, X } from 'lucide-react';
import { ALL_LESSONS, getTrackMeta } from '../data/curriculum';
import type { LearnerProgressRecord } from '../types';

interface CommandPaletteProps {
  open: boolean;
  progressMap: Record<string, LearnerProgressRecord>;
  onClose: () => void;
  onSelectLesson: (slug: string) => void;
  onOpenPractice: () => void;
  onNavigateSection: (sectionId: string) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  progressMap,
  onClose,
  onSelectLesson,
  onOpenPractice,
  onNavigateSection,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedLessons = ALL_LESSONS.filter((l) => {
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.subtitle.toLowerCase().includes(q) ||
        l.number.includes(q) ||
        l.concepts.some((c) => c.toLowerCase().includes(q)) ||
        l.files.some((f) => f.filename.toLowerCase().includes(q))
      );
    }).slice(0, 10);

    const quickNav = [
      { id: '__practice__', label: '进入题库练习与 15 题模拟考（61 道工程实战题）', sub: '习题页面 /practice' },
      { id: 'curriculum-section', label: `浏览 ${ALL_LESSONS.length} 节全部课程目录`, sub: '页面区域' },
      { id: 'roadmap-section', label: '查看五阶段机器人学习路线图', sub: '页面区域' },
      { id: 'lab-section', label: '打开机器人与嵌入式工程计算器', sub: 'PWM / 差速 / ADC' },
      { id: 'specs-section', label: '查看 ROS 2 与硬件总线速查表', sub: '工程参考' },
    ].filter((nav) => !q || nav.label.toLowerCase().includes(q) || nav.sub.toLowerCase().includes(q));

    return { matchedLessons, quickNav };
  }, [query]);

  const flatItems = useMemo(() => {
    const list: Array<
      | { kind: 'lesson'; slug: string }
      | { kind: 'section'; id: string }
    > = [];
    for (const l of results.matchedLessons) list.push({ kind: 'lesson', slug: l.slug });
    for (const s of results.quickNav) list.push({ kind: 'section', id: s.id });
    return list;
  }, [results]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  const triggerItem = (idx: number) => {
    const item = flatItems[idx];
    if (!item) return;
    if (item.kind === 'lesson') {
      onSelectLesson(item.slug);
    } else if (item.id === '__practice__') {
      onOpenPractice();
    } else {
      onNavigateSection(item.id);
    }
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (flatItems.length > 0 ? (prev + 1) % flatItems.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) =>
        flatItems.length > 0 ? (prev - 1 + flatItems.length) % flatItems.length : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      triggerItem(activeIdx);
    }
  };

  return (
    <div
      className="modal-backdrop spotlight-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Spotlight 快速检索"
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div className="spotlight-card" onClick={(e) => e.stopPropagation()}>
        <div className="spotlight-input-row">
          <Search size={18} color="var(--ink-tertiary)" />
          <input
            ref={inputRef}
            id="spotlight-search-input"
            type="text"
            className="spotlight-input"
            placeholder="快速跳转到任意课程、源码文件或计算器（如 MoveIt、CAN、PWM、FOC）..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="spotlight-close" onClick={onClose} aria-label="关闭搜索">
            <X size={16} />
          </button>
        </div>

        <div className="spotlight-results">
          {results.matchedLessons.length > 0 && (
            <div className="spotlight-group-label">源码课程 ({results.matchedLessons.length})</div>
          )}
          {results.matchedLessons.map((lesson, idx) => {
            const track = getTrackMeta(lesson.track);
            const done = Boolean(progressMap[lesson.slug]?.completed);
            const isSelected = idx === activeIdx;
            return (
              <button
                key={lesson.slug}
                type="button"
                className={`spotlight-item ${isSelected ? 'selected' : ''}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => triggerItem(idx)}
              >
                <div className="spotlight-item-left">
                  <span className="lesson-num">{lesson.number}</span>
                  <div className="spotlight-item-text">
                    <span className="spotlight-item-title">{lesson.title}</span>
                    <span className="spotlight-item-sub">
                      {lesson.files[0]?.filename} · {lesson.concepts.slice(0, 2).join(' / ')}
                    </span>
                  </div>
                </div>
                <div className="spotlight-item-right">
                  <span className={`track-chip ${lesson.track}`}>{track.shortName}</span>
                  {done && <CheckCircle2 size={14} color="var(--accent-green)" />}
                </div>
              </button>
            );
          })}

          {results.quickNav.length > 0 && (
            <div className="spotlight-group-label" style={{ marginTop: 8 }}>
              快捷导航
            </div>
          )}
          {results.quickNav.map((nav, i) => {
            const flatIndex = results.matchedLessons.length + i;
            const isSelected = flatIndex === activeIdx;
            return (
              <button
                key={nav.id}
                type="button"
                className={`spotlight-item ${isSelected ? 'selected' : ''}`}
                onMouseEnter={() => setActiveIdx(flatIndex)}
                onClick={() => triggerItem(flatIndex)}
              >
                <div className="spotlight-item-left">
                  <span className="spotlight-item-title">{nav.label}</span>
                </div>
                <span className="spotlight-item-sub">{nav.sub}</span>
              </button>
            );
          })}

          {flatItems.length === 0 && (
            <p style={{ textAlign: 'center', padding: '28px 16px', color: 'var(--ink-secondary)', fontSize: 14, margin: 0 }}>
              未找到匹配项，试试输入 “PID”、“QoS”、“CAN”、“FOC” 或 “计算器”。
            </p>
          )}
        </div>

        <div className="spotlight-footer">
          <span>↑↓ 切换 · <CornerDownLeft size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /> 跳转 · ESC 关闭</span>
          <span>RoboStudio Spotlight</span>
        </div>
      </div>
    </div>
  );
};
