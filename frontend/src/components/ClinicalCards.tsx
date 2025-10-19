import React from 'react';
import type { ClinicalCase, ClinicalMutation, TreatmentRecommendation } from '../data/clinicalCases';

interface ClinicalInputCardProps {
  clinicalCase: ClinicalCase;
  onStartAnalysis?: () => void;
}

export const ClinicalInputCard: React.FC<ClinicalInputCardProps> = ({ 
  clinicalCase, 
  onStartAnalysis 
}) => {
  return (
    <div className="glass-container clinical-input-card fade-in">
      <div className="card-header">
        <span className="material-icons filled-icon">medical_information</span>
        <h3 className="title-large">Clinical Case Input</h3>
      </div>
      
      <div className="case-info">
        <h4 className="headline-medium">{clinicalCase.name}</h4>
        <p className="label-large text-secondary">{clinicalCase.diagnosis}</p>
        <p className="body-medium text-muted mt-2">{clinicalCase.summary}</p>
        
        {clinicalCase.biologyOverview && (
          <div className="biology-overview mt-3">
            <span className="label-medium text-muted">Biology:</span>
            <p className="body-medium">{clinicalCase.biologyOverview}</p>
          </div>
        )}
      </div>
      
      <div className="mutations-section mt-4">
        <h5 className="title-medium mb-3">Key Alterations</h5>
        <div className="mutations-list">
          {clinicalCase.mutations.slice(0, 3).map((mutation, idx) => (
            <MutationChip key={idx} mutation={mutation} />
          ))}
          {clinicalCase.mutations.length > 3 && (
            <span className="more-mutations">+{clinicalCase.mutations.length - 3} more</span>
          )}
        </div>
      </div>
      
      {onStartAnalysis && (
        <button className="btn btn-primary mt-4 w-full" onClick={onStartAnalysis}>
          <span className="material-icons">play_arrow</span>
          Start ADK Analysis
        </button>
      )}
    </div>
  );
};

interface MutationChipProps {
  mutation: ClinicalMutation;
}

const MutationChip: React.FC<MutationChipProps> = ({ mutation }) => {
  return (
    <div className={`mutation-chip priority-${mutation.priority}`}>
      <span className="gene-name">{mutation.gene}</span>
      <span className="alteration">{mutation.alteration}</span>
      <span className={`priority-badge priority-${mutation.priority}`}>
        {mutation.priority}
      </span>
    </div>
  );
};

interface ClinicalOutputCardProps {
  recommendations: TreatmentRecommendation[];
  isProcessing?: boolean;
}

export const ClinicalOutputCard: React.FC<ClinicalOutputCardProps> = ({ 
  recommendations, 
  isProcessing 
}) => {
  return (
    <div className="glass-container clinical-output-card fade-in">
      <div className="card-header">
        <span className="material-icons filled-icon">medication</span>
        <h3 className="title-large">Treatment Recommendations</h3>
      </div>
      
      {isProcessing ? (
        <div className="processing-state">
          <div className="spinner"></div>
          <p className="body-medium text-muted">Analyzing clinical pathways...</p>
        </div>
      ) : recommendations.length > 0 ? (
        <div className="recommendations-list">
          {recommendations.map((rec, idx) => (
            <RecommendationRow key={idx} recommendation={rec} index={idx} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <span className="material-icons text-muted">pending</span>
          <p className="body-medium text-muted">No recommendations yet</p>
        </div>
      )}
    </div>
  );
};

interface RecommendationRowProps {
  recommendation: TreatmentRecommendation;
  index: number;
}

const RecommendationRow: React.FC<RecommendationRowProps> = ({ recommendation, index }) => {
  const typeIcons = {
    'clinical-trial': 'science',
    'off-label': 'medication_liquid',
    'on-label': 'verified'
  };
  
  return (
    <div 
      className="recommendation-row slide-up" 
      style={{ animationDelay: `${index * 0.1}s` }}
    >
      <div className="rec-main">
        <div className="rec-header">
          <h4 className="title-medium">{recommendation.drug}</h4>
          <span className={`priority-badge priority-${recommendation.priority}`}>
            {recommendation.priority}
          </span>
        </div>
        <p className="body-medium text-secondary">{recommendation.target}</p>
        {recommendation.notes && (
          <p className="label-medium text-muted mt-1">{recommendation.notes}</p>
        )}
      </div>
      
      <div className="rec-type">
        <span className="material-icons">{typeIcons[recommendation.type]}</span>
        <span className="label-medium">{recommendation.type.replace('-', ' ')}</span>
        {recommendation.studyId && (
          <span className="study-id">{recommendation.studyId}</span>
        )}
      </div>
    </div>
  );
};

// Additional styles for clinical cards
const clinicalStyles = `
  .clinical-input-card,
  .clinical-output-card {
    padding: var(--spacing-xl);
  }
  
  .card-header {
    display: flex;
    align-items: center;
    gap: var(--spacing-md);
    margin-bottom: var(--spacing-lg);
  }
  
  .card-header .material-icons {
    font-size: 32px;
    color: var(--adk-primary);
  }
  
  .case-info {
    padding: var(--spacing-lg);
    background: rgba(0, 0, 0, 0.2);
    border-radius: var(--radius-md);
  }
  
  .biology-overview {
    padding-top: var(--spacing-md);
    border-top: 1px solid var(--glass-border);
  }
  
  .mutations-section {
    margin-top: var(--spacing-lg);
  }
  
  .mutations-list {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-sm);
  }
  
  .mutation-chip {
    display: flex;
    align-items: center;
    gap: var(--spacing-md);
    padding: var(--spacing-sm) var(--spacing-md);
    background: var(--glass-bg);
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-md);
  }
  
  .gene-name {
    font-weight: 600;
    color: var(--text-primary);
  }
  
  .alteration {
    color: var(--text-secondary);
    font-size: 0.875rem;
  }
  
  .more-mutations {
    color: var(--text-muted);
    font-size: 0.875rem;
    font-style: italic;
    margin-left: var(--spacing-md);
  }
  
  .recommendations-list {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-md);
  }
  
  .recommendation-row {
    display: flex;
    justify-content: space-between;
    align-items: start;
    padding: var(--spacing-lg);
    background: rgba(0, 0, 0, 0.2);
    border-radius: var(--radius-md);
    border: 1px solid var(--glass-border);
  }
  
  .rec-header {
    display: flex;
    align-items: center;
    gap: var(--spacing-md);
  }
  
  .rec-type {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--spacing-xs);
    text-align: center;
    min-width: 100px;
  }
  
  .study-id {
    font-size: 0.75rem;
    color: var(--adk-primary);
    font-family: monospace;
  }
  
  .processing-state,
  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: var(--spacing-2xl);
    gap: var(--spacing-md);
  }
  
  .empty-state .material-icons {
    font-size: 48px;
    opacity: 0.3;
  }
  
  .w-full {
    width: 100%;
  }
  
  .mt-1 { margin-top: 4px; }
  .mt-2 { margin-top: 8px; }
  .mt-3 { margin-top: 12px; }
  .mt-4 { margin-top: 16px; }
  .mb-3 { margin-bottom: 12px; }
`;

// Add styles to document
if (typeof document !== 'undefined' && !document.getElementById('clinical-cards-styles')) {
  const styleElement = document.createElement('style');
  styleElement.id = 'clinical-cards-styles';
  styleElement.textContent = clinicalStyles;
  document.head.appendChild(styleElement);
}
