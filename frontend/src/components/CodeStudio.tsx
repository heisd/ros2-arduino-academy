import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import type { CodeFile } from '../types';
import { InlineText } from './InlineText';

interface CodeStudioProps {
  files: CodeFile[];
}

const KEYWORD_SET = new Set([
  'import', 'from', 'class', 'def', 'return', 'if', 'elif', 'else', 'for', 'in',
  'while', 'try', 'except', 'finally', 'pass', 'not', 'and', 'or', 'as', 'with',
  'True', 'False', 'None', 'self',
  'include', 'using', 'namespace', 'public', 'private', 'void', 'int', 'float',
  'double', 'bool', 'char', 'long', 'const', 'constexpr', 'static', 'volatile',
  'struct', 'enum', 'auto', 'size_t', 'uint8_t', 'uint16_t', 'uint32_t', 'int8_t',
  'int16_t', 'true', 'false', 'NULL', 'nullptr', 'typedef', 'sizeof',
  'reinterpret_cast', 'static_cast', 'continue', 'break',
]);

const TYPE_SET = new Set([
  'Node', 'Twist', 'LaserScan', 'Image', 'CvBridge', 'QoSProfile', 'ReliabilityPolicy',
  'HistoryPolicy', 'ActionServer', 'CancelResponse', 'GoalResponse', 'Fibonacci',
  'Trigger', 'TransformStamped', 'StaticTransformBroadcaster', 'LaunchDescription',
  'DeclareLaunchArgument', 'LaunchConfiguration', 'MultiThreadedExecutor',
  'ReentrantCallbackGroup', 'RingBuffer', 'TimerRegs', 'ImuSample', 'CmdFrame',
  'MotorFeedback', 'PowerTelemetry', 'AxisState', 'IPAddress', 'MoveGroupInterface',
  'RcPacket', 'ThreePhaseDuty', 'LoRa', 'SPI', 'LifecycleNode', 'SwarmCmd',
  'PoseEkf', 'DiffBotHardware', 'SystemInterface', 'CheckBatteryOK', 'WiFi',
  'QueueHandle_t', 'TickType_t', 'Servo', 'Serial', 'Wire', 'Mode',
]);

function highlightLine(line: string, language: CodeFile['language']): React.ReactNode {
  if (language === 'xml') {
    const trimmed = line.trim();
    if (trimmed.startsWith('<!--')) {
      return <span className="tok-cmt">{line}</span>;
    }
    return line.split(/(<\/?[\w:.-]+|\b[\w-]+(?==)|"[^"]*"|>|\/>)/g).map((part, i) => {
      if (!part) return null;
      if (part.startsWith('<')) return <span key={i} className="tok-kw">{part}</span>;
      if (part.startsWith('"')) return <span key={i} className="tok-str">{part}</span>;
      if (part === '>' || part === '/>') return <span key={i} className="tok-kw">{part}</span>;
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  }

  // Split single-line comments first
  const isHashCommentLang = language === 'python' || language === 'yaml' || language === 'bash';
  const commentRegex = isHashCommentLang ? /(#.*)$/ : /(\/\/.*)$/;
  const commentMatch = line.match(commentRegex);
  let codePart = line;
  let commentPart = '';

  if (commentMatch && commentMatch.index !== undefined) {
    // Make sure '#' isn't a C preprocessor directive
    const isPreprocessor = !isHashCommentLang && line.trimStart().startsWith('#');
    if (!isPreprocessor) {
      codePart = line.slice(0, commentMatch.index);
      commentPart = commentMatch[1];
    }
  }

  if (!isHashCommentLang && codePart.trimStart().startsWith('#')) {
    return (
      <>
        <span className="tok-prep">{codePart}</span>
        {commentPart && <span className="tok-cmt">{commentPart}</span>}
      </>
    );
  }

  const tokens = codePart.split(/('(?:\\.|[^'])*'|"(?:\\.|[^"])*"|\b[A-Za-z_][A-Za-z0-9_]*\b|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?(?:f|UL|U)?\b)/g);

  return (
    <>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        if (tok.startsWith("'") || tok.startsWith('"')) {
          return <span key={i} className="tok-str">{tok}</span>;
        }
        if (/^(0x[0-9a-fA-F]+|\d+(\.\d+)?(f|UL|U)?)$/.test(tok)) {
          return <span key={i} className="tok-num">{tok}</span>;
        }
        if (KEYWORD_SET.has(tok)) {
          return <span key={i} className="tok-kw">{tok}</span>;
        }
        if (TYPE_SET.has(tok)) {
          return <span key={i} className="tok-type">{tok}</span>;
        }
        return <React.Fragment key={i}>{tok}</React.Fragment>;
      })}
      {commentPart && <span className="tok-cmt">{commentPart}</span>}
    </>
  );
}

export const CodeStudio: React.FC<CodeStudioProps> = ({ files }) => {
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [activeAnnotationId, setActiveAnnotationId] = useState<string | null>(
    files[0]?.annotations[0]?.id ?? null
  );
  const [copied, setCopied] = useState(false);
  const [fontSize, setFontSize] = useState(13);
  const codeBodyRef = useRef<HTMLDivElement | null>(null);

  const currentFile = files[activeFileIdx] || files[0];

  useEffect(() => {
    setActiveFileIdx(0);
    setActiveAnnotationId(files[0]?.annotations[0]?.id ?? null);
  }, [files]);

  const handleSelectFile = (idx: number) => {
    setActiveFileIdx(idx);
    setActiveAnnotationId(files[idx]?.annotations[0]?.id ?? null);
  };

  const lines = useMemo(() => currentFile.code.split('\n'), [currentFile.code]);

  const activeAnnotation = useMemo(
    () => currentFile.annotations.find((a) => a.id === activeAnnotationId) || null,
    [currentFile.annotations, activeAnnotationId]
  );

  const scrollToLine = (lineNum: number) => {
    const container = codeBodyRef.current;
    if (!container) return;
    const row = container.querySelector(`[data-line="${lineNum}"]`) as HTMLElement | null;
    if (row) {
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleAnnotationClick = (id: string, startLine: number) => {
    setActiveAnnotationId(id);
    scrollToLine(startLine);
  };

  const handleLineClick = (lineNum: number) => {
    const match = currentFile.annotations.find(
      (a) => lineNum >= a.startLine && lineNum <= a.endLine
    );
    if (match) {
      setActiveAnnotationId(match.id);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentFile.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked fallback
    }
  };

  return (
    <div className="studio-wrapper" id="interactive-code-studio">
      <div className="code-panel">
        <div className="code-header">
          <div className="code-tabs" role="tablist" aria-label="源码文件切换">
            {files.map((file, idx) => (
              <button
                key={file.id}
                type="button"
                role="tab"
                aria-selected={idx === activeFileIdx}
                className={`code-tab ${idx === activeFileIdx ? 'active' : ''}`}
                onClick={() => handleSelectFile(idx)}
              >
                {file.label}
              </button>
            ))}
          </div>
          <div className="code-actions">
            <span className="code-filename">{currentFile.filename}</span>
            <div className="font-size-group" aria-label="调整代码字号">
              <button
                type="button"
                className="copy-btn"
                style={{ padding: '4px 8px' }}
                onClick={() => setFontSize((s) => Math.max(11, s - 1))}
                title="缩小代码字号"
              >
                A-
              </button>
              <button
                type="button"
                className="copy-btn"
                style={{ padding: '4px 8px' }}
                onClick={() => setFontSize((s) => Math.min(16, s + 1))}
                title="放大代码字号"
              >
                A+
              </button>
            </div>
            <button type="button" className="copy-btn" onClick={handleCopy} id="copy-source-btn">
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? '已复制' : '复制源码'}
            </button>
          </div>
        </div>

        <div className="code-body" ref={codeBodyRef} style={{ fontSize: `${fontSize}px` }}>
          {lines.map((line, i) => {
            const lineNum = i + 1;
            const isHighlighted =
              activeAnnotation !== null &&
              lineNum >= activeAnnotation.startLine &&
              lineNum <= activeAnnotation.endLine;
            const hasAnnotation = currentFile.annotations.some(
              (a) => lineNum >= a.startLine && lineNum <= a.endLine
            );

            return (
              <div
                key={lineNum}
                data-line={lineNum}
                onClick={() => handleLineClick(lineNum)}
                className={`code-line ${isHighlighted ? 'highlighted' : ''} ${
                  hasAnnotation ? 'annotatable' : ''
                }`}
              >
                <span className="line-num">{lineNum}</span>
                <span className="line-content">
                  {line.length > 0 ? highlightLine(line, currentFile.language) : ' '}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <aside className="annotations-panel" aria-label="逐行源码精讲">
        <div className="annotations-heading">
          <span>逐行源码精讲（点击高亮代码）</span>
          <span>{currentFile.annotations.length} 个核心要点</span>
        </div>

        {currentFile.annotations.map((ann) => {
          const isActive = ann.id === activeAnnotationId;
          return (
            <button
              key={ann.id}
              type="button"
              className={`annotation-card ${isActive ? 'active' : ''}`}
              onClick={() => handleAnnotationClick(ann.id, ann.startLine)}
            >
              <div className="annotation-top">
                <span className="annotation-title">
                  <InlineText text={ann.title} />
                </span>
                <span className="line-range-badge">
                  L{ann.startLine}–{ann.endLine}
                </span>
              </div>
              <p className="annotation-body">
                <InlineText text={ann.explanation} />
              </p>
              {ann.proTip && (
                <div className="annotation-tip">
                  <Sparkles size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  <strong>工程实战提示：</strong>
                  <InlineText text={ann.proTip} />
                </div>
              )}
            </button>
          );
        })}
      </aside>
    </div>
  );
};
