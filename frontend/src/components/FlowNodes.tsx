import React, { useState } from 'react';
import { Handle, Position } from 'reactflow';
import { createPortal } from 'react-dom';

interface AgentNodeData {
  label: string;
  status: 'idle' | 'active' | 'complete';
  icon: string;
  description: string;
  visible?: boolean;
  apiResponse?: any;
  compact?: boolean;
}

export const AgentNode: React.FC<{ data: AgentNodeData }> = ({ data }) => {
  const [isHoveringNode, setIsHoveringNode] = useState(false);
  const [isHoveringTooltip, setIsHoveringTooltip] = useState(false);
  const [nodeRect, setNodeRect] = useState<DOMRect | null>(null);
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [hasAnimated, setHasAnimated] = useState(false);
  const nodeRef = React.useRef<HTMLDivElement>(null);
  
  // Show tooltip when hovering over either node or tooltip
  const showTooltip = (isHoveringNode || isHoveringTooltip) && data.apiResponse && nodeRect;
  
  // Track when node becomes visible for the first time
  React.useEffect(() => {
    if (data.visible && !hasAnimated) {
      setHasAnimated(true);
    }
  }, [data.visible, hasAnimated]);
  
  // Debug logging
  if (data.label === 'Query Generator') {
    console.log('🎨 Query Generator node render:', {
      hasApiResponse: !!data.apiResponse,
      apiResponse: data.apiResponse,
      status: data.status,
      visible: data.visible,
      showTooltip: showTooltip,
      isHoveringNode,
      isHoveringTooltip
    });
  }
  
  const statusColors = {
    idle: 'var(--glass-border)',
    active: 'var(--adk-primary)',
    complete: 'var(--success)'
  };

  const statusClass = data.status === 'active' ? 'active-pulse' : '';
  const visibilityClass = data.visible === false ? 'node-hidden' : 'node-visible';
  const animationClass = data.visible && !hasAnimated ? 'node-entering' : '';
  
  const handleNodeMouseEnter = () => {
    console.log(`🖱️ Mouse enter on node ${data.label}`);
    if (data.apiResponse && nodeRef.current) {
      const rect = nodeRef.current.getBoundingClientRect();
      setNodeRect(rect);
      setIsHoveringNode(true);
    }
  };
  
  const handleNodeMouseLeave = () => {
    console.log(`🖱️ Mouse leave from node ${data.label}`);
    setIsHoveringNode(false);
  };
  
  const handleTooltipMouseEnter = () => {
    console.log(`📝 Mouse enter on tooltip for ${data.label}`);
    setIsHoveringTooltip(true);
  };
  
  const handleTooltipMouseLeave = () => {
    console.log(`📝 Mouse leave from tooltip for ${data.label}`);
    setIsHoveringTooltip(false);
  };
  
  const handleCopyClick = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data.apiResponse, null, 2));
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 2000);
      console.log('📋 Copied API response to clipboard');
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  };

  return (
    <>
      <div 
        ref={nodeRef}
        className={`agent-node ${statusClass} ${visibilityClass} ${animationClass}`}
        style={{
          background: 'rgba(30, 30, 30, 0.9)',
          borderColor: statusColors[data.status],
          borderWidth: data.compact ? '1px' : '2px',
          borderStyle: 'solid',
          borderRadius: '8px',
          padding: data.compact ? '8px' : '12px',
          minWidth: data.compact ? '100px' : '120px',
          textAlign: 'center',
          position: 'relative',
          overflow: 'visible'  // Ensure overflow is visible
        }}
        onMouseEnter={handleNodeMouseEnter}
        onMouseLeave={handleNodeMouseLeave}
      >
      {/* Handles for connections */}
      <Handle type="target" position={Position.Top} id="target-top" />
      <Handle type="target" position={Position.Bottom} id="target-bottom" />
      <Handle type="target" position={Position.Left} id="target-left" />
      <Handle type="target" position={Position.Right} id="target-right" />
      
      <Handle type="source" position={Position.Top} id="source-top" />
      <Handle type="source" position={Position.Bottom} id="source-bottom" />
      <Handle type="source" position={Position.Left} id="source-left" />
      <Handle type="source" position={Position.Right} id="source-right" />

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: data.compact ? '4px' : '8px' }}>
        <span className="material-icons" style={{ 
          fontSize: data.compact ? '20px' : '32px', 
          color: statusColors[data.status]
        }}>
          {data.icon}
        </span>
        <h4 className={data.compact ? "label-medium" : "title-medium"} style={{ margin: 0 }}>{data.label}</h4>
        {!data.compact && (
          <p className="body-small text-secondary" style={{ margin: 0 }}>{data.description}</p>
        )}
      </div>

      {data.status === 'active' && (
        <div className="processing-ring" style={{
          position: 'absolute',
          top: '-4px',
          right: '-4px',
          width: '24px',
          height: '24px'
        }}></div>
      )}
      
      </div>
      
      {/* Render tooltip using portal to escape React Flow constraints */}
      {showTooltip && createPortal(
        <div 
          id={`tooltip-${data.label.replace(/\s+/g, '-')}`}
          className="api-response-tooltip"
          style={{
            position: 'fixed',
            top: nodeRect.bottom - 2, // Slight overlap to prevent gap issues
            left: nodeRect.left + nodeRect.width / 2,
            transform: 'translateX(-50%)',
            background: 'rgba(20, 20, 20, 0.98)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            borderRadius: '8px',
            padding: '12px',
            paddingTop: '16px', // Extra padding at top to compensate for overlap
            minWidth: '300px',
            maxWidth: '500px',
            maxHeight: '400px',
            overflowY: 'auto',
            overflowX: 'hidden',
            zIndex: 10000,
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.8)',
            pointerEvents: 'auto',
            display: 'block',
            cursor: 'auto',
          }}
          onMouseEnter={handleTooltipMouseEnter}
          onMouseLeave={handleTooltipMouseLeave}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <h5 className="label-medium" style={{ margin: 0, color: 'var(--adk-primary)' }}>
              API Response
            </h5>
            <button
              onClick={handleCopyClick}
              style={{
                background: 'transparent',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                borderRadius: '4px',
                padding: '4px 8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                color: copyFeedback ? 'var(--success)' : 'var(--text-secondary)',
                transition: 'all 0.2s ease',
                fontSize: '12px',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.3)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.2)';
              }}
              aria-label="Copy JSON"
            >
              <span className="material-icons" style={{ fontSize: '16px' }}>
                {copyFeedback ? 'check' : 'content_copy'}
              </span>
              {copyFeedback ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <pre style={{
            margin: 0,
            fontSize: '11px',
            fontFamily: 'monospace',
            color: 'var(--text-primary)',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word'
          }}>
            {JSON.stringify(data.apiResponse, null, 2)}
          </pre>
        </div>,
        document.body
      )}
    </>
  );
};

interface ToolNodeData {
  label: string;
  icon: string;
  active?: boolean;
  visible?: boolean;
}

export const ToolNode: React.FC<{ data: ToolNodeData }> = ({ data }) => {
  const visibilityClass = data.visible === false ? 'node-hidden' : 'node-visible';
  
  return (
    <div 
      className={`tool-node ${visibilityClass}`}
      style={{
        background: data.active ? 'rgba(var(--adk-primary-rgb), 0.2)' : 'rgba(0, 0, 0, 0.3)',
        border: `1px dashed ${data.active ? 'var(--adk-primary)' : 'var(--glass-border)'}`,
        borderRadius: 'var(--radius-sm)',
        padding: '12px',
        minWidth: '140px',
        textAlign: 'center',
        transition: 'all 0.3s ease'
      }}
    >
      <Handle type="target" position={Position.Top} id="top" />
      <Handle type="target" position={Position.Bottom} id="bottom" />
      <Handle type="target" position={Position.Left} id="left" />
      <Handle type="target" position={Position.Right} id="right" />

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span className="material-icons" style={{ 
          fontSize: '20px', 
          color: data.active ? 'var(--adk-primary)' : 'var(--text-muted)'
        }}>
          {data.icon}
        </span>
        <span className="label-medium">{data.label}</span>
      </div>
    </div>
  );
};

// Add styles for the nodes
const nodeStyles = `
  .agent-node {
    cursor: grab;
    /* Transition for status changes only (border color, etc) */
    transition: border-color 0.3s ease, box-shadow 0.3s ease, transform 0.2s ease;
    overflow: visible !important;
  }

  .agent-node:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 16px rgba(0, 0, 0, 0.2);
  }
  
  /* Ensure React Flow doesn't clip our tooltip */
  .react-flow__node {
    overflow: visible !important;
  }
  
  .api-response-tooltip {
    /* Additional styles to ensure visibility */
    opacity: 1 !important;
    visibility: visible !important;
  }

  /* Node visibility states */
  .node-hidden {
    opacity: 0;
    transform: scale(0.8);
    pointer-events: none;
    transition: none; /* No transition when hidden */
  }

  .node-visible {
    opacity: 1;
    transform: scale(1);
    /* No animation here - just the final state */
  }
  
  /* Animation only for newly appearing nodes */
  .node-entering {
    animation: fadeInScale 0.5s ease-out;
  }

  @keyframes fadeInScale {
    from {
      opacity: 0;
      transform: scale(0.8);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }

  .agent-node.active-pulse {
    animation: pulse-glow 2s ease-in-out infinite;
  }

  @keyframes pulse-glow {
    0%, 100% {
      box-shadow: 0 0 20px rgba(var(--adk-primary-rgb), 0.4);
    }
    50% {
      box-shadow: 0 0 40px rgba(var(--adk-primary-rgb), 0.6);
    }
  }

  .processing-ring {
    border: 3px solid var(--glass-border);
    border-top-color: var(--adk-primary);
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  .tool-node {
    cursor: grab;
  }

  /* React Flow handle styles */
  .react-flow__handle {
    width: 8px;
    height: 8px;
    background: var(--adk-primary);
    border: 2px solid var(--bg-primary);
  }

  .react-flow__handle-connecting {
    background: var(--success);
  }

  .react-flow__edge-path {
    stroke: var(--glass-border);
    stroke-width: 2;
  }

  .react-flow__edge.animated .react-flow__edge-path {
    stroke: var(--adk-primary);
    animation: dash-flow 1s linear infinite;
  }

  @keyframes dash-flow {
    to {
      stroke-dashoffset: -10;
    }
  }
`;

// Add styles to document
if (typeof document !== 'undefined' && !document.getElementById('flow-node-styles')) {
  const styleElement = document.createElement('style');
  styleElement.id = 'flow-node-styles';
  styleElement.textContent = nodeStyles;
  document.head.appendChild(styleElement);
}
