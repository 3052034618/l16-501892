import React, { useEffect, useState, useCallback, useRef } from 'react';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  BaseEdge,
  getStraightPath,
  type NodeProps,
  type EdgeProps,
  type Node,
  type Edge
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Server, RefreshCw, Clock, AlertTriangle, ArrowRight, Activity } from 'lucide-react';
import apiClient from '@/api/client';
import useAppStore from '@/store/useAppStore';
import type { TopologyData, TopologyNode, TopologyEdge } from '../../shared/types';
import { cn } from '@/lib/utils';

const CustomNode: React.FC<NodeProps<TopologyNode & { type: string }>> = ({ data, selected }) => {
  const errorRate = data.errorCount > 0 && data.requestCount > 0
    ? (data.errorCount / data.requestCount) * 100
    : 0;
  const hasErrors = errorRate > 0;

  const size = Math.min(80, Math.max(50, 50 + Math.log2(data.requestCount || 1) * 5));

  return (
    <div
      className={cn(
        'relative flex flex-col items-center justify-center rounded-2xl border-2 transition-all duration-300',
        selected
          ? 'border-sky-400 ring-2 ring-sky-400/30 ring-offset-2 ring-offset-slate-900'
          : hasErrors
            ? 'border-red-500/50'
            : 'border-slate-600'
      )}
      style={{
        width: size,
        height: size,
        background: hasErrors
          ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.2), rgba(185, 28, 28, 0.2))'
          : 'linear-gradient(135deg, rgba(14, 165, 233, 0.2), rgba(59, 130, 246, 0.2))',
        backdropFilter: 'blur(10px)'
      }}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-sky-500 !border-2 !border-slate-900"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-sky-500 !border-2 !border-slate-900"
      />

      <div className={cn(
        'p-2 rounded-xl mb-1',
        hasErrors ? 'bg-red-500/20' : 'bg-sky-500/20'
      )}>
        {hasErrors ? (
          <AlertTriangle className="w-5 h-5 text-red-400" />
        ) : (
          <Server className="w-5 h-5 text-sky-400" />
        )}
      </div>

      <p className="text-xs font-semibold text-slate-200 text-center px-2 truncate max-w-full">
        {data.serviceName}
      </p>

      <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-xs text-slate-400 whitespace-nowrap">
        {data.requestCount.toLocaleString()} req/s
      </div>

      {hasErrors && (
        <div className="absolute -top-2 -right-2 px-2 py-0.5 bg-red-500 rounded-full text-xs font-bold text-white">
          {errorRate.toFixed(0)}%
        </div>
      )}
    </div>
  );
};

const CustomEdge: React.FC<EdgeProps<TopologyEdge & { type: string }>> = ({
  sourceX,
  sourceY,
  targetX,
  targetY,
  data,
  selected
}) => {
  const [edgePath] = getStraightPath({
    sourceX,
    sourceY,
    targetX,
    targetY
  });

  const strokeWidth = Math.min(8, Math.max(1.5, Math.log2(data?.callCount || 1) + 1));
  const hasErrors = (data?.errorRate || 0) > 0;

  return (
    <>
      <BaseEdge
        path={edgePath}
        style={{
          stroke: selected
            ? '#0ea5e9'
            : hasErrors
              ? '#ef4444'
              : '#64748b',
          strokeWidth,
          opacity: selected ? 1 : 0.6
        }}
        markerEnd={`arrowclosed`}
      />
      {data && (
        <div
          style={{
            position: 'absolute',
            left: (sourceX + targetX) / 2 - 40,
            top: (sourceY + targetY) / 2 - 16,
            width: 80,
            pointerEvents: 'none'
          }}
        >
          <div className="px-2 py-1 bg-slate-800/90 rounded text-xs text-center border border-slate-600">
            <p className="text-slate-300 font-medium">{data.callCount} 次</p>
            <p className="text-slate-500">{data.avgLatency.toFixed(0)}ms</p>
          </div>
        </div>
      )}
    </>
  );
};

const nodeTypes = {
  custom: CustomNode
};

const edgeTypes = {
  custom: CustomEdge
};

const Topology: React.FC = () => {
  const { setLoading, loading } = useAppStore();
  const [topologyData, setTopologyData] = useState<TopologyData | null>(null);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [selectedNode, setSelectedNode] = useState<TopologyNode | null>(null);
  const [timeRange, setTimeRange] = useState<'1h' | '6h' | '24h' | '7d'>('1h');
  const reactFlowWrapper = useRef<HTMLDivElement>(null);

  const buildGraph = useCallback((data: TopologyData) => {
    const nodeSize = 80;
    const padding = 120;
    const cols = Math.ceil(Math.sqrt(data.nodes.length));
    const rows = Math.ceil(data.nodes.length / cols);

    const newNodes: Node[] = data.nodes.map((node, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = col * (nodeSize + padding) + padding;
      const y = row * (nodeSize + padding) + padding;

      return {
        id: node.id,
        type: 'custom',
        position: { x, y },
        data: node
      };
    });

    const newEdges: Edge[] = data.edges.map(edge => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: 'custom',
      data: edge,
      animated: edge.errorRate > 0
    }));

    setNodes(newNodes);
    setEdges(newEdges);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      setLoading('topology', true);
      try {
        const now = Date.now();
        const ranges = {
          '1h': 60 * 60 * 1000,
          '6h': 6 * 60 * 60 * 1000,
          '24h': 24 * 60 * 60 * 1000,
          '7d': 7 * 24 * 60 * 60 * 1000
        };
        const startTime = now - ranges[timeRange];

        const data = await apiClient.topology.get(startTime, now);
        setTopologyData(data);
        buildGraph(data);
      } catch (error) {
        console.error('Failed to fetch topology:', error);
      } finally {
        setLoading('topology', false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, [setLoading, timeRange, buildGraph]);

  const handleRefresh = async () => {
    const now = Date.now();
    const ranges = {
      '1h': 60 * 60 * 1000,
      '6h': 6 * 60 * 60 * 1000,
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000
    };
    const startTime = now - ranges[timeRange];

    try {
      const data = await apiClient.topology.get(startTime, now);
      setTopologyData(data);
      buildGraph(data);
    } catch (error) {
      console.error('Refresh failed:', error);
    }
  };

  const totalRequests = topologyData?.nodes.reduce((sum, n) => sum + n.requestCount, 0) || 0;
  const totalErrors = topologyData?.nodes.reduce((sum, n) => sum + n.errorCount, 0) || 0;
  const errorRate = totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0;

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-100">服务拓扑</h2>
          <p className="text-sm text-slate-400 mt-1">基于调用链自动推导的服务间依赖关系</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-slate-800 rounded-lg p-1 border border-slate-700">
            {(['1h', '6h', '24h', '7d'] as const).map(range => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={cn(
                  'px-3 py-1.5 text-sm rounded-md transition-colors',
                  timeRange === range
                    ? 'bg-sky-500 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                )}
              >
                {range}
              </button>
            ))}
          </div>
          <button
            onClick={handleRefresh}
            className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <RefreshCw className={cn(
              'w-5 h-5 text-slate-400',
              loading.topology && 'animate-spin'
            )} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <Server className="w-4 h-4" />
            <span>服务数量</span>
          </div>
          <p className="text-2xl font-bold text-sky-400">
            {topologyData?.nodes.length || 0}
          </p>
        </div>
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <ArrowRight className="w-4 h-4" />
            <span>调用关系</span>
          </div>
          <p className="text-2xl font-bold text-emerald-400">
            {topologyData?.edges.length || 0}
          </p>
        </div>
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <Activity className="w-4 h-4" />
            <span>总请求数</span>
          </div>
          <p className="text-2xl font-bold text-amber-400">
            {totalRequests.toLocaleString()}
          </p>
        </div>
        <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-1">
            <AlertTriangle className="w-4 h-4" />
            <span>错误率</span>
          </div>
          <p className={cn(
            'text-2xl font-bold',
            errorRate > 5 ? 'text-red-400' : 'text-emerald-400'
          )}>
            {errorRate.toFixed(2)}%
          </p>
        </div>
      </div>

      <div className="flex-1 flex gap-6 overflow-hidden">
        <div ref={reactFlowWrapper} className="flex-1 rounded-xl border border-slate-700 bg-slate-800/30 overflow-hidden">
          {loading.topology && !topologyData ? (
            <div className="h-full flex items-center justify-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sky-500" />
            </div>
          ) : nodes.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500">
              <Server className="w-16 h-16 mb-4 opacity-50" />
              <p>暂无拓扑数据</p>
            </div>
          ) : (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodeClick={(_, node) => setSelectedNode(node.data as TopologyNode)}
              onPaneClick={() => setSelectedNode(null)}
              fitView
              fitViewOptions={{ padding: 0.2 }}
              proOptions={{ hideAttribution: true }}
            >
              <Background color="#334155" gap={20} />
              <Controls
                className="!bg-slate-800 !border-slate-700 !rounded-lg"
                position="bottom-right"
              />
              <MiniMap
                className="!bg-slate-800 !border-slate-700 !rounded-lg"
                nodeColor={(node) => {
                  const data = node.data as TopologyNode;
                  return data.errorCount > 0 ? '#ef4444' : '#0ea5e9';
                }}
                maskColor="rgba(15, 23, 42, 0.7)"
                position="bottom-left"
              />
            </ReactFlow>
          )}
        </div>

        {selectedNode && (
          <div className="w-80 bg-slate-800/50 rounded-xl border border-slate-700 p-6 overflow-auto">
            <h3 className="text-lg font-semibold text-slate-100 mb-4">服务详情</h3>

            <div className="space-y-4">
              <div className="p-4 bg-slate-700/30 rounded-xl border border-slate-600/30">
                <div className="flex items-center gap-3 mb-3">
                  <div className={cn(
                    'p-2 rounded-lg',
                    selectedNode.errorCount > 0 ? 'bg-red-500/20' : 'bg-sky-500/20'
                  )}>
                    {selectedNode.errorCount > 0 ? (
                      <AlertTriangle className="w-6 h-6 text-red-400" />
                    ) : (
                      <Server className="w-6 h-6 text-sky-400" />
                    )}
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-100">{selectedNode.serviceName}</h4>
                    <p className="text-xs text-slate-500">ID: {selectedNode.id}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-700/30 rounded-lg border border-slate-600/30">
                  <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
                    <Activity className="w-3.5 h-3.5" />
                    <span>请求数</span>
                  </div>
                  <p className="text-xl font-bold text-slate-100">
                    {selectedNode.requestCount.toLocaleString()}
                  </p>
                </div>
                <div className="p-3 bg-slate-700/30 rounded-lg border border-slate-600/30">
                  <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>错误数</span>
                  </div>
                  <p className={cn(
                    'text-xl font-bold',
                    selectedNode.errorCount > 0 ? 'text-red-400' : 'text-emerald-400'
                  )}>
                    {selectedNode.errorCount}
                  </p>
                </div>
                <div className="p-3 bg-slate-700/30 rounded-lg border border-slate-600/30">
                  <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>平均延迟</span>
                  </div>
                  <p className="text-xl font-bold text-amber-400">
                    {selectedNode.avgLatency.toFixed(0)}ms
                  </p>
                </div>
                <div className="p-3 bg-slate-700/30 rounded-lg border border-slate-600/30">
                  <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>P99 延迟</span>
                  </div>
                  <p className="text-xl font-bold text-purple-400">
                    {selectedNode.p99Latency.toFixed(0)}ms
                  </p>
                </div>
              </div>

              {topologyData && (
                <div className="pt-4 border-t border-slate-700">
                  <h5 className="text-sm font-medium text-slate-300 mb-3">调用关系</h5>
                  <div className="space-y-2">
                    {topologyData.edges
                      .filter(e => e.source === selectedNode.id || e.target === selectedNode.id)
                      .map(edge => {
                        const isSource = edge.source === selectedNode.id;
                        const otherNodeId = isSource ? edge.target : edge.source;
                        const otherNode = topologyData.nodes.find(n => n.id === otherNodeId);
                        return (
                          <div
                            key={edge.id}
                            className="p-3 bg-slate-700/30 rounded-lg border border-slate-600/30 text-sm"
                          >
                            <div className="flex items-center gap-2 mb-1">
                              {isSource ? (
                                <ArrowRight className="w-4 h-4 text-emerald-400" />
                              ) : (
                                <ArrowRight className="w-4 h-4 text-sky-400 transform rotate-180" />
                              )}
                              <span className="text-slate-200">
                                {otherNode?.serviceName || otherNodeId}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-slate-500">
                              <span>{edge.callCount} 次</span>
                              <span>{edge.avgLatency.toFixed(0)}ms</span>
                              {edge.errorRate > 0 && (
                                <span className="text-red-400">{edge.errorRate.toFixed(1)}% 错误</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Topology;
