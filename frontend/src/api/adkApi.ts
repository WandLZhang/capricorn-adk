// API configuration for ADK Cloud Functions

// Override URLs for local development
const FUNCTION_URLS = {
  queryGenerator: import.meta.env.VITE_QUERY_GENERATOR_URL || 'http://localhost:8080',
  ragSearch: import.meta.env.VITE_RAG_SEARCH_URL || 'http://localhost:8081',
  paperAnalysis: import.meta.env.VITE_PAPER_ANALYSIS_URL || 'http://localhost:8082',
};

export interface Mutation {
  gene: string;
  variant?: string;
  pathway?: string;
}

export interface QueryResult {
  queries: Array<{
    query: string;
    focus: string;
    type: string;
  }>;
  primary_pathways: string[];
  search_strategy: string;
  total_queries: number;
}

export interface ArticleResult {
  pmc_id: string;
  pmid: string;
  title: string;
  article_text: string;
  distance: number;
  query_type: string;
  query_focus: string;
}

export interface AnalysisResult {
  pmc_id: string;
  pmid: string;
  title: string;
  relevance_score: number;
  relevance_explanation: string;
  disease_match: boolean;
  mutation_matches: string[];
  treatments_mentioned: Array<{
    drug_name: string;
    mechanism: string;
    efficacy: string;
    applicable_to_patient: boolean;
  }>;
  clinical_trials: Array<{
    trial_id: string;
    phase: string;
    status: string;
    relevant: boolean;
  }>;
  key_findings: string[];
  pathway_insights: string[];
  recommendation_level: 'high' | 'medium' | 'low';
  summary: string;
  query_type?: string;
}

export interface StreamEvent {
  type: string;
  data: any;
}

// Query Generator API
export async function generateQueries(
  disease: string,
  mutations: Mutation[],
  clinicalContext: string = ''
): Promise<QueryResult> {
  const response = await fetch(`${FUNCTION_URLS.queryGenerator}/generate_queries`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      disease,
      mutations,
      clinical_context: clinicalContext,
    }),
  });

  if (!response.ok) {
    throw new Error(`Query generation failed: ${response.statusText}`);
  }

  return response.json();
}

// Single query search - each query gets its own cloud function instance
async function searchSingleQuery(
  query: { query: string; focus: string; type: string },
  queryIndex: number,
  numArticles: number = 5
): Promise<ArticleResult[]> {
  const response = await fetch(`${FUNCTION_URLS.ragSearch}/search_articles`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: query.query,
      query_type: query.type,
      query_focus: query.focus,
      num_articles: numArticles,
    }),
  });

  if (!response.ok) {
    throw new Error(`Search failed for query ${queryIndex + 1}: ${response.statusText}`);
  }

  const result = await response.json();
  return result.articles || [];
}

// Parallel RAG Search - spawn multiple cloud functions
export async function* searchArticles(
  queries: QueryResult['queries'],
  numArticlesPerQuery: number = 5
): AsyncGenerator<StreamEvent> {
  // Initial metadata
  yield {
    type: 'metadata',
    data: {
      total_queries: queries.length,
      parallel_execution: true,
      status: 'searching'
    }
  };

  // Create promises for all queries - each runs in its own cloud function
  const searchPromises = queries.map((query, index) => 
    searchSingleQuery(query, index, numArticlesPerQuery)
      .then(articles => ({ 
        index, 
        query, 
        articles,
        success: true 
      }))
      .catch(error => ({ 
        index, 
        query, 
        articles: [] as ArticleResult[],
        error: error.message,
        success: false 
      }))
  );

  // Process results as they complete
  let completed = 0;
  const allArticles: ArticleResult[] = [];

  for (const promise of searchPromises) {
    const result = await promise;
    completed++;

    // Yield individual query result
    yield {
      type: 'query_results',
      data: {
        query_number: result.index + 1,
        total_queries: queries.length,
        completed,
        query: result.query.query,
        type: result.query.type,
        articles: result.articles,
        count: result.articles.length,
        error: 'error' in result ? result.error : undefined
      }
    };

    // Collect articles
    allArticles.push(...result.articles);
  }

  // Aggregate results
  const uniquePmcs = new Set<string>();
  const aggregatedArticles: ArticleResult[] = [];
  
  for (const article of allArticles) {
    if (!uniquePmcs.has(article.pmc_id)) {
      uniquePmcs.add(article.pmc_id);
      aggregatedArticles.push(article);
    }
  }

  // Sort by relevance
  aggregatedArticles.sort((a, b) => a.distance - b.distance);

  // Send aggregation complete
  yield {
    type: 'aggregation_complete',
    data: {
      total_queries_executed: completed,
      total_articles_found: allArticles.length,
      unique_articles: aggregatedArticles.length,
      aggregated_articles: aggregatedArticles.slice(0, 50), // Top 50
      status: 'complete'
    }
  };
}

// Paper Analysis API with streaming
export async function* analyzePapers(
  articles: ArticleResult[],
  disease: string,
  mutations: Mutation[]
): AsyncGenerator<StreamEvent> {
  const response = await fetch(`${FUNCTION_URLS.paperAnalysis}/analyze_papers`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      articles,
      disease,
      mutations,
    }),
  });

  if (!response.ok) {
    throw new Error(`Paper analysis failed: ${response.statusText}`);
  }

  const reader = response.body?.getReader();
  const decoder = new TextDecoder();

  if (!reader) {
    throw new Error('No response body');
  }

  let buffer = '';
  
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    
    // Keep the last incomplete line in the buffer
    buffer = lines.pop() || '';
    
    for (const line of lines) {
      if (line.trim()) {
        try {
          const event = JSON.parse(line);
          yield event;
        } catch (e) {
          console.error('Failed to parse event:', line, e);
        }
      }
    }
  }
}

// Helper function to run the complete ADK pipeline
export async function* runADKPipeline(
  disease: string,
  mutations: Mutation[],
  clinicalContext?: string,
  onStatusUpdate?: (status: string) => void
): AsyncGenerator<StreamEvent> {
  try {
    // Step 1: Generate queries
    onStatusUpdate?.('Generating search queries...');
    const queryResult = await generateQueries(disease, mutations, clinicalContext || '9-year-old girl with refractory disease');
    yield { type: 'queries_generated', data: queryResult };

    // Step 2: Search articles
    onStatusUpdate?.('Searching for relevant articles...');
    const articles: ArticleResult[] = [];
    
    for await (const event of searchArticles(queryResult.queries)) {
      yield event;
      
      if (event.type === 'query_results') {
        articles.push(...event.data.articles);
      }
    }

    // Step 3: Analyze papers
    onStatusUpdate?.('Analyzing papers for treatment insights...');
    const uniqueArticles = Array.from(
      new Map(articles.map(a => [a.pmc_id, a])).values()
    );

    for await (const event of analyzePapers(uniqueArticles.slice(0, 10), disease, mutations)) {
      yield event;
    }

    onStatusUpdate?.('Analysis complete!');
  } catch (error) {
    yield { 
      type: 'error', 
      data: { 
        message: error instanceof Error ? error.message : 'Unknown error occurred' 
      } 
    };
  }
}
