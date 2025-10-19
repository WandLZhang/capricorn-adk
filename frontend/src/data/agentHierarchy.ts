import type { Agent } from '../components/AgentCard';

export const createADKAgentHierarchy = (): Agent => {
  return {
    id: 'root-agent',
    name: 'Medical Oncologist Agent',
    type: 'root',
    model: 'gemini-2.5-pro',
    description: 'Main agent coordinating medical case analysis',
    status: 'idle',
    tools: ['patient_analysis', 'treatment_selection'],
    children: [
      {
        id: 'lit-review-coordinator',
        name: 'Literature Review Coordinator',
        type: 'loop',
        model: 'gemini-2.5-pro',
        description: 'Iterative quality assurance for literature searches',
        status: 'idle',
        maxIterations: 3,
        currentIteration: 0,
        children: [
          {
            id: 'literature-pipeline',
            name: 'Literature Review Pipeline',
            type: 'sequential',
            description: 'Core processing pipeline for literature analysis',
            status: 'idle',
            children: [
              {
                id: 'query-generator',
                name: 'Query Generator & Pathway Analyzer',
                type: 'tool',
                model: 'gemini-2.5-flash',
                description: 'Real Gemini API: Maps mutations to clinical pathways (JAK/STAT, MAPK/ERK)',
                status: 'idle',
                tools: ['mutation_to_pathway', 'expand_queries', 'pathway_analysis']
              },
              {
                id: 'parallel-search',
                name: 'Concurrent Literature Search',
                type: 'parallel',
                description: 'Real concurrent queries to Capricorn RAG service',
                status: 'idle',
                children: [
                  {
                    id: 'rag-search-1',
                    name: 'RAG Query 1',
                    type: 'tool',
                    status: 'idle',
                    description: 'Mutation-specific search'
                  },
                  {
                    id: 'rag-search-2',
                    name: 'RAG Query 2',
                    type: 'tool',
                    status: 'idle',
                    description: 'Pathway-level search'
                  },
                  {
                    id: 'rag-search-3',
                    name: 'RAG Query 3',
                    type: 'tool',
                    status: 'idle',
                    description: 'Treatment combination search'
                  }
                ]
              },
              {
                id: 'paper-analysis',
                name: 'Paper & Pathway Analysis',
                type: 'tool',
                model: 'gemini-2.5-pro',
                description: 'Real Gemini API: Analyzes papers, maps treatments to pathways',
                status: 'idle',
                tools: ['score_relevance', 'extract_treatments', 'pathway_mapping', 'check_quality']
              }
            ]
          }
        ]
      }
    ]
  };
};

export interface ExecutionStep {
  agentId: string;
  action: string;
  timestamp: number;
  duration?: number;
  output?: any;
}

export const generateExecutionSteps = (): ExecutionStep[] => {
  const steps: ExecutionStep[] = [];
  let timestamp = Date.now();
  
  // Root agent receives case
  steps.push({
    agentId: 'root-agent',
    action: 'Receiving clinical case data',
    timestamp: timestamp
  });
  
  timestamp += 1000;
  
  // Literature coordinator starts
  steps.push({
    agentId: 'lit-review-coordinator',
    action: 'Initiating literature review (iteration 1/3)',
    timestamp: timestamp
  });
  
  timestamp += 500;
  
  // Query generator - Maps mutations to pathways
  steps.push({
    agentId: 'query-generator',
    action: 'Mapping mutations to clinical pathways',
    timestamp: timestamp,
    output: {
      pathways: {
        'JAK3 V573A': 'JAK/STAT pathway',
        'JAK1 overexpression': 'JAK/STAT pathway',
        'EGFR overexpression': 'MAPK/ERK pathway',
        'KMT2A-CBL fusion': 'Epigenetic regulation'
      }
    }
  });
  
  timestamp += 1000;
  
  // Query generator - First Wave (Keyhole view)
  steps.push({
    agentId: 'query-generator',
    action: 'Generating mutation-specific queries (Keyhole View)',
    timestamp: timestamp,
    output: {
      queries: [
        'JAK3 V573A mutation treatment T-ALL',
        'KMT2A-CBL fusion therapy leukemia',
        'Ruxolitinib JAK3 pediatric'
      ]
    }
  });
  
  timestamp += 1000;
  
  // Parallel searches - First Wave
  ['rag-search-1', 'rag-search-2', 'rag-search-3'].forEach((agentId, idx) => {
    steps.push({
      agentId,
      action: `Executing concurrent search: ${['mutation-specific', 'drug-specific', 'combination therapy'][idx]}`,
      timestamp: timestamp
    });
  });
  
  timestamp += 3000;
  
  // Paper analysis with pathway context
  steps.push({
    agentId: 'paper-analysis',
    action: 'Analyzing papers and mapping to pathways',
    timestamp: timestamp,
    output: {
      'JAK/STAT pathway': ['Ruxolitinib', 'Selumetinib'],
      'MAPK/ERK pathway': ['Cetuximab', 'Erlotinib'],
      'papers_analyzed': 47
    }
  });
  
  timestamp += 2000;
  
  // Quality check - triggers pathway expansion
  steps.push({
    agentId: 'lit-review-coordinator',
    action: 'Quality check - expanding from mutations to pathways (iteration 2/3)',
    timestamp: timestamp
  });
  
  timestamp += 500;
  
  // Query generator - Second Wave (Pathway view)
  steps.push({
    agentId: 'query-generator',
    action: 'Expanding to pathway-level queries (Broader View)',
    timestamp: timestamp,
    output: {
      queries: [
        'JAK/STAT pathway inhibitors pediatric leukemia',
        'MAPK/ERK pathway T-ALL treatment',
        'Combination therapy JAK MEK inhibitors'
      ]
    }
  });
  
  timestamp += 1000;
  
  // Second round of parallel searches
  ['rag-search-1', 'rag-search-2', 'rag-search-3'].forEach((agentId, idx) => {
    steps.push({
      agentId,
      action: `Executing pathway search: ${['JAK/STAT inhibitors', 'MAPK/ERK inhibitors', 'combination therapies'][idx]}`,
      timestamp: timestamp
    });
  });
  
  timestamp += 3000;
  
  // Final analysis
  steps.push({
    agentId: 'paper-analysis',
    action: 'Consolidating treatment recommendations',
    timestamp: timestamp
  });
  
  timestamp += 1000;
  
  // Complete
  steps.push({
    agentId: 'root-agent',
    action: 'Finalizing treatment recommendations',
    timestamp: timestamp
  });
  
  return steps;
};
