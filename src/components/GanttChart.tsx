import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, AlertCircle, Clock, Server, Globe, Database, MessageSquare } from 'lucide-react';
import type { Span } from '../../shared/types';
import { cn } from '@/lib/utils';

interface SpanTreeNode extends Span {
  children: SpanTreeNode[];
  depth: number;
  relativeStart: number;
  relativeEnd: number;
}

interface GanttChartProps {
  spans: Span[];
  onSpanClick?: (span: Span) => void;
  selectedSpanId?: string;
}

const kindIcons = {
  SERVER: Server,
  CLIENT: Globe,
  PRODUCER: MessageSquare,
  CONSUMER: MessageSquare,
  INTERNAL: Database
};

const serviceColors = [
  'from-sky-500 to-blue-600',
  'from-emerald-500 to-green-600',
  'from-amber-500 to-orange-600',
  'from-purple-500 to-violet-600',
  'from-pink-500 to-rose-600',
  'from-cyan-500 to-teal-600',
  'from-indigo-500 to-blue-700',
  'from-lime-500 to-green-500'
];

const GanttChart: React.FC<GanttChartProps> = ({ spans, onSpanClick, selectedSpanId }) => {
  const [collapsedSpans, setCollapsedSpans] = useState<Set<string>>(new Set());

  const { tree, minTime, maxTime } = useMemo(() => {
    if (spans.length === 0) {
      return { tree: [], minTime: 0, maxTime: 0 };
    }

    const spanMap = new Map<string, SpanTreeNode>();
    const rootSpans: SpanTreeNode[] = [];
    let minTime = Infinity;
    let maxTime = -Infinity;

    spans.forEach(span => {
      minTime = Math.min(minTime, span.startTimeUnixNano);
      maxTime = Math.max(maxTime, span.endTimeUnixNano);
    });

    spans.forEach(span => {
      const node: SpanTreeNode = {
        ...span,
        children: [],
        depth: 0,
        relativeStart: span.startTimeUnixNano - minTime,
        relativeEnd: span.endTimeUnixNano - minTime
      };
      spanMap.set(span.spanId, node);
    });

    spans.forEach(span => {
      const node = spanMap.get(span.spanId)!;
      if (span.parentSpanId && spanMap.has(span.parentSpanId)) {
        const parent = spanMap.get(span.parentSpanId)!;
        parent.children.push(node);
        node.depth = parent.depth + 1;
      } else {
        rootSpans.push(node);
      }
    });

    const sortTree = (nodes: SpanTreeNode[]): SpanTreeNode[] => {
      return nodes
        .sort((a, b) => a.startTimeUnixNano - b.startTimeUnixNano)
        .map(node => ({
          ...node,
          children: sortTree(node.children)
        }));
    };

    return { tree: sortTree(rootSpans), minTime, maxTime };
  }, [spans]);

  const serviceColorMap = useMemo(() => {
    const services = Array.from(new Set(spans.map(s => s.serviceName)));
    const map = new Map<string, string>();
    services.forEach((service, index) => {
      map.set(service, serviceColors[index % serviceColors.length]);
    });
    return map;
  }, [spans]);

  const totalDuration = maxTime - minTime;

  const toggleCollapse = (spanId: string) => {
    const newCollapsed = new Set(collapsedSpans);
    if (newCollapsed.has(spanId)) {
      newCollapsed.delete(spanId);
    } else {
      newCollapsed.add(spanId);
    }
    setCollapsedSpans(newCollapsed);
  };

  const formatDuration = (nanoseconds: number): string => {
    const ms = nanoseconds / 1e6;
    if (ms < 1) return `${(ms * 1000).toFixed(0)}µs`;
    if (ms < 1000) return `${ms.toFixed(2)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  const renderSpan = (node: SpanTreeNode, isLast: boolean): React.ReactNode => {
    const isCollapsed = collapsedSpans.has(node.spanId);
    const hasChildren = node.children.length > 0;
    const isError = node.status.code === 'ERROR';
    const isSelected = selectedSpanId === node.spanId;
    const KindIcon = kindIcons[node.kind] || Server;
    const colorClass = serviceColorMap.get(node.serviceName) || serviceColors[0];

    const leftPercent = totalDuration > 0 ? (node.relativeStart / totalDuration) * 100 : 0;
    const widthPercent = totalDuration > 0 ? ((node.relativeEnd - node.relativeStart) / totalDuration) * 100 : 0;

    return (
      <React.Fragment key={node.spanId}>
        <div
          className={cn(
            'group relative flex items-center hover:bg-slate-700/30 transition-colors cursor-pointer',
            isSelected && 'bg-sky-500/10',
            isError && 'bg-red-500/10'
          )}
          style={{ paddingLeft: `${node.depth * 24 + 12}px` }}
          onClick={() => onSpanClick?.(node)}
        >
          <div className="flex items-center gap-2 py-2 px-3 min-w-[280px] border-r border-slate-700">
            {hasChildren ? (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCollapse(node.spanId);
                }}
                className="p-0.5 hover:bg-slate-600 rounded transition-colors"
              >
                {isCollapsed ? (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>
            ) : (
              <span className="w-5" />
            )}
            
            <div className={cn(
              'p-1.5 rounded-lg',
              isError ? 'bg-red-500/20 text-red-400' : 'bg-slate-700/50 text-slate-300'
            )}>
              {isError ? <AlertCircle className="w-4 h-4" /> : <KindIcon className="w-4 h-4" />}
            </div>
            
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-200 truncate">{node.name}</p>
              <p className="text-xs text-slate-500 truncate">{node.serviceName}</p>
            </div>
          </div>

          <div className="relative flex-1 h-12 px-2">
            <div
              className={cn(
                'absolute top-1/2 -translate-y-1/2 h-7 rounded-md overflow-hidden group-hover:ring-2 ring-offset-1 ring-offset-slate-900 transition-all',
                isError ? 'ring-red-500/50' : 'ring-sky-500/30'
              )}
              style={{
                left: `${leftPercent}%`,
                width: `${Math.max(widthPercent, 0.5)}%`
              }}
            >
              <div className={cn(
                'w-full h-full bg-gradient-to-r flex items-center px-2',
                isError ? 'from-red-600 to-red-500' : colorClass
              )}>
                <span className="text-xs font-medium text-white whitespace-nowrap flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {formatDuration(node.endTimeUnixNano - node.startTimeUnixNano)}
                </span>
              </div>
            </div>
            
            {isError && (
              <div
                className="absolute top-1/2 -translate-y-1/2 right-2 animate-pulse"
                style={{ left: `${leftPercent + widthPercent}%` }}
              >
                <AlertCircle className="w-5 h-5 text-red-400" />
              </div>
            )}
          </div>
        </div>

        {!isCollapsed && hasChildren && node.children.map((child, index) =>
          renderSpan(child, index === node.children.length - 1)
        )}
      </React.Fragment>
    );
  };

  const timeMarkers = useMemo(() => {
    const markers: { time: number; label: string }[] = [];
    const step = totalDuration / 5;
    for (let i = 0; i <= 5; i++) {
      const time = minTime + step * i;
      markers.push({
        time,
        label: formatDuration(step * i)
      });
    }
    return markers;
  }, [minTime, totalDuration]);

  if (spans.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500">
        <p>暂无Span数据</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/50 overflow-hidden">
      <div className="flex border-b border-slate-700 bg-slate-800/80">
        <div className="min-w-[280px] px-3 py-2 text-sm font-medium text-slate-400 border-r border-slate-700">
          调用链
        </div>
        <div className="flex-1 relative h-9">
          {timeMarkers.map((marker, index) => (
            <div
              key={index}
              className="absolute top-0 text-xs text-slate-500 transform -translate-x-1/2"
              style={{ left: `${(index / 5) * 100}%` }}
            >
              {marker.label}
            </div>
          ))}
          <div className="absolute bottom-0 left-0 right-0 h-px bg-slate-700" />
        </div>
      </div>

      <div className="max-h-[600px] overflow-auto">
        {tree.map((node, index) => renderSpan(node, index === tree.length - 1))}
      </div>
    </div>
  );
};

export default GanttChart;
