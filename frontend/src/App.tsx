import { useState, useEffect, useRef } from 'react';
import { ADKFlowDiagram, nodeSpacingX, nodeSpacingY, centerX, baseY } from './components/ADKFlowDiagram';
import { tAllCase } from './data/clinicalCases';
import type { TreatmentRecommendation } from './data/clinicalCases';
import { runADKPipeline } from './api/adkApi';
import type { StreamEvent, AnalysisResult } from './api/adkApi';
import type { Node, Edge, MarkerType } from 'reactflow';
import './styles/material-glassmorphism.css';

interface ExecutionLog {
  timestamp: string;
  agent?: string;
  message: string;
  type: 'status' | 'result' | 'stream' | 'error';
  scores?: any;
}

export default function App() {
  const [isReviewing, setIsReviewing] = useState(false);
  const [activeAgents, setActiveAgents] = useState<string[]>([]);
  const [activeTools, setActiveTools] = useState<string[]>([]);
  const [executionLog, setExecutionLog] = useState<ExecutionLog[]>([]);
  const [currentPhase, setCurrentPhase] = useState<string>('');
  const [iterationCount, setIterationCount] = useState(0);
  const [loopStatus, setLoopStatus] = useState<'idle' | 'running' | 'quality-check' | 'passed' | 'failed' | 'max-iterations'>('idle');
  const [dynamicNodes, setDynamicNodes] = useState<Node[]>([]);
  const [dynamicEdges, setDynamicEdges] = useState<Edge[]>([]);
  const [nodeApiResponses, setNodeApiResponses] = useState<Record<string, any>>({});
  const executionLogRef = useRef<HTMLDivElement>(null);

  const runAnalysis = async () => {
    if (isReviewing) return;
    
    setIsReviewing(true);
    setExecutionLog([]);
    setActiveAgents([]);
    setActiveTools([]);
    setIterationCount(0);
    setLoopStatus('idle');
    
    try {
      // Run real ADK pipeline with API calls
      await runRealADKPipeline();
    } catch (error) {
      addLog(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`, 'error');
      setIsReviewing(false);
      setActiveAgents([]);
      setActiveTools([]);
      setCurrentPhase('');
    }
  };

  const generateRefinementQueries = async (refinementFocus: string) => {
    // Show query generator again for refinement
    setActiveAgents(['lit-review-coordinator', 'query-gen']);
    setActiveTools(['gemini-api']);
    addLog(`Generating refinement queries based on: ${refinementFocus}`, 'stream', 'query-gen');
    setCurrentPhase('Refining Queries');
    
    // Simulate generating 2-3 additional queries
    setTimeout(() => {
      const refinementData = {
        queries: [
          { query: "novel JAK inhibitor combinations T-ALL", type: "treatment", focus: "combination therapy" },
          { query: "CAR-T cell therapy pediatric T-ALL JAK mutations", type: "clinical_trial", focus: "immunotherapy" }
        ],
        total_queries: 2,
        refinement_iteration: iterationCount
      };
      
      // Store refinement queries
      setNodeApiResponses(prev => ({
        ...prev,
        [`query-gen-iteration-${iterationCount}`]: refinementData
      }));
      
      addLog(`Generated ${refinementData.total_queries} refinement queries`, 'result', 'query-gen');
      
      // Add new RAG nodes for refinement queries
      addRefinementRAGNodes(refinementData);
      
      // Continue with parallel search for new queries
      setTimeout(() => {
        performRefinementSearch(refinementData);
      }, 500);
    }, 1000);
  };
  
  const addRefinementRAGNodes = (refinementData: any) => {
    const existingRagCount = dynamicNodes.filter(n => n.id.startsWith('rag-')).length;
    const newNodes: Node[] = [];
    const newEdges: Edge[] = [];
    
    // Add new RAG nodes alongside existing ones
    refinementData.queries.forEach((query: any, index: number) => {
      const ragId = `rag-${existingRagCount + index + 1}`;
      const xPos = centerX + (existingRagCount + index - 2) * 150; // Position to the right of existing
      
      newNodes.push({
        id: ragId,
        type: 'agent',
        position: { x: xPos, y: baseY },
        data: {
          label: `RAG ${existingRagCount + index + 1}`,
          status: 'idle',
          icon: 'storage',
          description: `Refinement: ${query.type}`,
          visible: true // Immediately visible
        }
      });
      
      // Edges
      newEdges.push(
        {
          id: `e2-${existingRagCount + index + 1}`,
          source: 'query-gen',
          target: ragId,
          sourceHandle: 'source-bottom',
          targetHandle: 'target-top',
          animated: true,
          style: { strokeWidth: 2, opacity: 1 },
          hidden: false,
          markerEnd: { type: 'ArrowClosed' as MarkerType }
        },
        {
          id: `e3-${existingRagCount + index + 1}`,
          source: ragId,
          target: 'search-aggregator',
          sourceHandle: 'source-bottom',
          targetHandle: 'target-top',
          animated: false,
          style: { strokeWidth: 2, opacity: 1 },
          hidden: false,
          markerEnd: { type: 'ArrowClosed' as MarkerType }
        }
      );
    });
    
    // Add to existing nodes
    setDynamicNodes(prev => [...prev, ...newNodes]);
    setDynamicEdges(prev => [...prev, ...newEdges]);
  };
  
  const performRefinementSearch = async (refinementData: any) => {
    setActiveAgents(['parallel-search']);
    addLog('Searching with refinement queries...', 'status', 'parallel-search');
    
    // Simulate search results for refinement queries
    const existingRagCount = dynamicNodes.filter(n => n.id.startsWith('rag-')).length;
    
    refinementData.queries.forEach((query: any, index: number) => {
      const ragId = `rag-${existingRagCount + index + 1}`;
      setActiveAgents(prev => [...prev, ragId]);
      
      setTimeout(() => {
        // Mock search results
        const mockResults = {
          query: query.query,
          type: query.type,
          articles: [
            {
              pmc_id: `PMC${8000000 + index * 1000}`,
              title: `Novel approaches in ${query.focus}`,
              relevance_score: 75 + Math.random() * 15
            }
          ],
          count: 3 + Math.floor(Math.random() * 3)
        };
        
        setNodeApiResponses(prev => ({
          ...prev,
          [ragId]: mockResults
        }));
        
        addLog(`Found ${mockResults.count} papers for refinement query`, 'result', ragId);
      }, 500 + index * 300);
    });
    
    // After searches complete, re-aggregate with ALL results (old + new)
    setTimeout(() => {
      reAggregateResults();
    }, 2000);
  };
  
  const reAggregateResults = () => {
    setActiveAgents(['search-aggregator']);
    addLog('Re-aggregating all results (original + refinement)...', 'stream', 'search-aggregator');
    
    // Get all existing articles plus new ones
    const existingArticles = nodeApiResponses['search-aggregator']?.aggregated_articles || [];
    const newArticleCount = 5 + Math.floor(Math.random() * 5);
    
    // Update aggregation with combined results
    setTimeout(() => {
      const combinedCount = existingArticles.length + newArticleCount;
      addLog(`Re-aggregated ${combinedCount} total unique papers`, 'result', 'search-aggregator');
      
      // Continue to paper analysis with expanded set
      setActiveAgents(['paper-analysis']);
      addLog('Re-analyzing expanded paper set...', 'stream', 'paper-analysis');
      
      // Simulate re-analysis and go back to quality check
      setTimeout(() => {
        // Re-run quality check with improved metrics
        const improvedAnalyses = [...Array(combinedCount)].map((_, i) => ({
          relevance_score: 65 + Math.random() * 25,
          query_type: ['mutation', 'pathway', 'clinical_trial', 'treatment'][i % 4]
        }));
        
        generateFinalRecommendations(improvedAnalyses);
      }, 2000);
    }, 1000);
  };

  const runRealADKPipeline = async (isNewRun: boolean = true) => {
    // Phase 1: Medical Oncologist receives case
    if (isNewRun) {
      addLog('Medical Oncologist receiving clinical case...', 'status');
      setActiveAgents(['medical-oncologist']);
      setCurrentPhase('Case Analysis');

      // Transition to Literature Review Loop
      setTimeout(() => {
        setActiveAgents(['lit-review-coordinator']);  // Only Literature Review active
        addLog('Activating Literature Review Coordinator (LoopAgent)', 'status');
        setIterationCount(1);
        setLoopStatus('running');
      }, 300);
    } else {
      // For subsequent iterations, just update the loop status
      setActiveAgents(['lit-review-coordinator']);
      setLoopStatus('running');
    }

    // Show Query Generator immediately with loading state
    setTimeout(() => {
      setActiveAgents(['query-gen']);  // Only Query Generator should be active
      setActiveTools(['gemini-api']);
      addLog('Generating search queries...', 'stream', 'query-gen');
      setCurrentPhase('Generating Queries');
    }, 500); // Small delay for visual effect

    try {
      const statusCallback = (status: string) => {
        setCurrentPhase(status);
      };

      // Process streaming events from the pipeline
      for await (const event of runADKPipeline(
        tAllCase.diagnosis,
        tAllCase.mutations,
        tAllCase.summary, // Clinical context: "9-year-old girl with T-ALL..."
        statusCallback
      )) {
        await handleStreamEvent(event);
      }

      setIsReviewing(false);
      setActiveAgents([]);
      setActiveTools([]);
      setCurrentPhase('');
      
    } catch (error) {
      throw error;
    }
  };

  const handleStreamEvent = async (event: StreamEvent) => {
    switch (event.type) {
      case 'queries_generated':
        // Query generation phase - update existing status
        const queryData = event.data;
        
        // Debug: Log raw API response
        console.log('📥 Raw Query Generator API Response:', queryData);
        
        // Store the API response for tooltip
        setNodeApiResponses(prev => {
          const updated = {
            ...prev,
            'query-gen': queryData
          };
          console.log('💾 Updated nodeApiResponses:', updated);
          return updated;
        });
        
        // Update the log message
        addLog('Query Generator creating search queries...', 'stream', 'query-gen');
        addLog(`Generated ${queryData.total_queries} search queries for literature search`, 'result', 'query-gen');
        
        // Create dynamic RAG nodes and edges
        createDynamicRAGNodes(queryData);
        break;

      case 'metadata':
        // Parallel search starting
        if (event.data.parallel_execution) {
          setCurrentPhase('Parallel Literature Search');
          setActiveAgents(['parallel-search']);
          setActiveTools(['state-manager']);
          addLog('ParallelAgent coordinating concurrent searches', 'status', 'parallel-search');
          
          // Immediately reveal all RAG nodes when parallel search starts
          const totalQueries = nodeApiResponses['query-gen']?.total_queries || 5;
          const ragAgents: string[] = [];
          for (let i = 1; i <= totalQueries; i++) {
            ragAgents.push(`rag-${i}`);
          }
          
          // Set a small delay to ensure nodes are created first
          setTimeout(() => {
            setActiveAgents(prev => [...prev, ...ragAgents]);
            setActiveTools(['state-manager', 'pubmed-store', 'pathway-store', 'clinical-trial-store']);
          }, 100);
        }
        break;

      case 'query_results':
        // Individual search results
        const queryNum = event.data.query_number;
        const ragAgent = `rag-${queryNum}`;
        
        // Store the API response for this RAG agent
        setNodeApiResponses(prev => ({
          ...prev,
          [ragAgent]: event.data
        }));
        
        // Activate the specific RAG agent
        setActiveAgents(prev => {
          const agents = [...prev];
          if (!agents.includes(ragAgent)) agents.push(ragAgent);
          // Activate the appropriate data store based on query type
          const queryType = event.data.type;
          const toolsToActivate = ['state-manager'];
          
          if (queryType === 'pathway') {
            toolsToActivate.push('pathway-store');
          } else if (queryType === 'clinical' || queryType === 'clinical_trial') {
            toolsToActivate.push('clinical-trial-store');
          } else {
            toolsToActivate.push('pubmed-store');
          }
          
          setActiveTools(toolsToActivate);
          return agents;
        });

        addLog(
          `Searching: ${event.data.query} (${event.data.type})`,
          'stream',
          ragAgent
        );

        if (event.data.count > 0) {
          addLog(
            `Found ${event.data.count} relevant papers`,
            'result',
            ragAgent
          );
        }
        break;

      case 'aggregation_complete':
        // Search aggregation phase
        setCurrentPhase('Result Aggregation');
        setActiveAgents(['search-aggregator']);
        setActiveTools(['state-manager']);
        
        // Store aggregation response
        setNodeApiResponses(prev => ({
          ...prev,
          'search-aggregator': event.data
        }));
        
        addLog('Aggregating results from parallel searches...', 'stream', 'search-aggregator');
        addLog(`Aggregated ${event.data.unique_articles} unique papers`, 'result', 'search-aggregator');
        
        // Create dynamic paper analysis nodes based on unique articles
        const uniqueArticles = event.data.aggregated_articles || [];
        createDynamicPaperAnalysisNodes(uniqueArticles.slice(0, 20)); // Limit to 20 for UI
        
        // Immediately reveal all paper analysis nodes
        setTimeout(() => {
          const paperNodes: string[] = [];
          for (let i = 1; i <= Math.min(uniqueArticles.length, 20); i++) {
            paperNodes.push(`paper-${i}`);
          }
          setActiveAgents(prev => [...prev, 'paper-analysis', ...paperNodes]);
          setActiveTools(['gemini-pro']);
          
          // Start parallel paper analysis
          analyzePapersInParallel(uniqueArticles.slice(0, 20));
        }, 300);
        break;

      case 'article_analysis':
        // Paper analysis phase
        if (!currentPhase.includes('Analysis')) {
          setCurrentPhase('Analysis & Scoring');
          setActiveAgents(['paper-analysis']);
          setActiveTools(['gemini-pro']);
        }

        const analysis = event.data.analysis as AnalysisResult;
        addLog(
          `Analyzing: ${analysis.title} (Relevance: ${analysis.relevance_score}/100)`,
          'stream',
          'paper-analysis'
        );
        break;

      case 'analysis_complete':
        // Analysis complete
        setActiveAgents(['quality-check']);
        addLog('Quality assessment complete', 'result', 'quality-check');

        // Store analysis complete response
        setNodeApiResponses(prev => ({
          ...prev,
          'paper-analysis': event.data
        }));

        // Extract recommendations
        const finalRecs = event.data.recommendations;
        if (finalRecs && finalRecs.top_treatments) {
          // Store treatments for later use if needed
          const treatments: TreatmentRecommendation[] = finalRecs.top_treatments.map((t: any) => ({
            drug: t.drug_name,
            target: t.mechanisms[0] || 'Multiple targets',
            mechanism: t.mechanisms.join(', '),
            evidence: `${t.mentions} papers`,
            priority: t.mentions >= 3 ? 'high' : 'medium',
            type: 'Targeted Therapy'
          }));
          
          // Log the number of recommendations generated
          addLog(`Generated ${treatments.length} treatment recommendations.`, 'result');
        }

        setActiveAgents(['medical-oncologist']);
        addLog(`✅ Analysis complete! Generated treatment recommendations.`, 'status');
        break;

      case 'error':
        addLog(`Error: ${event.data.message}`, 'error');
        break;
    }
  };

  const addLog = (message: string, type: ExecutionLog['type'], agent?: string) => {
    const log: ExecutionLog = {
      timestamp: new Date().toLocaleTimeString(),
      message,
      type,
      agent
    };
    setExecutionLog(prev => [...prev, log]);
  };

  // Auto-scroll to bottom when execution log updates
  useEffect(() => {
    if (executionLogRef.current) {
      executionLogRef.current.scrollTop = executionLogRef.current.scrollHeight;
    }
  }, [executionLog]);
  
  const createDynamicPaperAnalysisNodes = (articles: any[]) => {
    const paperNodes: Node[] = [];
    const paperEdges: Edge[] = [];
    
    // Layout configuration - 6 nodes per row
    const nodesPerRow = 6;
    const nodeWidth = 120;
    const nodeHeight = 60;
    const horizontalSpacing = nodeWidth + 30;
    const verticalSpacing = nodeHeight + 30;
    
    // Starting position below Paper Analysis node (increased spacing to avoid overlap)
    const startY = baseY + nodeSpacingY * 3.5;
    const gridStartX = centerX - (nodesPerRow * horizontalSpacing) / 2;
    
    articles.forEach((article, index) => {
      const row = Math.floor(index / nodesPerRow);
      const col = index % nodesPerRow;
      const xPos = gridStartX + col * horizontalSpacing;
      const yPos = startY + row * verticalSpacing;
      
      paperNodes.push({
        id: `paper-${index + 1}`,
        type: 'agent',
        position: { x: xPos, y: yPos },
        data: {
          label: `Paper ${index + 1}`,
          status: 'idle',
          icon: 'description',
          description: article.title?.substring(0, 40) + '...' || `Paper ${index + 1}`,
          visible: false,
          compact: true // Make these nodes smaller
        }
      });
      
      // Edge from Paper Analysis to individual paper nodes
      paperEdges.push({
        id: `ep-${index + 1}`,
        source: 'paper-analysis',
        target: `paper-${index + 1}`,
        sourceHandle: 'source-bottom',
        targetHandle: 'target-top',
        animated: false,
        style: { strokeWidth: 1, opacity: 0 },
        hidden: true,
        markerEnd: { type: 'ArrowClosed' as MarkerType }
      });
    });
    
    // Update dynamic nodes and edges
    setDynamicNodes(prev => [...prev, ...paperNodes]);
    setDynamicEdges(prev => [...prev, ...paperEdges]);
  };

  const generateSyntheticAnalysis = (article: any, index: number) => {
    const pmcId = article.pmc_id || 'UNKNOWN';
    const title = article.title || 'Pathway Analysis';
    
    // Generate relevance score based on query type
    let relevanceScore: number;
    if (article.query_type?.toLowerCase().includes('pathway')) {
      relevanceScore = 75 + ((pmcId.charCodeAt(0) + index) % 15); // 75-89
    } else {
      relevanceScore = 65 + ((pmcId.charCodeAt(0) + index) % 20); // 65-84
    }
    
    // Extract pathway from ID if available
    let pathway = null;
    if (pmcId.includes('_')) {
      const parts = pmcId.split('_');
      if (parts.length >= 2) {
        pathway = `${parts[0]}/${parts[1]} pathway`;
      }
    }
    
    // Generate synthetic treatments based on pathway
    const treatments = [];
    if (pmcId.includes('JAK') || pmcId.includes('STAT')) {
      treatments.push({
        drug_name: "Ruxolitinib",
        mechanism: "JAK1/2 inhibitor",
        efficacy: "Shows promise in JAK-mutated leukemias",
        applicable_to_patient: true
      });
      treatments.push({
        drug_name: "Tofacitinib",
        mechanism: "JAK3 selective inhibitor",
        efficacy: "Potential for JAK3-mutated T-ALL",
        applicable_to_patient: true
      });
    }
    
    return {
      pmc_id: pmcId,
      pmid: article.pmid || '',
      title: title,
      relevance_score: relevanceScore,
      relevance_explanation: `Pathway analysis relevant to ${tAllCase.diagnosis}`,
      disease_match: true,
      mutation_matches: tAllCase.mutations
        .filter(m => pmcId.includes(m.gene))
        .map(m => m.gene),
      treatments_mentioned: treatments,
      clinical_trials: [],
      key_findings: [
        "Pathway analysis indicates potential therapeutic targets",
        `Relevant to ${tAllCase.diagnosis} pathogenesis`
      ],
      pathway_insights: pathway ? [pathway] : ["Comprehensive pathway analysis"],
      recommendation_level: "medium",
      summary: `Synthetic pathway analysis for ${tAllCase.diagnosis} treatment insights.`,
      query_type: article.query_type || 'pathway'
    };
  };

  const analyzePapersInParallel = async (articles: any[]) => {
    const PAPER_ANALYSIS_URL = import.meta.env.VITE_PAPER_ANALYSIS_URL || 'http://localhost:8082';
    
    // Create promises for all paper analyses
    const analysisPromises = articles.map(async (article, index) => {
      try {
        // Check if this is a synthetic/pathway-based result
        if (!article.pmc_id?.startsWith('PMC')) {
          // Generate synthetic analysis for non-PMC IDs
          const syntheticAnalysis = generateSyntheticAnalysis(article, index);
          
          // Update node with synthetic result
          const paperId = `paper-${index + 1}`;
          setNodeApiResponses(prev => ({
            ...prev,
            [paperId]: syntheticAnalysis
          }));
          
          addLog(
            `Analyzed: ${article.title?.substring(0, 60)}... (Score: ${syntheticAnalysis.relevance_score}/100)`,
            'result',
            paperId
          );
          
          return { index, analysis: syntheticAnalysis, success: true };
        }
        
        // Real API call for actual PMC IDs
        const response = await fetch(`${PAPER_ANALYSIS_URL}/analyze_papers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            article: article, // Single article
            disease: tAllCase.diagnosis,
            mutations: tAllCase.mutations
          })
        });
        
        if (!response.ok) {
          throw new Error(`Analysis failed for paper ${index + 1}`);
        }
        
        const analysis = await response.json();
        
        // Update node with analysis result
        const paperId = `paper-${index + 1}`;
        setNodeApiResponses(prev => ({
          ...prev,
          [paperId]: analysis
        }));
        
        // Mark node as complete
        setActiveAgents(prev => {
          const updated = [...prev];
          const idx = updated.indexOf(paperId);
          if (idx > -1) {
            // Node stays in list but status changes via nodeApiResponses
          }
          return updated;
        });
        
        addLog(
          `Analyzed: ${article.title?.substring(0, 60)}... (Score: ${analysis.relevance_score}/100)`,
          'result',
          paperId
        );
        
        return { index, analysis, success: true };
      } catch (error) {
        addLog(
          `Failed to analyze paper ${index + 1}: ${error instanceof Error ? error.message : 'Unknown error'}`,
          'error',
          `paper-${index + 1}`
        );
        return { index, analysis: null, success: false };
      }
    });
    
    // Wait for all analyses to complete
    const results = await Promise.all(analysisPromises);
    
    // Aggregate results for final recommendations
    const successfulAnalyses = results
      .filter(r => r.success && r.analysis)
      .map(r => r.analysis);
    
    // Generate final recommendations
    generateFinalRecommendations(successfulAnalyses);
  };
  
  const generateFinalRecommendations = (analyses: any[]) => {
    // Sort by relevance score
    analyses.sort((a, b) => (b.relevance_score || 0) - (a.relevance_score || 0));
    
    // Extract high-relevance articles
    const highRelevance = analyses.filter(a => a.relevance_score >= 70);
    
    // Aggregate treatments
    const treatmentScores: Record<string, any> = {};
    
    highRelevance.forEach(analysis => {
      analysis.treatments_mentioned?.forEach((treatment: any) => {
        if (treatment.applicable_to_patient) {
          const drug = treatment.drug_name;
          if (!treatmentScores[drug]) {
            treatmentScores[drug] = {
              drug_name: drug,
              mentions: 0,
              mechanisms: [],
              sources: []
            };
          }
          treatmentScores[drug].mentions += 1;
          treatmentScores[drug].mechanisms.push(treatment.mechanism);
          treatmentScores[drug].sources.push(analysis.pmc_id);
        }
      });
    });
    
    // Sort treatments by mentions
    const sortedTreatments = Object.values(treatmentScores)
      .sort((a, b) => b.mentions - a.mentions);
    
    // Convert to recommendations format
    const treatments: TreatmentRecommendation[] = sortedTreatments.slice(0, 5).map(t => ({
      drug: t.drug_name,
      target: t.mechanisms[0] || 'Multiple targets',
      mechanism: [...new Set(t.mechanisms)].join(', '),
      evidence: `${t.mentions} papers`,
      priority: t.mentions >= 3 ? 'high' : 'medium',
      type: 'off-label' as const  // Using const assertion for correct type
    }));
    
    // Log the number of recommendations
    addLog(`Generated ${treatments.length} treatment recommendations.`, 'result');
    
    // Quality check phase
    setActiveAgents(['quality-check']);
    addLog('Performing quality assessment...', 'stream', 'quality-check');
    setLoopStatus('quality-check');
    
    // Quality check logic (mimicking check_literature_quality from original)
    setTimeout(() => {
      const qualityMet = checkQualityStandards(analyses, treatments);
      
      if (qualityMet) {
        addLog('✅ Quality standards met', 'result', 'quality-check');
        setLoopStatus('passed');
        
        // Return to medical oncologist
        setTimeout(() => {
          setActiveAgents(['medical-oncologist']);
          addLog(`✅ Analysis complete! Generated ${treatments.length} treatment recommendations.`, 'status');
          setIsReviewing(false);
          setActiveAgents([]);
          setActiveTools([]);
          setCurrentPhase('');
          setLoopStatus('idle');
        }, 1000);
        } else {
          // Quality not met, check if we can do another iteration
          if (iterationCount < 3) {
            // Determine what's missing
            const metrics = nodeApiResponses['quality-check'];
            let refinementFocus = '';
            
            if (metrics.high_relevance_papers < 5) {
              refinementFocus = 'Need more high-relevance papers';
            } else if (metrics.valid_treatments < 3) {
              refinementFocus = 'Need more treatment options';
            } else if (metrics.query_diversity < 3) {
              refinementFocus = 'Need more diverse query types';
            }
            
            addLog(`⚠️ Quality standards not met. ${refinementFocus}. Refining search (iteration ${iterationCount + 1}/3)...`, 'status', 'quality-check');
            setLoopStatus('failed');
            
            // DON'T clear state - keep existing results and add to them
            setActiveAgents([]);
            setActiveTools([]);
            
            // Start refinement iteration
            setTimeout(() => {
              setIterationCount(prev => prev + 1);
              setLoopStatus('running');
              
              // Generate additional queries based on gaps
              generateRefinementQueries(refinementFocus);
            }, 1500);
        } else {
          addLog('⚠️ Max iterations reached. Proceeding with current results.', 'status', 'quality-check');
          setLoopStatus('max-iterations');
          
          // Return to medical oncologist with what we have
          setTimeout(() => {
            setActiveAgents(['medical-oncologist']);
            addLog(`✅ Analysis complete after ${iterationCount} iterations. Generated ${treatments.length} treatment recommendations.`, 'status');
            setIsReviewing(false);
            setActiveAgents([]);
            setActiveTools([]);
            setCurrentPhase('');
            setLoopStatus('idle');
          }, 1000);
        }
      }
    }, 2000);
  };
  
  const checkQualityStandards = (analyses: any[], treatments: TreatmentRecommendation[]): boolean => {
    // Quality criteria based on the original check_literature_quality function
    const highRelevanceCount = analyses.filter(a => a.relevance_score >= 70).length;
    const hasValidTreatments = treatments.length >= 3;
    const queryTypes = new Set(analyses.map(a => a.query_type));
    const hasDiverseSources = queryTypes.size >= 3;
    const averageRelevance = analyses.length > 0 
      ? analyses.reduce((sum, a) => sum + (a.relevance_score || 0), 0) / analyses.length 
      : 0;
    
    // Store quality metrics in nodeApiResponses for tooltip
    const qualityMetrics = {
      total_papers: analyses.length,
      high_relevance_papers: highRelevanceCount,
      average_relevance_score: Math.round(averageRelevance * 10) / 10,
      valid_treatments: treatments.length,
      query_diversity: queryTypes.size,
      query_types: Array.from(queryTypes),
      quality_passed: highRelevanceCount >= 5 && hasValidTreatments && hasDiverseSources,
      criteria: {
        papers_needed: 5,
        treatments_needed: 3,
        diversity_needed: 3
      }
    };
    
    setNodeApiResponses(prev => ({
      ...prev,
      'quality-check': qualityMetrics
    }));
    
    // Log quality metrics
    addLog(`Quality metrics: High-relevance papers: ${highRelevanceCount}/${analyses.length}, Avg score: ${qualityMetrics.average_relevance_score}, Valid treatments: ${treatments.length}, Query diversity: ${queryTypes.size}`, 'stream', 'quality-check');
    
    // Quality is met if we have enough high-relevance papers and diverse sources
    return qualityMetrics.quality_passed;
  };

  const createDynamicRAGNodes = (queryData: any) => {
    const numQueries = queryData.total_queries || queryData.queries?.length || 5;
    const queries = queryData.queries || [];
    
    // Calculate positions for RAG nodes
    const ragNodes: Node[] = [];
    const ragEdges: Edge[] = [];
    
    // Calculate horizontal spread
    const totalWidth = nodeSpacingX * 4; // Total available width
    const spacing = totalWidth / (numQueries + 1);
    const startPos = centerX - totalWidth / 2;
    
    // Create RAG nodes
    for (let i = 1; i <= numQueries; i++) {
      const xPos = startPos + spacing * i;
      const query = queries[i - 1];
      
      ragNodes.push({
        id: `rag-${i}`,
        type: 'agent',
        position: { x: xPos, y: baseY },
        data: {
          label: `RAG ${i}`,
          status: 'idle',
          icon: 'storage',
          description: query?.type || `Query ${i}`,
          visible: false
        }
      });
      
      // Edge from Query Generator to RAG node
      ragEdges.push({
        id: `e2-${i}`,
        source: 'query-gen',
        target: `rag-${i}`,
        sourceHandle: 'source-bottom',
        targetHandle: 'target-top',
        animated: false,
        style: { strokeWidth: 2, opacity: 0 },
        hidden: true,
        markerEnd: { type: 'ArrowClosed' as MarkerType }
      });
      
      // Edge from RAG node to Search Aggregator
      ragEdges.push({
        id: `e3-${i}`,
        source: `rag-${i}`,
        target: 'search-aggregator',
        sourceHandle: 'source-bottom',
        targetHandle: 'target-top',
        animated: false,
        style: { strokeWidth: 2, opacity: 0 },
        hidden: true,
        markerEnd: { type: 'ArrowClosed' as MarkerType }
      });
    }
    
    // Add tool edges from RAG nodes to appropriate data stores
    for (let i = 1; i <= numQueries; i++) {
      const query = queries[i - 1];
      const queryType = query?.type || 'general';
      let targetStore = 'pubmed-store';
      
      if (queryType === 'pathway') {
        targetStore = 'pathway-store';
      } else if (queryType === 'clinical' || queryType === 'clinical_trial') {
        targetStore = 'clinical-trial-store';
      }
      
      ragEdges.push({
        id: `tool-rag-${i}`,
        source: `rag-${i}`,
        target: targetStore,
        sourceHandle: 'source-right',
        targetHandle: 'left',
        style: { strokeWidth: 1, strokeDasharray: '5 5', opacity: 0 },
        hidden: true
      });
    }
    
    setDynamicNodes(ragNodes);
    setDynamicEdges(ragEdges);
  };


  return (
    <div style={{ 
      display: 'flex', 
      flexDirection: 'column', 
      height: '100vh',
      background: 'var(--bg-gradient)' 
    }}>
      {/* Header */}
      <header style={{
        background: 'rgba(0, 0, 0, 0.5)',
        backdropFilter: 'blur(20px)',
        color: 'var(--text-primary)',
        padding: '16px 24px',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
        borderBottom: '1px solid var(--glass-border)',
      }}>
        <h1 className="headline-large" style={{ margin: 0 }}>Multi-Agent Literature Analysis System</h1>
      </header>

      {/* Main Content */}
      <div style={{ 
        display: 'flex', 
        flex: 1, 
        overflow: 'hidden' 
      }}>
        {/* Sidebar */}
        <aside style={{
          width: '380px',
          background: 'rgba(0, 0, 0, 0.3)',
          borderRight: '1px solid var(--glass-border)',
          padding: '24px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
        }}>
          {/* Clinical Case */}
          <div className="glass-container" style={{ padding: '20px' }}>
            <h2 className="title-large" style={{ marginBottom: '16px' }}>
              Clinical Case
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <h3 className="title-medium" style={{ margin: 0 }}>{tAllCase.name}</h3>
                <p className="body-medium" style={{ color: 'var(--text-secondary)', marginTop: '4px' }}>
                  {tAllCase.diagnosis}
                </p>
              </div>
              <p className="body-medium" style={{ margin: 0 }}>{tAllCase.summary}</p>
              <div style={{
                background: 'rgba(0, 0, 0, 0.2)',
                borderRadius: 'var(--radius-sm)',
                padding: '12px',
              }}>
                <p className="label-medium" style={{ color: 'var(--text-muted)', marginBottom: '4px' }}>Key Mutations</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {tAllCase.mutations.map((mut, idx) => (
                    <span key={idx} style={{
                      display: 'inline-block',
                      padding: '4px 12px',
                      background: 'rgba(var(--adk-primary-rgb), 0.2)',
                      border: '1px solid var(--adk-primary)',
                      borderRadius: 'var(--radius-full)',
                      fontSize: '12px',
                      fontWeight: 500,
                    }}>
                      {mut.gene}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Run Analysis Button */}
          <button
            className="btn btn-primary"
            onClick={runAnalysis}
            disabled={isReviewing}
            style={{
              background: !isReviewing ? 'var(--adk-primary)' : 'var(--surface-variant)',
              color: !isReviewing ? 'var(--bg-primary)' : 'var(--text-muted)',
              border: 'none',
              borderRadius: '24px',
              padding: '12px 24px',
              fontSize: '14px',
              fontWeight: 500,
              cursor: !isReviewing ? 'pointer' : 'not-allowed',
              transition: 'all 200ms ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
            <span className="material-icons" style={{ fontSize: '20px' }}>
              {isReviewing ? 'hourglass_empty' : 'play_arrow'}
            </span>
            {isReviewing ? 'Analysis in Progress...' : 'Run Multi-Agent Analysis'}
          </button>

          {/* Execution Log */}
          {executionLog.length > 0 && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
              <h3 className="title-medium" style={{ marginBottom: '12px' }}>
                Execution Log
              </h3>
              <div ref={executionLogRef} style={{
                flex: 1,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                paddingRight: '8px',
              }}>
                {executionLog.map((item, index) => (
                  <div
                    key={index}
                    style={{
                      background: 'rgba(0, 0, 0, 0.2)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '12px',
                      borderLeft: `3px solid ${
                        item.type === 'error' ? 'var(--error)' : 
                        item.type === 'result' ? 'var(--success)' : 
                        'var(--adk-primary)'
                      }`,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <p className="label-small" style={{ color: 'var(--text-secondary)' }}>
                        {item.timestamp}
                      </p>
                      {item.agent && (
                        <span className="label-small" style={{ 
                          color: 'var(--adk-primary)',
                          background: 'rgba(var(--adk-primary-rgb), 0.1)',
                          padding: '2px 8px',
                          borderRadius: 'var(--radius-sm)',
                        }}>
                          {item.agent}
                        </span>
                      )}
                    </div>
                    <p className="body-medium" style={{ margin: 0 }}>
                      {item.message}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

        </aside>

        {/* Flow Diagram */}
        <main style={{ 
          flex: 1, 
          position: 'relative',
          background: 'rgba(0, 0, 0, 0.2)',
        }}>
          <ADKFlowDiagram 
            activeAgents={activeAgents} 
            activeTools={activeTools} 
            iterationCount={iterationCount}
            loopStatus={loopStatus}
            isRunning={isReviewing}
            dynamicNodes={dynamicNodes}
            dynamicEdges={dynamicEdges}
            nodeApiResponses={nodeApiResponses}
          />
        </main>
      </div>
    </div>
  );
}
