import React, { useState, useMemo, useRef, useLayoutEffect, useEffect } from 'react';
import { GitBranch, ChevronDown, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';
import { MathRenderer } from './MathRenderer';

export interface MindMapBranch {
  title: string;
  children: string[];
}

export interface TheoryMindMapData {
  center: string;
  branches: MindMapBranch[];
}

interface TheoryMindMapProps {
  mindMap?: TheoryMindMapData;
  lessonTitle: string;
  keyPoints: Array<{ heading: string; content: string }>;
}

interface BranchPalette {
  stroke: string;
  bg: string;
  border: string;
  headerBg: string;
  headerText: string;
  dot: string;
  childBg: string;
  childBorder: string;
  stem: string;
}

const BRANCH_PALETTES: BranchPalette[] = [
  {
    stroke: '#4f46e5',
    bg: 'bg-indigo-50/70',
    border: 'border-indigo-200',
    headerBg: 'bg-indigo-600',
    headerText: 'text-white',
    dot: 'bg-indigo-500',
    childBg: 'bg-white',
    childBorder: 'border-indigo-200/80',
    stem: 'border-indigo-300',
  },
  {
    stroke: '#059669',
    bg: 'bg-emerald-50/70',
    border: 'border-emerald-200',
    headerBg: 'bg-emerald-600',
    headerText: 'text-white',
    dot: 'bg-emerald-500',
    childBg: 'bg-white',
    childBorder: 'border-emerald-200/80',
    stem: 'border-emerald-300',
  },
  {
    stroke: '#d97706',
    bg: 'bg-amber-50/70',
    border: 'border-amber-200',
    headerBg: 'bg-amber-500',
    headerText: 'text-white',
    dot: 'bg-amber-500',
    childBg: 'bg-white',
    childBorder: 'border-amber-200/80',
    stem: 'border-amber-300',
  },
  {
    stroke: '#e11d48',
    bg: 'bg-rose-50/70',
    border: 'border-rose-200',
    headerBg: 'bg-rose-600',
    headerText: 'text-white',
    dot: 'bg-rose-500',
    childBg: 'bg-white',
    childBorder: 'border-rose-200/80',
    stem: 'border-rose-300',
  },
  {
    stroke: '#0284c7',
    bg: 'bg-sky-50/70',
    border: 'border-sky-200',
    headerBg: 'bg-sky-600',
    headerText: 'text-white',
    dot: 'bg-sky-500',
    childBg: 'bg-white',
    childBorder: 'border-sky-200/80',
    stem: 'border-sky-300',
  },
  {
    stroke: '#7c3aed',
    bg: 'bg-violet-50/70',
    border: 'border-violet-200',
    headerBg: 'bg-violet-600',
    headerText: 'text-white',
    dot: 'bg-violet-500',
    childBg: 'bg-white',
    childBorder: 'border-violet-200/80',
    stem: 'border-violet-300',
  },
];

function extractConciseItems(content: string): string[] {
  const lines = content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('|---') && !/^\|[\s:-]+\|/.test(line));

  const items: string[] = [];
  for (const raw of lines) {
    // Skip markdown table divider or convert table rows briefly
    let cleaned = raw;
    if (raw.startsWith('|') && raw.endsWith('|')) {
      const cells = raw
        .split('|')
        .map((c) => c.trim())
        .filter(Boolean);
      if (cells.length >= 2 && !cells.every((c) => /^-+$/.test(c))) {
        cleaned = `${cells[0]}: ${cells.slice(1).join(' – ')}`;
      } else {
        continue;
      }
    } else {
      cleaned = raw.replace(/^[-*•+]\s+/, '').replace(/^\d+[.)]\s+/, '');
    }

    if (cleaned.length > 100) {
      cleaned = `${cleaned.slice(0, 96).replace(/\s+\S*$/, '')}…`;
    }
    if (cleaned) items.push(cleaned);
    if (items.length >= 4) break;
  }
  return items;
}

function buildFallbackMindMap(
  lessonTitle: string,
  keyPoints: Array<{ heading: string; content: string }>
): TheoryMindMapData {
  const cleanCenter = lessonTitle.replace(/^Bài\s+\d+[:.]?\s*/i, '').trim() || lessonTitle;
  const branches: MindMapBranch[] = keyPoints.slice(0, 6).map((kp) => ({
    title: kp.heading.replace(/^\d+[.)]\s*/, '').trim() || kp.heading,
    children: extractConciseItems(kp.content),
  }));
  return { center: cleanCenter, branches };
}

interface ConnectorPath {
  id: string;
  d: string;
  stroke: string;
  dotX: number;
  dotY: number;
}

export const TheoryMindMap: React.FC<TheoryMindMapProps> = ({
  mindMap,
  lessonTitle,
  keyPoints,
}) => {
  const resolvedMap = useMemo<TheoryMindMapData>(() => {
    if (mindMap && mindMap.branches && mindMap.branches.length > 0) {
      return mindMap;
    }
    return buildFallbackMindMap(lessonTitle, keyPoints);
  }, [mindMap, lessonTitle, keyPoints]);

  const [collapsedMap, setCollapsedMap] = useState<Record<number, boolean>>({});
  const containerRef = useRef<HTMLDivElement | null>(null);
  const centerNodeRef = useRef<HTMLDivElement | null>(null);
  const branchRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [connectors, setConnectors] = useState<ConnectorPath[]>([]);
  const [svgSize, setSvgSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  // Reset collapsed state when lesson changes
  useEffect(() => {
    setCollapsedMap({});
  }, [lessonTitle, mindMap]);

  const totalBranches = resolvedMap.branches.length;
  const { leftIndices, rightIndices } = useMemo(() => {
    const left: number[] = [];
    const right: number[] = [];
    resolvedMap.branches.forEach((_, idx) => {
      // Balance branches evenly across left & right columns
      if (totalBranches === 1) {
        right.push(idx);
      } else if (idx % 2 === 0) {
        left.push(idx);
      } else {
        right.push(idx);
      }
    });
    return { leftIndices: left, rightIndices: right };
  }, [resolvedMap.branches, totalBranches]);

  const allCollapsed =
    totalBranches > 0 && resolvedMap.branches.every((_, idx) => Boolean(collapsedMap[idx]));

  const toggleAll = () => {
    if (allCollapsed) {
      setCollapsedMap({});
    } else {
      const next: Record<number, boolean> = {};
      resolvedMap.branches.forEach((_, idx) => {
        next[idx] = true;
      });
      setCollapsedMap(next);
    }
  };

  const toggleBranch = (idx: number) => {
    setCollapsedMap((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  // Measure DOM nodes and compute crisp curved Bezier SVG connectors
  useLayoutEffect(() => {
    const measure = () => {
      const container = containerRef.current;
      const centerEl = centerNodeRef.current;
      if (!container || !centerEl) return;

      const cRect = container.getBoundingClientRect();
      if (cRect.width === 0 || cRect.height === 0) return;
      const centerRect = centerEl.getBoundingClientRect();

      const nextPaths: ConnectorPath[] = [];

      const addPath = (idx: number, side: 'left' | 'right') => {
        const bEl = branchRefs.current[idx];
        if (!bEl) return;
        const bRect = bEl.getBoundingClientRect();
        const palette = BRANCH_PALETTES[idx % BRANCH_PALETTES.length];

        const startX =
          side === 'left' ? centerRect.left - cRect.left : centerRect.right - cRect.left;
        const startY = centerRect.top - cRect.top + centerRect.height / 2;

        const endX = side === 'left' ? bRect.right - cRect.left : bRect.left - cRect.left;
        const endY = bRect.top - cRect.top + bRect.height / 2;

        const dx = Math.abs(endX - startX);
        const cpOffset = Math.max(24, dx * 0.55);
        const cp1X = side === 'left' ? startX - cpOffset : startX + cpOffset;
        const cp2X = side === 'left' ? endX + cpOffset : endX - cpOffset;

        const d = `M ${startX} ${startY} C ${cp1X} ${startY}, ${cp2X} ${endY}, ${endX} ${endY}`;
        nextPaths.push({
          id: `branch-${idx}`,
          d,
          stroke: palette.stroke,
          dotX: endX,
          dotY: endY,
        });
      };

      leftIndices.forEach((idx) => addPath(idx, 'left'));
      rightIndices.forEach((idx) => addPath(idx, 'right'));

      setSvgSize({ w: cRect.width, h: cRect.height });
      setConnectors(nextPaths);
    };

    measure();
    const rafId = requestAnimationFrame(measure);
    const timer = window.setTimeout(measure, 180);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(() => {
        measure();
      });
      observer.observe(containerRef.current);
    }
    window.addEventListener('resize', measure);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [leftIndices, rightIndices, collapsedMap, resolvedMap]);

  if (resolvedMap.branches.length === 0) return null;

  const renderBranchCard = (idx: number, side: 'left' | 'right' | 'mobile') => {
    const branch = resolvedMap.branches[idx];
    const palette = BRANCH_PALETTES[idx % BRANCH_PALETTES.length];
    const isCollapsed = Boolean(collapsedMap[idx]);
    const hasChildren = branch.children.length > 0;
    const isLeft = side === 'left';

    return (
      <div key={idx} className="space-y-1.5">
        <div
          ref={(el) => {
            if (side !== 'mobile') {
              branchRefs.current[idx] = el;
            }
          }}
          className={`rounded-xl border shadow-2xs overflow-hidden transition-all ${palette.border} ${palette.bg}`}
        >
          <button
            type="button"
            onClick={() => hasChildren && toggleBranch(idx)}
            className={`w-full px-3 py-2 flex items-center gap-2 text-xs sm:text-[13px] font-bold ${palette.headerBg} ${palette.headerText} ${
              isLeft ? 'flex-row-reverse text-right' : 'text-left'
            } ${hasChildren ? 'cursor-pointer hover:brightness-105' : 'cursor-default'}`}
          >
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/25 text-[11px] font-extrabold shrink-0">
              {idx + 1}
            </span>
            <span className="flex-1 leading-snug">
              <MathRenderer content={branch.title} inline />
            </span>
            {hasChildren && (
              <span className="shrink-0 opacity-85 no-print">
                {isCollapsed ? (
                  <ChevronRight className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </span>
            )}
          </button>

          {hasChildren && !isCollapsed && (
            <div
              className={`p-2.5 space-y-1.5 ${
                isLeft ? 'border-r-0' : 'border-l-0'
              }`}
            >
              <ul
                className={`space-y-1.5 ${
                  isLeft
                    ? `pr-2.5 border-r-2 ${palette.stem}`
                    : `pl-2.5 border-l-2 ${palette.stem}`
                }`}
              >
                {branch.children.map((child, cIdx) => (
                  <li
                    key={cIdx}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs text-slate-800 leading-snug flex items-start gap-1.5 ${
                      palette.childBg
                    } ${palette.childBorder} ${
                      isLeft ? 'flex-row-reverse text-right' : 'text-left'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${palette.dot}`}
                    />
                    <span className="flex-1">
                      <MathRenderer content={child} inline />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3 break-inside-avoid">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 uppercase tracking-wide">
          <GitBranch className="w-4 h-4 text-violet-600" />
          <span>3. Sơ đồ tư duy</span>
        </h3>
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={toggleAll}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors"
          >
            {allCollapsed ? (
              <>
                <Maximize2 className="w-3 h-3" />
                <span>Mở rộng tất cả</span>
              </>
            ) : (
              <>
                <Minimize2 className="w-3 h-3" />
                <span>Thu gọn nhánh</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5 rounded-2xl border border-violet-200/80 bg-gradient-to-br from-slate-50/90 via-white to-violet-50/40 overflow-hidden">
        {/* Desktop & Tablet Bilateral Mind Map with SVG Bezier Connectors */}
        <div ref={containerRef} className="hidden md:block relative">
          {svgSize.w > 0 && svgSize.h > 0 && (
            <svg
              width={svgSize.w}
              height={svgSize.h}
              viewBox={`0 0 ${svgSize.w} ${svgSize.h}`}
              className="absolute inset-0 pointer-events-none z-0"
              aria-hidden="true"
            >
              {connectors.map((c) => (
                <g key={c.id}>
                  <path
                    d={c.d}
                    fill="none"
                    stroke={c.stroke}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeOpacity={0.78}
                  />
                  <circle cx={c.dotX} cy={c.dotY} r={4} fill={c.stroke} />
                </g>
              ))}
            </svg>
          )}

          <div className="relative z-10 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-x-9 lg:gap-x-12 items-center">
            {/* Left branches */}
            <div className="space-y-4">
              {leftIndices.map((idx) => renderBranchCard(idx, 'left'))}
            </div>

            {/* Central Topic Node */}
            <div className="flex items-center justify-center px-1">
              <div
                ref={centerNodeRef}
                className="w-44 lg:w-52 px-4 py-4 rounded-2xl bg-gradient-to-br from-indigo-700 via-violet-700 to-purple-700 text-white shadow-md ring-4 ring-violet-200/70 text-center space-y-1.5"
              >
                <div className="text-[10px] font-bold uppercase tracking-widest text-violet-200">
                  Trọng tâm bài học
                </div>
                <div className="text-xs lg:text-sm font-extrabold leading-snug">
                  <MathRenderer content={resolvedMap.center} inline />
                </div>
                <div className="text-[10px] text-violet-100/90 font-medium">
                  {resolvedMap.branches.length} nhánh kiến thức
                </div>
              </div>
            </div>

            {/* Right branches */}
            <div className="space-y-4">
              {rightIndices.map((idx) => renderBranchCard(idx, 'right'))}
            </div>
          </div>
        </div>

        {/* Mobile Vertical Tree Layout */}
        <div className="md:hidden space-y-3">
          <div className="px-4 py-3.5 rounded-2xl bg-gradient-to-br from-indigo-700 via-violet-700 to-purple-700 text-white shadow-sm ring-2 ring-violet-200 text-center space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-widest text-violet-200">
              Trọng tâm bài học
            </div>
            <div className="text-sm font-extrabold leading-snug">
              <MathRenderer content={resolvedMap.center} inline />
            </div>
          </div>

          <div className="pl-4 border-l-2 border-violet-300 space-y-3">
            {resolvedMap.branches.map((_, idx) => (
              <div key={idx} className="relative">
                <span
                  className="absolute -left-[22px] top-4 w-3 h-0.5 bg-violet-300"
                  aria-hidden="true"
                />
                {renderBranchCard(idx, 'mobile')}
              </div>
            ))}
          </div>
        </div>

        {!mindMap && (
          <p className="text-[11px] text-slate-500 italic text-center mt-3 no-print">
            Sơ đồ được tự động tổng hợp từ phần kiến thức trọng tâm đã lưu. Bấm{' '}
            <strong>Tạo lại tóm tắt AI</strong> để tạo sơ đồ từ khóa cô đọng hơn.
          </p>
        )}
      </div>
    </div>
  );
};
