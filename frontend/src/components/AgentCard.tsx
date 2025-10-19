import React from 'react';

export type AgentType = 'root' | 'loop' | 'sequential' | 'parallel' | 'tool';

export interface Agent {
  id: string;
  name: string;
  type: AgentType;
  model?: string;
  description?: string;
  status: 'idle' | 'processing' | 'completed' | 'error';
  children?: Agent[];
  tools?: string[];
  maxIterations?: number;
  currentIteration?: number;
}

interface AgentCardProps {
  agent: Agent;
  isExpanded?: boolean;
  onClick?: () => void;
  depth?: number;
}

const agentIcons: Record<AgentType, string> = {
  root: 'psychology',
  loop: 'cached',
  sequential: 'arrow_forward',
  parallel: 'account_tree',
  tool: 'build'
};

const agentLabels: Record<AgentType, string> = {
  root: 'Root Agent',
  loop: 'Loop Agent',
  sequential: 'Sequential Agent',
  parallel: 'Parallel Agent',
  tool: 'Tool Agent'
};

export const AgentCard: React.FC<AgentCardProps> = ({ 
  agent, 
  isExpanded = false, 
  onClick,
  depth = 0 
}) => {
  const isActive = agent.status === 'processing';
  
  return (
    <div 
      className={`glass-container agent-card agent-${agent.type} ${isActive ? 'active' : ''} fade-in`}
      onClick={onClick}
      style={{ 
        marginLeft: depth > 0 ? `${depth * 40}px` : 0,
        marginTop: depth > 0 ? '16px' : 0
      }}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3">
          <span className={`material-icons ${isActive ? 'filled-icon' : ''}`}>
            {agentIcons[agent.type]}
          </span>
          <div>
            <h3 className="title-medium">{agent.name}</h3>
            <p className="label-medium text-muted">{agentLabels[agent.type]}</p>
          </div>
        </div>
        
        {agent.status !== 'idle' && (
          <div className={`status-indicator status-${agent.status}`}>
            {agent.status === 'processing' && <div className="spinner-small" />}
            {agent.status === 'completed' && <span className="material-icons">check_circle</span>}
            {agent.status === 'error' && <span className="material-icons">error</span>}
          </div>
        )}
      </div>

      {isExpanded && (
        <div className="agent-details mt-3">
          {agent.model && (
            <div className="detail-row">
              <span className="label-medium text-muted">Model:</span>
              <span className="body-medium">{agent.model}</span>
            </div>
          )}
          
          {agent.type === 'loop' && agent.maxIterations && (
            <div className="detail-row">
              <span className="label-medium text-muted">Iterations:</span>
              <span className="body-medium">
                {agent.currentIteration || 0} / {agent.maxIterations}
              </span>
            </div>
          )}
          
          {agent.tools && agent.tools.length > 0 && (
            <div className="detail-row">
              <span className="label-medium text-muted">Tools:</span>
              <div className="tools-list">
                {agent.tools.map((tool, idx) => (
                  <span key={idx} className="tool-chip">{tool}</span>
                ))}
              </div>
            </div>
          )}
          
          {agent.description && (
            <p className="body-medium text-secondary mt-2">{agent.description}</p>
          )}
        </div>
      )}
    </div>
  );
};

// Additional styles for this component
const styles = `
  .status-indicator {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  
  .status-processing {
    color: var(--adk-primary);
  }
  
  .status-completed {
    color: var(--priority-low);
  }
  
  .status-error {
    color: var(--priority-critical);
  }
  
  .spinner-small {
    width: 20px;
    height: 20px;
    border: 2px solid var(--glass-border);
    border-top-color: var(--adk-primary);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }
  
  .agent-details {
    border-top: 1px solid var(--glass-border);
    padding-top: 12px;
  }
  
  .detail-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }
  
  .tools-list {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  
  .tool-chip {
    padding: 2px 8px;
    background: var(--glass-bg);
    border: 1px solid var(--glass-border);
    border-radius: 12px;
    font-size: 0.75rem;
  }
  
  .flex {
    display: flex;
  }
  
  .items-center {
    align-items: center;
  }
  
  .justify-between {
    justify-content: space-between;
  }
  
  .gap-3 {
    gap: 12px;
  }
  
  .mb-2 {
    margin-bottom: 8px;
  }
  
  .mt-2 {
    margin-top: 8px;
  }
  
  .mt-3 {
    margin-top: 12px;
  }
  
  .text-muted {
    color: var(--text-muted);
  }
  
  .text-secondary {
    color: var(--text-secondary);
  }
`;

// Add styles to document
if (typeof document !== 'undefined') {
  const styleElement = document.createElement('style');
  styleElement.textContent = styles;
  document.head.appendChild(styleElement);
}
