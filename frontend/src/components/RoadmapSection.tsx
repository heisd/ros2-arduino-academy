import React from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { ALL_LESSONS, ROADMAP_STAGES, getTrackMeta } from '../data/curriculum';
import type { LearnerProgressRecord } from '../types';

interface RoadmapSectionProps {
  progressMap: Record<string, LearnerProgressRecord>;
  onSelectLesson: (slug: string) => void;
}

export const RoadmapSection: React.FC<RoadmapSectionProps> = ({
  progressMap,
  onSelectLesson,
}) => {
  const lessonBySlug = React.useMemo(() => {
    const map = new Map(ALL_LESSONS.map((l) => [l.slug, l]));
    return map;
  }, []);

  return (
    <section className="section" id="roadmap-section">
      <div className="container">
        <div className="section-header centered">
          <p className="eyebrow">Structured Learning Path</p>
          <h2 className="section-title">五阶段机器人工程师成长路线图</h2>
          <p className="section-subtitle">
            从第一行 ROS 2 节点与 Arduino 非阻塞代码出发，覆盖感知闭环、工业嵌入式底层、自主导航机械臂，直至商业级行为树与容器化部署。
          </p>
        </div>

        <div className="roadmap-grid">
          {ROADMAP_STAGES.map((stage) => {
            const lessons = stage.lessonSlugs
              .map((slug) => lessonBySlug.get(slug))
              .filter((l): l is NonNullable<typeof l> => Boolean(l));
            const doneCount = lessons.filter((l) => progressMap[l.slug]?.completed).length;
            const stagePct = lessons.length > 0 ? Math.round((doneCount / lessons.length) * 100) : 0;

            return (
              <article
                key={stage.stage}
                className={`roadmap-card ${stage.capstone ? 'capstone' : ''}`}
              >
                <div className="roadmap-card-head">
                  <div>
                    <span className="roadmap-stage-code">{stage.stage}</span>
                    <h3 className="roadmap-card-title">{stage.title}</h3>
                  </div>
                  <span className="roadmap-stage-stat">
                    {doneCount}/{lessons.length} 已掌握
                  </span>
                </div>

                <p className="roadmap-card-sub">{stage.subtitle}</p>

                <div className="progress-track" style={{ width: '100%', marginBottom: 16 }}>
                  <div className="progress-fill" style={{ width: `${stagePct}%` }} />
                </div>

                <div className="roadmap-lesson-list">
                  {lessons.map((lesson) => {
                    const done = Boolean(progressMap[lesson.slug]?.completed);
                    const track = getTrackMeta(lesson.track);
                    return (
                      <button
                        key={lesson.slug}
                        type="button"
                        className={`roadmap-lesson-row ${done ? 'done' : ''}`}
                        onClick={() => {
                          onSelectLesson(lesson.slug);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        <span className="roadmap-lesson-left">
                          <span className="lesson-num">{lesson.number}</span>
                          <span className="roadmap-lesson-name">{lesson.title}</span>
                        </span>
                        <span className="roadmap-lesson-right">
                          <span className={`track-chip ${lesson.track}`}>{track.shortName}</span>
                          {done ? (
                            <CheckCircle2 size={15} color="var(--accent-green)" />
                          ) : (
                            <ChevronRight size={15} color="var(--ink-tertiary)" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
