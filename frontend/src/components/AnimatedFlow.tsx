import React, { useEffect, useState } from 'react';

interface AnimatedFlowProps {
  from: string;
  to: string;
  active: boolean;
  color?: string;
  particles?: number;
}

export const AnimatedFlow: React.FC<AnimatedFlowProps> = ({
  from,
  to,
  active,
  color = 'var(--adk-primary)',
  particles = 3
}) => {
  const [flowParticles, setFlowParticles] = useState<Array<{id: string; delay: number}>>([]);

  useEffect(() => {
    if (active) {
      const newParticles = Array.from({ length: particles }, (_, i) => ({
        id: `particle-${from}-${to}-${i}-${Date.now()}`,
        delay: i * 0.3
      }));
      setFlowParticles(newParticles);
    } else {
      setFlowParticles([]);
    }
  }, [active, from, to, particles]);

  return (
    <div className="animated-flow-container">
      <svg className="flow-svg" viewBox="0 0 100 60">
        <defs>
          <linearGradient id={`gradient-${from}-${to}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={color} stopOpacity="0.8" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        
        {/* Main flow line */}
        <line
          x1="50"
          y1="0"
          x2="50"
          y2="60"
          stroke={`url(#gradient-${from}-${to})`}
          strokeWidth="2"
          strokeDasharray="5,5"
          className={active ? 'flow-line active' : 'flow-line'}
        />
        
        {/* Animated particles */}
        {flowParticles.map((particle) => (
          <circle
            key={particle.id}
            cx="50"
            cy="0"
            r="4"
            fill={color}
            className="flow-particle"
            style={{
              animationDelay: `${particle.delay}s`
            }}
          >
            <animate
              attributeName="cy"
              from="0"
              to="60"
              dur="2s"
              repeatCount="indefinite"
              begin={`${particle.delay}s`}
            />
            <animate
              attributeName="opacity"
              values="0;1;1;0"
              dur="2s"
              repeatCount="indefinite"
              begin={`${particle.delay}s`}
            />
          </circle>
        ))}
      </svg>
    </div>
  );
};

// Additional styles for this component
const flowStyles = `
  .animated-flow-container {
    height: 60px;
    width: 100%;
    display: flex;
    justify-content: center;
    position: relative;
    margin: -16px 0;
    z-index: 1;
    pointer-events: none;
  }

  .flow-svg {
    width: 100px;
    height: 60px;
  }

  .flow-line {
    opacity: 0.3;
    transition: opacity 0.3s ease;
  }

  .flow-line.active {
    opacity: 1;
    animation: dashFlow 2s linear infinite;
  }

  @keyframes dashFlow {
    0% {
      stroke-dashoffset: 0;
    }
    100% {
      stroke-dashoffset: -10;
    }
  }
  
  .flow-particle {
    filter: drop-shadow(0 0 6px currentColor);
  }
`;

// Add styles to document
if (typeof document !== 'undefined' && !document.getElementById('animated-flow-styles')) {
  const styleElement = document.createElement('style');
  styleElement.id = 'animated-flow-styles';
  styleElement.textContent = flowStyles;
  document.head.appendChild(styleElement);
}
