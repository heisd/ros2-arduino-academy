import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Database,
  Download,
  Menu,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { ALL_LESSONS, TRACKS, getTrackMeta } from './data/curriculum';
import { ALL_PRACTICE_QUESTIONS } from './data/practiceBank';
import type {
  ApiHealth,
  Difficulty,
  LearnerNoteRecord,
  LearnerProgressRecord,
  PracticeAttemptRecord,
  TrackId,
} from './types';
import {
  fetchApiHealth,
  fetchLearnerState,
  fetchPracticeAttempts,
  getOrCreateLearnerId,
  resetPracticeAttempts,
  saveLessonNote,
  saveLessonProgress,
  savePracticeAttempt,
  setCustomLearnerId,
  toggleLessonBookmark,
} from './lib/api';
import { LessonDetail } from './components/LessonDetail';
import { SpecCompare } from './components/SpecCompare';
import { RoadmapSection } from './components/RoadmapSection';
import { EngineeringLab } from './components/EngineeringLab';
import { CommandPalette } from './components/CommandPalette';
import { PracticeCenter } from './components/PracticeCenter';

const DEFAULT_TITLE = 'RoboStudio — ROS 2、Arduino 与嵌入式系统编程学院';

type RouteState =
  | { view: 'home' }
  | { view: 'practice' }
  | { view: 'lesson'; slug: string };

function readRouteFromUrl(): RouteState {
  const path = window.location.pathname;
  if (path === '/practice' || path === '/practice/') {
    return { view: 'practice' };
  }
  const match = path.match(/^\/lesson\/([a-zA-Z0-9_-]+)\/?$/);
  if (match && ALL_LESSONS.some((l) => l.slug === match[1])) {
    return { view: 'lesson', slug: match[1] };
  }
  return { view: 'home' };
}

export function App() {
  const [route, setRoute] = useState<RouteState>(() => readRouteFromUrl());
  const [activeTrack, setActiveTrack] = useState<'all' | TrackId>('all');
  const [activeDifficulty, setActiveDifficulty] = useState<'all' | Difficulty>('all');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);

  const [learnerId, setLearnerId] = useState<string>(() => getOrCreateLearnerId());
  const [draftLearnerId, setDraftLearnerId] = useState<string>(learnerId);
  const [progressMap, setProgressMap] = useState<Record<string, LearnerProgressRecord>>({});
  const [notesMap, setNotesMap] = useState<Record<string, LearnerNoteRecord>>({});
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [practiceAttempts, setPracticeAttempts] = useState<Record<string, PracticeAttemptRecord>>({});
  const [health, setHealth] = useState<ApiHealth>({
    status: 'checking',
    service: 'ros2-arduino-academy-api',
    storage: 'offline',
    timestamp: '',
  });
  const [syncModalOpen, setSyncModalOpen] = useState(false);

  const pushRoute = useCallback((next: RouteState) => {
    setRoute(next);
    setMobileMenuOpen(false);
    const targetPath =
      next.view === 'practice'
        ? '/practice'
        : next.view === 'lesson'
        ? `/lesson/${next.slug}`
        : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState(next, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToLesson = useCallback(
    (slug: string | null) => {
      pushRoute(slug ? { view: 'lesson', slug } : { view: 'home' });
    },
    [pushRoute]
  );

  const navigateToPractice = useCallback(() => {
    pushRoute({ view: 'practice' });
  }, [pushRoute]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(readRouteFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Global Cmd+K / Ctrl+K Spotlight shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    fetchApiHealth().then(setHealth);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchLearnerState(learnerId), fetchPracticeAttempts(learnerId)]).then(
      ([state, practice]) => {
        if (!active) return;
        setProgressMap(state.progress);
        setNotesMap(state.notes);
        setBookmarks(state.bookmarks);
        setPracticeAttempts(practice);
      }
    );
    return () => {
      active = false;
    };
  }, [learnerId]);

  const activeLesson = useMemo(
    () =>
      route.view === 'lesson'
        ? ALL_LESSONS.find((l) => l.slug === route.slug) || null
        : null,
    [route]
  );

  // Sync dynamic document title for SEO & browser tabs
  useEffect(() => {
    if (route.view === 'practice') {
      document.title = `实战题库与模拟考 (${ALL_PRACTICE_QUESTIONS.length} 题) — RoboStudio`;
    } else if (activeLesson) {
      document.title = `${activeLesson.number} ${activeLesson.title} — RoboStudio`;
    } else {
      document.title = DEFAULT_TITLE;
    }
  }, [route.view, activeLesson]);

  const { prevLesson, nextLesson } = useMemo(() => {
    if (!activeLesson) return { prevLesson: undefined, nextLesson: undefined };
    const idx = ALL_LESSONS.findIndex((l) => l.slug === activeLesson.slug);
    return {
      prevLesson: idx > 0 ? ALL_LESSONS[idx - 1] : undefined,
      nextLesson: idx >= 0 && idx + 1 < ALL_LESSONS.length ? ALL_LESSONS[idx + 1] : undefined,
    };
  }, [activeLesson]);

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_LESSONS.filter((lesson) => {
      if (activeTrack !== 'all' && lesson.track !== activeTrack) return false;
      if (activeDifficulty !== 'all' && lesson.difficulty !== activeDifficulty) return false;
      if (onlyBookmarked && !bookmarks.includes(lesson.slug)) return false;
      if (!q) return true;
      return (
        lesson.title.toLowerCase().includes(q) ||
        lesson.subtitle.toLowerCase().includes(q) ||
        lesson.concepts.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [activeTrack, activeDifficulty, onlyBookmarked, bookmarks, searchQuery]);

  const completedCount = useMemo(
    () => ALL_LESSONS.filter((l) => progressMap[l.slug]?.completed).length,
    [progressMap]
  );

  const progressPct = Math.round((completedCount / ALL_LESSONS.length) * 100);

  const handleToggleComplete = async (slug: string, quizScore = 0) => {
    const current = Boolean(progressMap[slug]?.completed);
    const nextCompleted = quizScore === 100 ? true : !current;
    const record = await saveLessonProgress(learnerId, slug, nextCompleted, quizScore);
    setProgressMap((prev) => ({ ...prev, [slug]: record }));
  };

  const handleToggleBookmark = async (slug: string) => {
    const { bookmarked } = await toggleLessonBookmark(learnerId, slug);
    setBookmarks((prev) =>
      bookmarked ? Array.from(new Set([...prev, slug])) : prev.filter((s) => s !== slug)
    );
  };

  const handleSaveNote = async (slug: string, content: string): Promise<boolean> => {
    const { record, synced } = await saveLessonNote(learnerId, slug, content);
    setNotesMap((prev) => ({ ...prev, [slug]: record }));
    return synced;
  };

  const handleRecordPractice = useCallback(
    async (questionId: string, selectedIndex: number, isCorrect: boolean) => {
      const record = await savePracticeAttempt(learnerId, questionId, selectedIndex, isCorrect);
      setPracticeAttempts((prev) => ({ ...prev, [questionId]: record }));
    },
    [learnerId]
  );

  const handleResetPractice = useCallback(async () => {
    await resetPracticeAttempts(learnerId);
    setPracticeAttempts({});
  }, [learnerId]);

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (route.view !== 'home') {
      setRoute({ view: 'home' });
      if (window.location.pathname !== '/') {
        window.history.pushState({ view: 'home' }, '', '/');
      }
    }
    setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleSwitchTrackAndScroll = (track: 'all' | TrackId) => {
    setActiveTrack(track);
    scrollToSection('curriculum-section');
  };

  const handleApplyLearnerId = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = setCustomLearnerId(draftLearnerId);
    setLearnerId(updated);
    setDraftLearnerId(updated);
    setSyncModalOpen(false);
  };

  const handleReconnectCloud = async () => {
    setReconnecting(true);
    const nextHealth = await fetchApiHealth(1);
    setHealth(nextHealth);
    const [state, practice] = await Promise.all([
      fetchLearnerState(learnerId),
      fetchPracticeAttempts(learnerId),
    ]);
    setProgressMap(state.progress);
    setNotesMap(state.notes);
    setBookmarks(state.bookmarks);
    setPracticeAttempts(practice);
    setReconnecting(false);
  };

  const handleExportMarkdownNotes = () => {
    const lines: string[] = [
      `# RoboStudio 学习进度与笔记 (${learnerId})`,
      `导出时间：${new Date().toLocaleString('zh-CN')}`,
      `已掌握课程：${completedCount} / ${ALL_LESSONS.length} (${progressPct}%)`,
      `题库已作答：${Object.keys(practiceAttempts).length} / ${ALL_PRACTICE_QUESTIONS.length}`,
      '',
    ];
    for (const lesson of ALL_LESSONS) {
      const done = Boolean(progressMap[lesson.slug]?.completed);
      const note = notesMap[lesson.slug]?.content?.trim();
      lines.push(`- [${done ? 'x' : ' '}] **${lesson.number} ${lesson.title}** (${lesson.difficulty})`);
      if (note) {
        lines.push(`  > 笔记：${note.replace(/\n/g, '\n  > ')}`);
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `robostudio-notes-${learnerId}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const storageLabel =
    health.storage === 'neon-postgres'
      ? 'Neon 云同步'
      : health.storage === 'local-memory'
      ? 'API 已连接'
      : '离线缓存';

  const statusDotClass =
    health.storage === 'neon-postgres'
      ? 'status-dot'
      : health.storage === 'local-memory'
      ? 'status-dot local'
      : 'status-dot offline';

  return (
    <>
      <nav className="site-nav" aria-label="主导航">
        <div className="site-nav-inner">
          <button
            type="button"
            className="brand-btn"
            onClick={() => navigateToLesson(null)}
          >
            <span className="brand-mark">
              <Cpu size={16} />
            </span>
            <span>RoboStudio</span>
          </button>

          <div className="nav-links">
            <button
              type="button"
              className={`nav-link ${route.view === 'home' && activeTrack === 'all' ? 'active' : ''}`}
              onClick={() => handleSwitchTrackAndScroll('all')}
            >
              全部课程
            </button>
            <button
              type="button"
              className={`nav-link ${route.view === 'home' && activeTrack === 'ros2' ? 'active' : ''}`}
              onClick={() => handleSwitchTrackAndScroll('ros2')}
            >
              ROS 2
            </button>
            <button
              type="button"
              className={`nav-link ${route.view === 'home' && activeTrack === 'arduino' ? 'active' : ''}`}
              onClick={() => handleSwitchTrackAndScroll('arduino')}
            >
              Arduino
            </button>
            <button
              type="button"
              className={`nav-link ${route.view === 'home' && activeTrack === 'embedded' ? 'active' : ''}`}
              onClick={() => handleSwitchTrackAndScroll('embedded')}
            >
              嵌入式
            </button>
            <button
              type="button"
              id="nav-practice-btn"
              className={`nav-link ${route.view === 'practice' ? 'active' : ''}`}
              onClick={navigateToPractice}
            >
              题库练习
            </button>
            <button
              type="button"
              className="nav-link"
              onClick={() => scrollToSection('roadmap-section')}
            >
              学习路线
            </button>
            <button
              type="button"
              className="nav-link"
              onClick={() => scrollToSection('lab-section')}
            >
              计算器
            </button>
          </div>

          <div className="nav-right">
            <button
              type="button"
              id="open-spotlight-btn"
              className="cmdk-btn"
              onClick={() => setSpotlightOpen(true)}
              title="Spotlight 快速检索 (⌘K / Ctrl+K)"
            >
              <Search size={13} />
              <span className="cmdk-label">快搜</span>
              <span className="kbd-hint">⌘K</span>
            </button>

            <button
              type="button"
              id="sync-status-btn"
              className="sync-status-btn"
              onClick={() => setSyncModalOpen(true)}
              title="查看学习进度同步与云端状态"
            >
              <span className={statusDotClass} />
              <span>{completedCount}/{ALL_LESSONS.length} · {storageLabel}</span>
            </button>

            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="展开移动端导航"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
      </nav>

      {mobileMenuOpen && (
        <div className="mobile-drawer" role="navigation" aria-label="移动端导航">
          <button type="button" className="mobile-drawer-link" onClick={() => handleSwitchTrackAndScroll('all')}>
            全部课程 ({ALL_LESSONS.length})
          </button>
          <button type="button" className="mobile-drawer-link" onClick={() => handleSwitchTrackAndScroll('ros2')}>
            ROS 2 核心编程
          </button>
          <button type="button" className="mobile-drawer-link" onClick={() => handleSwitchTrackAndScroll('arduino')}>
            Arduino 硬件实战
          </button>
          <button type="button" className="mobile-drawer-link" onClick={() => handleSwitchTrackAndScroll('embedded')}>
            嵌入式系统底层
          </button>
          <button type="button" className="mobile-drawer-link" onClick={navigateToPractice}>
            实战题库与 15 题模拟考 ({ALL_PRACTICE_QUESTIONS.length} 题)
          </button>
          <button type="button" className="mobile-drawer-link" onClick={() => scrollToSection('roadmap-section')}>
            五阶段学习路线图
          </button>
          <button type="button" className="mobile-drawer-link" onClick={() => scrollToSection('lab-section')}>
            在线工程计算器（PWM / 差速 / ADC）
          </button>
          <button type="button" className="mobile-drawer-link" onClick={() => scrollToSection('specs-section')}>
            ROS 2 与总线速查表
          </button>
        </div>
      )}

      {route.view === 'practice' ? (
        <PracticeCenter
          attempts={practiceAttempts}
          onRecordAttempt={handleRecordPractice}
          onResetAll={handleResetPractice}
          onBackHome={() => navigateToLesson(null)}
          onOpenLesson={(slug) => navigateToLesson(slug)}
        />
      ) : activeLesson ? (
        <LessonDetail
          lesson={activeLesson}
          isCompleted={Boolean(progressMap[activeLesson.slug]?.completed)}
          isBookmarked={bookmarks.includes(activeLesson.slug)}
          initialNote={notesMap[activeLesson.slug]?.content || ''}
          onBack={() => navigateToLesson(null)}
          onToggleComplete={handleToggleComplete}
          onToggleBookmark={handleToggleBookmark}
          onSaveNote={handleSaveNote}
          onSelectLesson={(slug) => navigateToLesson(slug)}
          prevLesson={prevLesson}
          nextLesson={nextLesson}
        />
      ) : (
        <main>
          {/* Editorial Apple Hero */}
          <section className="hero">
            <div className="container">
              <div className="hero-inner">
                <p className="hero-kicker">ROS 2 Humble / Jazzy · Arduino · STM32 / ESP32 嵌入式系统</p>
                <h1 className="hero-title">
                  从第一行节点代码，
                  <br />
                  到真正的自主机器人。
                </h1>
                <p className="hero-desc">
                  将 ROS 2 上位机软件架构、Arduino 硬件原型与嵌入式底层总线精讲融为一体。每一课均配备完整可运行源码、逐行交互高亮解析与 {ALL_PRACTICE_QUESTIONS.length} 道实战习题测验。
                </p>

                <div className="hero-actions">
                  <button
                    type="button"
                    id="hero-start-ros2-btn"
                    className="btn-primary"
                    onClick={() => navigateToLesson('ros2-topic-pubsub')}
                  >
                    立即体验逐行源码精讲
                    <ChevronRight size={17} />
                  </button>
                  <button
                    type="button"
                    id="hero-open-practice-btn"
                    className="btn-secondary"
                    onClick={navigateToPractice}
                  >
                    进入 {ALL_PRACTICE_QUESTIONS.length} 题实战题库
                  </button>
                </div>

                <div className="hero-stage">
                  <img
                    src="/images/hero-robotics.jpg"
                    alt="极简工业设计自主移动机器人平台，搭载激光雷达与嵌入式主控"
                  />
                </div>

                <div className="hero-metrics">
                  <div className="metric-card">
                    <div className="metric-value">{ALL_LESSONS.length} 节体系课</div>
                    <div className="metric-label">覆盖 ROS 2、Arduino 与嵌入式底层</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-value">{ALL_PRACTICE_QUESTIONS.length} 道实战题</div>
                    <div className="metric-label">专属题库、错题本与 15 题模拟考</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-value">交互实验台</div>
                    <div className="metric-label">逐行高亮精讲 + PWM/差速/ADC 实时计算</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-value">云端持久化</div>
                    <div className="metric-label">Render API + Neon PostgreSQL 同步笔记</div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Editorial Two-Pillar Showcase */}
          <section className="section">
            <div className="container">
              <div className="section-header centered">
                <p className="eyebrow">Two Worlds, One Stack</p>
                <h2 className="section-title">大脑与小脑的完美协同</h2>
                <p className="section-subtitle">
                  上位机用 ROS 2 统筹 SLAM 建图、路径规划与机械臂抓取，下位机用 Arduino、STM32、FreeRTOS 与 FOC 守住微秒级实时底线。
                </p>
              </div>

              <div className="showcase-grid">
                <article
                  className="showcase-card"
                  onClick={() => handleSwitchTrackAndScroll('ros2')}
                >
                  <div className="showcase-media">
                    <img
                      src="/images/ros2-architecture.jpg"
                      alt="ROS 2 去中心化 DDS 节点与话题通信架构视觉"
                    />
                  </div>
                  <div className="showcase-body">
                    <span className="showcase-tag" style={{ color: 'var(--accent-blue)' }}>
                      Track 01 · ROS 2 Core
                    </span>
                    <h3 className="showcase-title">ROS 2 机器人软件架构</h3>
                    <p className="showcase-text">
                      深入 DDS QoS 策略、Topic/Service/Action、自定义接口、Gazebo 仿真、OpenCV 视觉、SLAM/Costmap 深度调参、MoveIt 2 机械臂与行为树。
                    </p>
                    <span className="inline-action">
                      进入 ROS 2 课程 <ChevronRight size={16} />
                    </span>
                  </div>
                </article>

                <article
                  className="showcase-card"
                  onClick={() => handleSwitchTrackAndScroll('arduino')}
                >
                  <div className="showcase-media">
                    <img
                      src="/images/arduino-hardware.jpg"
                      alt="Arduino 开发板、舵机、超声波传感器与精密排线硬件图"
                    />
                  </div>
                  <div className="showcase-body">
                    <span className="showcase-tag" style={{ color: 'var(--accent-teal)' }}>
                      Track 02 & 03 · Arduino & Embedded Core
                    </span>
                    <h3 className="showcase-title">Arduino 实战与嵌入式底层</h3>
                    <p className="showcase-text">
                      从非阻塞状态机、MPU6050 姿态融合、步进加减速与 ESP-NOW 编队，延伸至工业 CAN 协议、DMA 电源监控、FOC、EKF 与 ros2_control。
                    </p>
                    <span className="inline-action" style={{ color: 'var(--accent-teal)' }}>
                      探索硬件与嵌入式课程 <ChevronRight size={16} />
                    </span>
                  </div>
                </article>
              </div>
            </div>
          </section>

          {/* Curriculum Catalog */}
          <section className="section section-subtle" id="curriculum-section">
            <div className="container">
              <div className="section-header">
                <p className="eyebrow">Curriculum & Source Code</p>
                <h2 className="section-title">源码驱动的交互式课程目录</h2>
                <p className="section-subtitle">
                  点击任意课程进入 Xcode 风格逐行源码工作室，支持深度链接分享、一键复制代码与云端笔记同步。
                </p>
              </div>

              <div className="curriculum-toolbar">
                <div className="segmented-control" role="tablist" aria-label="课程方向筛选">
                  <button
                    type="button"
                    className={`segment-btn ${activeTrack === 'all' ? 'active' : ''}`}
                    onClick={() => setActiveTrack('all')}
                  >
                    全部 ({ALL_LESSONS.length})
                  </button>
                  {TRACKS.map((t) => {
                    const count = ALL_LESSONS.filter((l) => l.track === t.id).length;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`segment-btn ${activeTrack === t.id ? 'active' : ''}`}
                        onClick={() => setActiveTrack(t.id)}
                      >
                        {t.shortName} ({count})
                      </button>
                    );
                  })}
                </div>

                <div className="search-box">
                  <Search size={16} />
                  <input
                    id="curriculum-search-input"
                    type="search"
                    className="search-input"
                    placeholder="搜索 QoS、CAN、PID、micro-ROS..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="catalog-subbar">
                <div className="difficulty-chips" aria-label="按难度和收藏筛选">
                  {(['all', '入门', '进阶', '实战'] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      className={`filter-chip ${activeDifficulty === level ? 'active' : ''}`}
                      onClick={() => setActiveDifficulty(level)}
                    >
                      {level === 'all' ? '全部难度' : level}
                    </button>
                  ))}
                  <button
                    type="button"
                    id="filter-bookmarks-btn"
                    className={`filter-chip ${onlyBookmarked ? 'bookmark-active' : ''}`}
                    onClick={() => setOnlyBookmarked((v) => !v)}
                  >
                    <Bookmark size={12} fill={onlyBookmarked ? 'currentColor' : 'none'} />
                    我的收藏 ({bookmarks.length})
                  </button>
                </div>

                <div className="progress-inline">
                  <span>学习进度 {completedCount}/{ALL_LESSONS.length} ({progressPct}%)</span>
                  <div className="progress-track" aria-hidden="true">
                    <div className="progress-fill" style={{ width: `${progressPct}%` }} />
                  </div>
                </div>
              </div>

              <div className="lesson-grid">
                {filteredLessons.map((lesson) => {
                  const track = getTrackMeta(lesson.track);
                  const done = Boolean(progressMap[lesson.slug]?.completed);
                  const bookmarked = bookmarks.includes(lesson.slug);
                  return (
                    <button
                      key={lesson.slug}
                      type="button"
                      className="lesson-card"
                      onClick={() => navigateToLesson(lesson.slug)}
                    >
                      <div className="lesson-card-top">
                        <div className="lesson-num-track">
                          <span className="lesson-num">{lesson.number}</span>
                          <span className={`track-chip ${lesson.track}`}>{track.shortName}</span>
                        </div>
                        <div className="lesson-status-icons">
                          {bookmarked && <Bookmark size={14} color="var(--accent-blue)" fill="var(--accent-blue)" />}
                          {done && (
                            <span className="badge-done">
                              <CheckCircle2 size={12} /> 已掌握
                            </span>
                          )}
                        </div>
                      </div>

                      <h3 className="lesson-title">{lesson.title}</h3>
                      <p className="lesson-subtitle">{lesson.subtitle}</p>

                      <div className="lesson-concepts">
                        {lesson.concepts.slice(0, 3).map((c) => (
                          <span className="concept-tag" key={c}>
                            {c}
                          </span>
                        ))}
                      </div>

                      <div className="lesson-footer">
                        <span>
                          {lesson.difficulty} · {lesson.duration} · {lesson.files.length} 份源码
                        </span>
                        <span className="lesson-cta">
                          进入学习 <ChevronRight size={14} />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {filteredLessons.length === 0 && (
                <p style={{ textAlign: 'center', color: 'var(--ink-secondary)', padding: '40px 0' }}>
                  未找到匹配的课程，试试清除筛选条件或按 ⌘K 使用 Spotlight 检索。
                </p>
              )}
            </div>
          </section>

          {/* Interactive 5-Stage Learning Roadmap */}
          <RoadmapSection
            progressMap={progressMap}
            onSelectLesson={(slug) => navigateToLesson(slug)}
          />

          {/* Interactive Robotics & Embedded Calculators */}
          <EngineeringLab />

          {/* Apple Tech Specs Dark Band */}
          <SpecCompare />
        </main>
      )}

      {/* Footer */}
      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <strong>RoboStudio</strong> · ROS 2、Arduino 与嵌入式系统编程学习平台
          </div>
          <div>
            架构：Vercel (React + Vite) · Render (Express API) · Neon (PostgreSQL)
          </div>
        </div>
      </footer>

      {/* Spotlight Cmd+K Command Palette */}
      <CommandPalette
        open={spotlightOpen}
        progressMap={progressMap}
        onClose={() => setSpotlightOpen(false)}
        onSelectLesson={(slug) => navigateToLesson(slug)}
        onOpenPractice={navigateToPractice}
        onNavigateSection={(sectionId) => scrollToSection(sectionId)}
      />

      {/* Cloud Sync & Learner Profile Modal */}
      {syncModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="学习进度与云同步设置"
          onClick={() => setSyncModalOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 650, fontSize: 18 }}>
                <Database size={18} color="var(--accent-blue)" />
                <span>学习进度与云端数据库状态</span>
              </div>
              <button
                type="button"
                className="back-btn"
                style={{ padding: '6px 8px' }}
                onClick={() => setSyncModalOpen(false)}
                aria-label="关闭弹窗"
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ fontSize: 14, color: 'var(--ink-secondary)', marginTop: 0 }}>
              当前后端存储模式：
              <strong style={{ color: 'var(--ink-primary)', marginLeft: 4 }}>
                {health.storage === 'neon-postgres'
                  ? 'Neon PostgreSQL（持久化云端模式）'
                  : health.storage === 'local-memory'
                  ? 'Render / 本地 Express API（开发内存模式，配置 Neon DATABASE_URL 后自动持久化）'
                  : '仅本地浏览器缓存（后端唤醒中或未连接）'}
              </strong>
            </p>

            <form onSubmit={handleApplyLearnerId} style={{ marginTop: 18 }}>
              <label
                htmlFor="learner-id-input"
                style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}
              >
                自定义学习者 ID（在不同设备输入相同 ID 即可拉取 Neon 云端进度、笔记与错题本）
              </label>
              <div style={{ display: 'flex', gap: 10 }}>
                <input
                  id="learner-id-input"
                  type="text"
                  className="field-input"
                  value={draftLearnerId}
                  onChange={(e) => setDraftLearnerId(e.target.value)}
                  placeholder="例如：alex_ros2"
                />
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ height: 40, padding: '0 18px', fontSize: 13.5 }}
                >
                  切换并同步
                </button>
              </div>
            </form>

            <div
              style={{
                marginTop: 18,
                padding: '14px 16px',
                borderRadius: 12,
                background: 'var(--bg-subtle)',
                fontSize: 13,
                color: 'var(--ink-secondary)',
              }}
            >
              已完成课程：<strong>{completedCount} / {ALL_LESSONS.length}</strong>（{progressPct}%）· 已收藏{' '}
              <strong>{bookmarks.length}</strong> 课 · 题库已答{' '}
              <strong>{Object.keys(practiceAttempts).length} / {ALL_PRACTICE_QUESTIONS.length}</strong> 题
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
              <button
                type="button"
                id="export-notes-btn"
                className="btn-secondary"
                style={{ height: 38, padding: '0 16px', fontSize: 13, flex: 1 }}
                onClick={handleExportMarkdownNotes}
              >
                <Download size={14} />
                导出笔记与进度 (.md)
              </button>
              <button
                type="button"
                id="reconnect-cloud-btn"
                className="btn-secondary"
                style={{ height: 38, padding: '0 16px', fontSize: 13, flex: 1 }}
                onClick={handleReconnectCloud}
                disabled={reconnecting}
              >
                <RefreshCw size={14} />
                {reconnecting ? '正在重连...' : '重新检测云端连接'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
