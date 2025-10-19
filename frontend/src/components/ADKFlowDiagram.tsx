import React, { useCallback, useEffect, useState, useRef } from 'react';
import ReactFlow, {
  addEdge,
  useNodesState,
  useEdgesState,
  Controls,
  Background,
  BackgroundVariant,
  MarkerType,
  useReactFlow,
  ReactFlowProvider,
} from 'reactflow';
import type { Node, Edge, Connection } from 'reactflow';
import 'reactflow/dist/style.css';
import { AgentNode, ToolNode } from './FlowNodes';

const nodeTypes = {
  agent: AgentNode,
  tool: ToolNode,
};

// Logical left-to-right flow layout
export const startX = 50;
export const nodeSpacingX = 250;
export const nodeSpacingY = 180;  // Reasonable vertical spacing
export const toolOffsetY = -60;

// Define base positions
export const centerX = startX + nodeSpacingX * 2.5;  // Center alignment for vertical flow
export const baseY = 550;  // Adjusted base for better initial view

const initialNodes: Node[] = [
  // Root Agent - Medical Oncologist (top center - starts visible)
  {
    id: 'medical-oncologist',
    type: 'agent',
    position: { x: centerX, y: 50 },
    data: { 
      label: 'Medical Oncologist',
      status: 'idle',
      icon: 'medical_services',
      description: 'Root agent coordinating analysis',
      visible: true  // Only this node starts visible
    },
  },
  
  // Literature Review Coordinator (centered below Medical Oncologist)
  {
    id: 'lit-review-coordinator',
    type: 'agent',
    position: { x: centerX, y: 50 + nodeSpacingY },  // 230
    data: { 
      label: 'Literature Review Loop',
      status: 'idle',
      icon: 'loop',
      description: 'LoopAgent: Max 3 iterations with quality checks',
      visible: false
    },
  },
  
  // Sequential Pipeline Components
  // Query Generator (centered below Literature Review)
  {
    id: 'query-gen',
    type: 'agent',
    position: { x: centerX, y: 50 + nodeSpacingY * 2 },  // 410
    data: { 
      label: 'Query Generator',
      status: 'idle',
      icon: 'search',
      description: 'Maps mutations to pathways & creates semantic queries',
      visible: false
    },
  },
  
  // RAG Search agents will be created dynamically based on query count
  
  // Search Aggregator (centered below RAG searches)
  {
    id: 'search-aggregator',
    type: 'agent',
    position: { x: centerX, y: baseY + nodeSpacingY },
    data: { 
      label: 'Search Aggregator',
      status: 'idle',
      icon: 'merge_type',
      description: 'Combines & deduplicates results',
      visible: false
    },
  },
  
  // Paper Analysis agent (centered below Search Aggregator)
  {
    id: 'paper-analysis',
    type: 'agent',
    position: { x: centerX, y: baseY + nodeSpacingY * 2 },
    data: { 
      label: 'Paper Analysis',
      status: 'idle',
      icon: 'analytics',
      description: 'Scores papers & extracts treatments',
      visible: false
    },
  },
  
  // Quality Check node (positioned well below paper army)
  {
    id: 'quality-check',
    type: 'agent',
    position: { x: centerX, y: baseY + nodeSpacingY * 5 },  // Moved much lower to avoid paper nodes
    data: { 
      label: 'Quality Check',
      status: 'idle',
      icon: 'fact_check',
      description: 'Evaluates if results meet standards',
      visible: false
    },
  },
  
  // Tool nodes (positioned to the right of their associated agents)
  {
    id: 'gemini-api',
    type: 'tool',
    position: { x: centerX + nodeSpacingX * 2.5, y: 50 + nodeSpacingY * 2 },  // 410 - aligned with Query Generator, far right
    data: { label: 'Gemini 2.5 Flash', icon: 'auto_awesome', visible: false },
  },
  {
    id: 'pubmed-store',
    type: 'tool',
    position: { x: centerX + nodeSpacingX * 2.5, y: baseY - 80 },
    data: { label: 'PubMed Store', icon: 'database', visible: false },
  },
  {
    id: 'pathway-store',
    type: 'tool',
    position: { x: centerX + nodeSpacingX * 2.5, y: baseY },
    data: { label: 'Pathway Store', icon: 'account_tree', visible: false },
  },
  {
    id: 'clinical-trial-store',
    type: 'tool',
    position: { x: centerX + nodeSpacingX * 2.5, y: baseY + 80 },
    data: { label: 'Clinical Trial Store', icon: 'science', visible: false },
  },
  {
    id: 'gemini-pro',
    type: 'tool',
    position: { x: centerX + nodeSpacingX * 2.5, y: baseY + nodeSpacingY * 2 },
    data: { label: 'Gemini 2.5 Pro', icon: 'auto_awesome', visible: false },
  },
];

const initialEdges: Edge[] = [
  // Medical Oncologist to Literature Review Loop
  {
    id: 'e1',
    source: 'medical-oncologist',
    target: 'lit-review-coordinator',
    sourceHandle: 'source-bottom',
    targetHandle: 'target-top',
    animated: false,
    style: { strokeWidth: 2, opacity: 0 },
    hidden: true,
    markerEnd: { type: MarkerType.ArrowClosed },
  },
  
  // Literature Review Loop to Query Generator
  {
    id: 'e1b',
    source: 'lit-review-coordinator',
    target: 'query-gen',
    sourceHandle: 'source-bottom',
    targetHandle: 'target-top',
    animated: false,
    style: { strokeWidth: 2, opacity: 0 },
    hidden: true,
    markerEnd: { type: MarkerType.ArrowClosed },
  },
  
  // Query Generator to RAG searches and RAG to Aggregator edges will be created dynamically
  
  // Search Aggregator to Paper Analysis
  {
    id: 'e4',
    source: 'search-aggregator',
    target: 'paper-analysis',
    sourceHandle: 'source-bottom',
    targetHandle: 'target-top',
    animated: false,
    style: { strokeWidth: 2, opacity: 0 },
    hidden: true,
    markerEnd: { type: MarkerType.ArrowClosed },
  },
  
  // Paper Analysis to Quality Check
  {
    id: 'e5',
    source: 'paper-analysis',
    target: 'quality-check',
    sourceHandle: 'source-bottom',
    targetHandle: 'target-top',
    animated: false,
    style: { strokeWidth: 2, opacity: 0 },
    hidden: true,
    markerEnd: { type: MarkerType.ArrowClosed },
  },
  
  // Tool connections
  {
    id: 'tool-1',
    source: 'query-gen',
    target: 'gemini-api',
    sourceHandle: 'source-right',
    targetHandle: 'left',
    style: { strokeWidth: 1, strokeDasharray: '5 5', opacity: 0 },
    hidden: true,
  },
  // Tool connection for RAG will be created dynamically
  {
    id: 'tool-3',
    source: 'paper-analysis',
    target: 'gemini-pro',
    sourceHandle: 'source-right',
    targetHandle: 'left',
    style: { strokeWidth: 1, strokeDasharray: '5 5', opacity: 0 },
    hidden: true,
  },
];

interface ADKFlowDiagramProps {
  activeAgents?: string[];
  activeTools?: string[];
  iterationCount?: number;
  loopStatus?: 'idle' | 'running' | 'quality-check' | 'passed' | 'failed' | 'max-iterations';
  isRunning?: boolean;
  dynamicNodes?: Node[];
  dynamicEdges?: Edge[];
  nodeApiResponses?: Record<string, any>;
}

const ADKFlowDiagramInner: React.FC<ADKFlowDiagramProps> = ({ 
  activeAgents = [], 
  activeTools = [],
  iterationCount = 0,
  loopStatus = 'idle',
  isRunning = false,
  dynamicNodes = [],
  dynamicEdges = [],
  nodeApiResponses = {}
}) => {
  // Merge initial nodes with dynamic nodes
  const [nodes, setNodes, onNodesChange] = useNodesState([...initialNodes, ...dynamicNodes]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([...initialEdges, ...dynamicEdges]);
  const [revealedNodes, setRevealedNodes] = useState<Set<string>>(new Set(['medical-oncologist']));
  const flowRef = useRef<HTMLDivElement>(null);
  const { setViewport, getNode } = useReactFlow();
  const [lastRevealedNode, setLastRevealedNode] = useState<string | null>(null);
  
  // Progressive reveal logic with auto-scroll
  useEffect(() => {
    // Only process if we're running
    if (!isRunning) return;

    // Add new nodes to reveal based on active agents (accumulative)
    setRevealedNodes(prev => {
      const newNodes = new Set(prev); // Keep all previously revealed nodes
      let newestNode: string | null = null;
      
      activeAgents.forEach(agent => {
        if (!prev.has(agent)) {
          newestNode = agent;
        }
        newNodes.add(agent);
        
        // Also reveal associated tool nodes
        if (agent === 'query-gen') {
          newNodes.add('gemini-api');
        }
        if (agent.startsWith('rag-')) {
          // Show all data stores when RAG nodes are active
          newNodes.add('pubmed-store');
          newNodes.add('pathway-store');
          newNodes.add('clinical-trial-store');
        }
        if (agent === 'paper-analysis') {
          newNodes.add('gemini-pro');
        }
      });
      
      // Set the newest node for auto-scrolling
      if (newestNode) {
        setLastRevealedNode(newestNode);
      }
      
      // Only update if we're adding new nodes
      const hasNewNodes = [...newNodes].some(node => !prev.has(node));
      return hasNewNodes ? newNodes : prev;
    });
  }, [activeAgents, isRunning]);

  // Auto-scroll to newly revealed nodes
  useEffect(() => {
    if (lastRevealedNode) {
      const node = getNode(lastRevealedNode);
      if (node) {
        // Calculate the center position for the node
        const x = node.position.x + (node.width || 200) / 2;
        const y = node.position.y + (node.height || 100) / 2;
        
        // Smooth scroll to the node
        setViewport({
          x: -x + 640, // Center horizontally (assuming ~1280px width)
          y: -y + 400, // Center vertically (assuming ~800px height)
          zoom: 0.85,
        }, { duration: 800 });
      }
    }
  }, [lastRevealedNode, getNode, setViewport]);

  // Update nodes based on status and visibility - use useCallback to prevent loops
  const updateNodesAndEdges = useCallback(() => {
    setNodes((nds) =>
      nds.map((node) => {
        if (node.type === 'agent') {
          const isActive = activeAgents.includes(node.id);
          const isVisible = revealedNodes.has(node.id);
          let description = node.data.description;
          
          // Update loop status display
          if (node.id === 'lit-review-coordinator' && iterationCount > 0) {
            const isFinalized = loopStatus === 'passed' || loopStatus === 'max-iterations';
            const statusText = loopStatus === 'running' ? 'Processing...' :
                             loopStatus === 'quality-check' ? 'Validating Quality...' :
                             loopStatus === 'passed' ? 'Quality Standards Met ✓' :
                             loopStatus === 'failed' ? 'Refining Search...' :
                             loopStatus === 'max-iterations' ? 'Complete (Max Attempts)' : '';
            
            const mainStatus = isFinalized ? 'Finalized' : 'Pending Finalization';
            description = `LoopAgent: ${mainStatus} - ${statusText}`;
          }
          
          // Check if this node has an API response
          const hasApiResponse = nodeApiResponses[node.id];
          if (hasApiResponse) {
            console.log(`🔄 Node ${node.id} has API response:`, hasApiResponse);
          }
          
          // Only update if something changed
          const newStatus = isActive ? 'active' : node.data.status === 'active' ? 'complete' : node.data.status;
          const currentApiResponse = node.data.apiResponse;
          const shouldUpdate = node.data.status !== newStatus || 
                               node.data.visible !== isVisible || 
                               node.data.description !== description ||
                               currentApiResponse !== hasApiResponse;
          
          if (shouldUpdate) {
            console.log(`📝 Updating node ${node.id}:`, {
              oldStatus: node.data.status,
              newStatus,
              visible: isVisible,
              hasApiResponse: !!hasApiResponse,
              apiResponseChanged: currentApiResponse !== hasApiResponse
            });
            
            return {
              ...node,
              data: {
                ...node.data,
                status: newStatus,
                description,
                visible: isVisible,
                apiResponse: hasApiResponse,
              },
            };
          }
        } else if (node.type === 'tool') {
          const isActive = activeTools.includes(node.id);
          const isVisible = revealedNodes.has(node.id);
          
          // Only update if something changed
          if (node.data.active !== isActive || node.data.visible !== isVisible) {
            return {
              ...node,
              data: {
                ...node.data,
                active: isActive,
                visible: isVisible,
              },
            };
          }
        }
        return node;
      })
    );

    setEdges((eds) =>
      eds.map((edge) => {
        const isSourceActive = activeAgents.includes(edge.source);
        const isTargetActive = activeAgents.includes(edge.target) || activeTools.includes(edge.target);
        const isSourceVisible = revealedNodes.has(edge.source);
        const isTargetVisible = revealedNodes.has(edge.target);
        const shouldAnimate = isSourceActive && isTargetActive;
        const shouldBeVisible = isSourceVisible && isTargetVisible;
        
        // Only update if something changed
        if (edge.animated !== shouldAnimate || edge.hidden !== !shouldBeVisible) {
          return {
            ...edge,
            animated: shouldAnimate,
            hidden: !shouldBeVisible,
            style: {
              ...edge.style,
              opacity: shouldBeVisible ? 1 : 0,
              transition: 'opacity 0.5s ease',
            }
          };
        }
        return edge;
      })
    );
  }, [activeAgents, activeTools, iterationCount, loopStatus, revealedNodes, nodeApiResponses, setNodes, setEdges]);

  // Update nodes and edges when dependencies change
  useEffect(() => {
    updateNodesAndEdges();
  }, [updateNodesAndEdges]);
  
  // Update nodes and edges when dynamic ones change
  useEffect(() => {
    setNodes([...initialNodes, ...dynamicNodes]);
    setEdges([...initialEdges, ...dynamicEdges]);
  }, [dynamicNodes, dynamicEdges, setNodes, setEdges]);
  
  // Reset visibility only when starting a new run
  useEffect(() => {
    // We'll reset nodes in the main progressive reveal effect when isRunning changes from false to true
    // This prevents nodes from disappearing at the end of analysis
  }, []);

  const onConnect = useCallback(
    (params: Edge | Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  return (
    <div ref={flowRef} style={{ width: '100%', height: '100%' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        fitView={false}
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.5}
        maxZoom={1.5}
        defaultViewport={{ x: -100, y: 0, zoom: 0.85 }}
      >
        <Background 
          variant={BackgroundVariant.Dots} 
          gap={20} 
          size={1} 
          color="var(--glass-border)" 
          style={{ opacity: 0.3 }}
        />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
};

// Wrapper component to provide ReactFlow context
export const ADKFlowDiagram: React.FC<ADKFlowDiagramProps> = (props) => {
  return (
    <ReactFlowProvider>
      <ADKFlowDiagramInner {...props} />
    </ReactFlowProvider>
  );
};
