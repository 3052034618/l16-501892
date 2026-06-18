import React, { useState } from 'react';
import { X, Clock, AlertCircle, Server, Tag, Calendar, ChevronDown, ChevronRight } from 'lucide-react';
import type { Span } from '../../shared/types';
import { cn } from '@/lib/utils';

interface SpanDetailProps {
  span: Span;
  onClose: () => void;
}

const SpanDetail: React.FC<SpanDetailProps> = ({ span, onClose }) => {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['attributes', 'events']));

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  const formatTime = (timestamp: number): string => {
    const date = new Date(timestamp / 1e6);
    const base = date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    const ms = Math.floor((timestamp / 1e6) % 1000).toString().padStart(3, '0');
    return `${base}.${ms}`;
  };

  const formatDuration = (nanoseconds: number): string => {
    const ms = nanoseconds / 1e6;
    if (ms < 1) return `${(ms * 1000).toFixed(2)} µs`;
    if (ms < 1000) return `${ms.toFixed(2)} ms`;
    return `${(ms / 1000).toFixed(3)} s`;
  };

  const duration = span.endTimeUnixNano - span.startTimeUnixNano;
  const isError = span.status.code === 'ERROR';

  const SectionHeader: React.FC<{ title: string; section: string; icon: React.ReactNode }> = ({ title, section, icon }) => (
    <button
      onClick={() => toggleSection(section)}
      className="w-full flex items-center gap-3 px-4 py-3 bg-slate-800/50 hover:bg-slate-700/50 transition-colors rounded-lg"
    >
      {expandedSections.has(section) ? (
        <ChevronDown className="w-4 h-4 text-slate-400" />
      ) : (
        <ChevronRight className="w-4 h-4 text-slate-400" />
      )}
      {icon}
      <span className="font-medium text-slate-200">{title}</span>
    </button>
  );

  return (
    <div className="h-full flex flex-col bg-slate-800 border-l border-slate-700">
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
        <h3 className="text-lg font-semibold text-slate-100">Span 详情</h3>
        <button
          onClick={onClose}
          className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
        >
          <X className="w-5 h-5 text-slate-400" />
        </button>
      </div>

      <div className="flex-1 overflow-auto p-6 space-y-6">
        <div className={cn(
          'p-4 rounded-xl',
          isError ? 'bg-red-500/10 border border-red-500/30' : 'bg-slate-700/30 border border-slate-600/30'
        )}>
          <div className="flex items-start gap-3">
            <div className={cn(
              'p-2 rounded-lg',
              isError ? 'bg-red-500/20 text-red-400' : 'bg-sky-500/20 text-sky-400'
            )}>
              {isError ? <AlertCircle className="w-6 h-6" /> : <Server className="w-6 h-6" />}
            </div>
            <div className="flex-1">
              <h4 className="text-lg font-semibold text-slate-100">{span.name}</h4>
              <p className="text-sm text-slate-400 mt-1">{span.serviceName}</p>
              {isError && span.status.message && (
                <p className="mt-2 text-sm text-red-400 font-medium">{span.status.message}</p>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 bg-slate-700/30 rounded-xl border border-slate-600/30">
            <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
              <Clock className="w-4 h-4" />
              <span>耗时</span>
            </div>
            <p className={cn(
              'text-xl font-bold',
              isError ? 'text-red-400' : 'text-sky-400'
            )}>
              {formatDuration(duration)}
            </p>
          </div>
          <div className="p-4 bg-slate-700/30 rounded-xl border border-slate-600/30">
            <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
              <Calendar className="w-4 h-4" />
              <span>状态</span>
            </div>
            <p className={cn(
              'text-xl font-bold',
              isError ? 'text-red-400' : 'text-emerald-400'
            )}>
              {span.status.code}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="p-4 bg-slate-700/30 rounded-xl border border-slate-600/30 space-y-3">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-slate-500">Span ID</span>
                <p className="text-slate-200 font-mono mt-1">{span.spanId}</p>
              </div>
              <div>
                <span className="text-slate-500">Trace ID</span>
                <p className="text-slate-200 font-mono mt-1">{span.traceId}</p>
              </div>
              <div>
                <span className="text-slate-500">类型</span>
                <p className="text-slate-200 mt-1">{span.kind}</p>
              </div>
              <div>
                <span className="text-slate-500">父Span</span>
                <p className="text-slate-200 font-mono mt-1">{span.parentSpanId || '-'}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <SectionHeader
            title="属性 (Attributes)"
            section="attributes"
            icon={<Tag className="w-4 h-4 text-sky-400" />}
          />
          {expandedSections.has('attributes') && (
            <div className="bg-slate-900/50 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <tbody>
                  {Object.entries(span.attributes).map(([key, value], index) => (
                    <tr key={key} className={index % 2 === 0 ? 'bg-slate-800/30' : ''}>
                      <td className="px-4 py-2 text-slate-400 font-mono text-xs border-r border-slate-700 w-1/3">
                        {key}
                      </td>
                      <td className="px-4 py-2 text-slate-200 font-mono text-xs">
                        {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {span.events && span.events.length > 0 && (
          <div className="space-y-3">
            <SectionHeader
              title={`事件 (Events) - ${span.events.length}`}
              section="events"
              icon={<AlertCircle className="w-4 h-4 text-amber-400" />}
            />
            {expandedSections.has('events') && (
              <div className="space-y-2">
                {span.events.map((event, index) => (
                  <div key={index} className="p-3 bg-slate-700/30 rounded-lg border border-slate-600/30">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-slate-200">{event.name}</span>
                      <span className="text-xs text-slate-500">
                        {formatTime(event.timeUnixNano)}
                      </span>
                    </div>
                    {Object.keys(event.attributes).length > 0 && (
                      <div className="bg-slate-900/50 rounded p-2 text-xs font-mono">
                        {Object.entries(event.attributes).map(([key, value]) => (
                          <div key={key} className="flex gap-2">
                            <span className="text-slate-500">{key}:</span>
                            <span className="text-slate-300">{String(value)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {isError && span.events?.some(e => e.name === 'exception') && (
          <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
            <h5 className="text-red-400 font-semibold mb-2 flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              异常堆栈
            </h5>
            {span.events
              .filter(e => e.name === 'exception')
              .map((event, index) => (
                <pre
                  key={index}
                  className="text-xs font-mono text-red-300 bg-red-500/5 p-3 rounded-lg overflow-auto max-h-48"
                >
                  {event.attributes['exception.stacktrace'] || event.attributes['exception.message'] || '无堆栈信息'}
                </pre>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SpanDetail;
