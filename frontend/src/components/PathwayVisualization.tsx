import React from 'react';

interface PathwayMapping {
  mutation: string;
  pathway: string;
  drugs: string[];
}

interface PathwayVisualizationProps {
  mappings: PathwayMapping[];
  isActive?: boolean;
}

export const PathwayVisualization: React.FC<PathwayVisualizationProps> = ({ 
  mappings, 
  isActive = false 
}) => {
  const pathwayColors: Record<string, string> = {
    'JAK/STAT': '#7c4dff',
    'MAPK/ERK': '#ff6f00',
    'PI3K/AKT': '#00897b',
    'Epigenetic regulation': '#0b57d0'
  };

  const groupedByPathway = mappings.reduce((acc, mapping) => {
    if (!acc[mapping.pathway]) {
      acc[mapping.pathway] = [];
    }
    acc[mapping.pathway].push(mapping);
    return acc;
  }, {} as Record<string, PathwayMapping[]>);

  return (
    <div className={`glass-container pathway-visualization ${isActive ? 'active' : ''}`}>
      <div className="pathway-header">
        <span className="material-icons filled-icon">account_tree</span>
        <h3 className="title-medium">Clinical Pathway Mapping</h3>
      </div>
      
      <div className="pathway-description body-medium text-secondary mb-4">
        Mutations are mapped to broader signaling pathways, expanding treatment options beyond direct targeting
      </div>

      <div className="pathway-grid">
        {Object.entries(groupedByPathway).map(([pathway, items]) => (
          <div 
            key={pathway} 
            className="pathway-card"
            style={{ 
              borderColor: pathwayColors[pathway] || 'var(--glass-border)',
              background: `linear-gradient(135deg, ${pathwayColors[pathway] || '#666'}22 0%, ${pathwayColors[pathway] || '#666'}11 100%)`
            }}
          >
            <h4 className="pathway-name title-medium">{pathway}</h4>
            
            <div className="mutations-section">
              <p className="label-medium text-muted">Mutations:</p>
              <div className="mutation-list">
                {items.map((item, idx) => (
                  <div key={idx} className="mutation-item">
                    <span className="material-icons">dna</span>
                    <span className="body-medium">{item.mutation}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="drugs-section">
              <p className="label-medium text-muted">Treatment Options:</p>
              <div className="drug-chips">
                {[...new Set(items.flatMap(item => item.drugs))].map((drug, idx) => (
                  <span key={idx} className="drug-chip">
                    <span className="material-icons">medication</span>
                    {drug}
                  </span>
                ))}
              </div>
            </div>

            {isActive && (
              <div className="pathway-pulse" style={{ backgroundColor: pathwayColors[pathway] }} />
            )}
          </div>
        ))}
      </div>

      <div className="keyhole-explanation mt-4">
        <div className="explanation-row">
          <div className="keyhole-view">
            <span className="material-icons">visibility</span>
            <div>
              <p className="label-medium">First Wave (Keyhole View)</p>
              <p className="body-medium text-secondary">Direct mutation targeting</p>
            </div>
          </div>
          <span className="material-icons arrow">arrow_forward</span>
          <div className="pathway-view">
            <span className="material-icons">visibility_off</span>
            <div>
              <p className="label-medium">Second Wave (Pathway View)</p>
              <p className="body-medium text-secondary">Broader pathway inhibition</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Additional styles for pathway visualization
const pathwayStyles = `
  .pathway-visualization {
    padding: var(--spacing-xl);
    margin: var(--spacing-lg) 0;
  }

  .pathway-visualization.active .pathway-card {
    animation: gentle-pulse 3s ease-in-out infinite;
  }

  @keyframes gentle-pulse {
    0%, 100% {
      transform: scale(1);
    }
    50% {
      transform: scale(1.02);
    }
  }

  .pathway-header {
    display: flex;
    align-items: center;
    gap: var(--spacing-md);
    margin-bottom: var(--spacing-lg);
  }

  .pathway-header .material-icons {
    font-size: 28px;
    color: var(--adk-primary);
  }

  .pathway-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: var(--spacing-lg);
    margin-top: var(--spacing-lg);
  }

  .pathway-card {
    padding: var(--spacing-lg);
    border-radius: var(--radius-md);
    border: 2px solid;
    position: relative;
    overflow: hidden;
  }

  .pathway-name {
    margin-bottom: var(--spacing-md);
  }

  .mutations-section,
  .drugs-section {
    margin-top: var(--spacing-md);
  }

  .mutation-list {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-xs);
    margin-top: var(--spacing-xs);
  }

  .mutation-item {
    display: flex;
    align-items: center;
    gap: var(--spacing-sm);
  }

  .mutation-item .material-icons {
    font-size: 16px;
    color: var(--text-muted);
  }

  .drug-chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-sm);
    margin-top: var(--spacing-sm);
  }

  .drug-chip {
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-xs);
    padding: var(--spacing-xs) var(--spacing-sm);
    background: var(--glass-bg);
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-sm);
    font-size: 0.875rem;
  }

  .drug-chip .material-icons {
    font-size: 14px;
  }

  .pathway-pulse {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    pointer-events: none;
    animation: pulse-wave 3s ease-in-out infinite;
  }

  @keyframes pulse-wave {
    0% {
      opacity: 0;
      transform: scale(0.9);
    }
    50% {
      opacity: 0.1;
    }
    100% {
      opacity: 0;
      transform: scale(1.1);
    }
  }

  .keyhole-explanation {
    padding: var(--spacing-lg);
    background: rgba(0, 0, 0, 0.2);
    border-radius: var(--radius-md);
  }

  .explanation-row {
    display: flex;
    align-items: center;
    justify-content: space-around;
    gap: var(--spacing-lg);
  }

  .keyhole-view,
  .pathway-view {
    display: flex;
    align-items: center;
    gap: var(--spacing-md);
  }

  .arrow {
    color: var(--text-muted);
  }

  .mb-4 {
    margin-bottom: var(--spacing-lg);
  }

  .mt-4 {
    margin-top: var(--spacing-lg);
  }
`;

// Add styles to document
if (typeof document !== 'undefined' && !document.getElementById('pathway-visualization-styles')) {
  const styleElement = document.createElement('style');
  styleElement.id = 'pathway-visualization-styles';
  styleElement.textContent = pathwayStyles;
  document.head.appendChild(styleElement);
}
