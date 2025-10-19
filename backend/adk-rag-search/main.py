# Copyright 2025 Google LLC
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     https://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

import functions_framework
from flask import jsonify, request, Response
from google.cloud import bigquery
from google import genai
from google.genai import types
import json
import logging
import os
import time
import asyncio
from concurrent.futures import ThreadPoolExecutor
from typing import List, Dict, Any

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Initialize clients
bq_client = bigquery.Client(project=os.environ.get('BIGQUERY_PROJECT_ID', 'wz-capricorn-adk'))

# Initialize Gemini for embeddings
client = genai.Client(
    vertexai=True,
    project=os.environ.get('GENAI_PROJECT_ID', 'wz-capricorn-adk'),
    location=os.environ.get('LOCATION', 'us-central1'),
)

# BigQuery table configuration
PMC_TABLE = "bigquery-public-data.pmc_open_access_commercial.articles"
PMID_DATASET = os.environ.get('PMID_DATASET', 'pubmed')

def search_pathway_database(query_text: str, query_focus: str) -> List[Dict[str, Any]]:
    """Search pathway database (mock implementation for demo)."""
    # In production, this would query a real pathway database
    # For demo purposes, return mock pathway data
    logger.info(f"Searching pathway database for: {query_text}")
    
    pathway_articles = []
    
    # Mock pathway data based on query
    if "JAK" in query_text.upper() or "STAT" in query_text.upper():
        pathway_articles.append({
            'pmc_id': 'PATHWAY_JAK_STAT_001',
            'pmid': 'PATHWAY_001',
            'title': 'JAK/STAT Signaling Pathway in T-cell Malignancies',
            'article_text': '''JAK/STAT Pathway Overview in T-ALL
            
            The JAK/STAT pathway is a critical signaling cascade in T-cell acute lymphoblastic leukemia.
            
            Key Components:
            - JAK3: Frequently mutated in T-ALL (including V573A)
            - STAT5: Constitutively activated downstream
            - Negative regulators: SOCS proteins
            
            Therapeutic Targets:
            - JAK inhibitors: Ruxolitinib, Tofacitinib
            - STAT5 inhibitors: In development
            - Combination approaches with chemotherapy
            
            Clinical Relevance:
            - 10-15% of T-ALL cases have JAK3 mutations
            - Poor prognosis if untreated
            - Responsive to JAK inhibition in preclinical models''',
            'distance': 0.1,
            'query_type': 'pathway',
            'query_focus': query_focus,
            'source': 'pathway_database'
        })
    
    if "PI3K" in query_text.upper() or "AKT" in query_text.upper() or "MTOR" in query_text.upper():
        pathway_articles.append({
            'pmc_id': 'PATHWAY_PI3K_AKT_001',
            'pmid': 'PATHWAY_002',
            'title': 'PI3K/AKT/mTOR Pathway Cross-talk with JAK/STAT in Leukemia',
            'article_text': '''PI3K/AKT/mTOR and JAK/STAT Cross-talk
            
            Pathway interactions in T-ALL...''',
            'distance': 0.15,
            'query_type': 'pathway',
            'query_focus': query_focus,
            'source': 'pathway_database'
        })
    
    return pathway_articles

def search_single_query(query_info: Dict[str, Any], num_articles: int = 10) -> Dict[str, Any]:
    """Execute a single RAG search query."""
    query_text = query_info.get('query', '')
    query_type = query_info.get('type', 'general')
    query_focus = query_info.get('focus', '')
    
    logger.info(f"Searching for: {query_text} (type: {query_type})")
    
    # For pathway queries, search pathway database instead of PMC
    if query_type == 'pathway':
        articles = search_pathway_database(query_text, query_focus)
        return {
            'query': query_text,
            'type': query_type,
            'focus': query_focus,
            'articles': articles,
            'count': len(articles)
        }
    
    # For non-pathway queries, use PMC VECTOR_SEARCH
    try:
        # Get project ID for embedding model
        project_id = os.environ.get('BIGQUERY_PROJECT_ID', 'wz-capricorn-adk')
        embedding_model = f'{project_id}.models.textembed'
        
        # Construct BigQuery vector search using VECTOR_SEARCH
        sql_query = f"""
        DECLARE query_text STRING;
        SET query_text = \"\"\"{query_text}\"\"\";

        WITH vector_results AS (
            SELECT 
                base.pmc_id,
                base.pmid,
                base.title,
                base.article_text,
                base.author,
                base.article_citation,
                base.pmc_link,
                distance
            FROM VECTOR_SEARCH(
                TABLE `{PMC_TABLE}`,
                'ml_generate_embedding_result',
                (SELECT ml_generate_embedding_result
                 FROM ML.GENERATE_EMBEDDING(
                     MODEL `{embedding_model}`,
                     (SELECT query_text AS content)
                 )),
                top_k => {num_articles}
            )
        )
        SELECT * FROM vector_results
        ORDER BY distance
        """
        
        # Execute query
        query_job = bq_client.query(sql_query)
        results = list(query_job.result())
        
        # Format results
        articles = []
        for row in results:
            articles.append({
                'pmc_id': row.pmc_id,
                'pmid': row.pmid,
                'title': row.title,
                'article_text': row.article_text,  # Full article text for analysis
                'author': row.author if hasattr(row, 'author') else '',
                'article_citation': row.article_citation if hasattr(row, 'article_citation') else '',
                'pmc_link': row.pmc_link if hasattr(row, 'pmc_link') else '',
                'distance': float(row.distance) if row.distance else 1.0,
                'query_type': query_type,
                'query_focus': query_focus
            })
        
        return {
            'query': query_text,
            'type': query_type,
            'focus': query_focus,
            'articles': articles,
            'count': len(articles)
        }
        
    except Exception as e:
        logger.error(f"Error searching query '{query_text}': {str(e)}")
        return {
            'query': query_text,
            'type': query_type,
            'focus': query_focus,
            'articles': [],
            'count': 0,
            'error': str(e)
        }

def parallel_search_stream(queries: List[Dict[str, Any]], num_articles_per_query: int = 10):
    """Execute searches in parallel and stream results."""
    try:
        total_queries = len(queries)
        
        # Initial metadata
        yield json.dumps({
            "type": "metadata",
            "data": {
                "total_queries": total_queries,
                "parallel_execution": True,
                "status": "searching"
            }
        }) + "\n"
        
        # Execute searches in parallel using ThreadPoolExecutor
        with ThreadPoolExecutor(max_workers=5) as executor:
            # Submit all queries
            future_to_query = {
                executor.submit(search_single_query, query, num_articles_per_query): (idx, query)
                for idx, query in enumerate(queries[:5])  # Limit to 5 parallel searches
            }
            
            # Process results as they complete
            completed = 0
            all_results = []
            
            for future in future_to_query:
                idx, query_info = future_to_query[future]
                try:
                    result = future.result()
                    completed += 1
                    all_results.append(result)
                    
                    # Stream individual query result
                    yield json.dumps({
                        "type": "query_results",
                        "data": {
                            "query_number": idx + 1,
                            "total_queries": min(total_queries, 5),
                            "completed": completed,
                            "query": query_info.get('query'),
                            "type": query_info.get('type'),
                            "articles": result['articles'],
                            "count": result['count']
                        }
                    }) + "\n"
                    
                except Exception as e:
                    logger.error(f"Error in query {idx + 1}: {str(e)}")
                    yield json.dumps({
                        "type": "error",
                        "data": {
                            "query_number": idx + 1,
                            "message": str(e)
                        }
                    }) + "\n"
        
        # Aggregate results
        total_articles = sum(r['count'] for r in all_results)
        unique_pmcs = set()
        aggregated_articles = []
        
        for result in all_results:
            for article in result['articles']:
                if article['pmc_id'] not in unique_pmcs:
                    unique_pmcs.add(article['pmc_id'])
                    aggregated_articles.append(article)
        
        # Sort by distance/relevance
        aggregated_articles.sort(key=lambda x: x['distance'])
        
        # Send aggregation complete
        yield json.dumps({
            "type": "aggregation_complete",
            "data": {
                "total_queries_executed": completed,
                "total_articles_found": total_articles,
                "unique_articles": len(aggregated_articles),
                "aggregated_articles": aggregated_articles[:50],  # Top 50
                "status": "complete"
            }
        }) + "\n"
        
    except Exception as e:
        logger.error(f"Error in parallel_search_stream: {str(e)}")
        yield json.dumps({
            "type": "error",
            "data": {
                "message": str(e)
            }
        }) + "\n"

@functions_framework.http
def search_articles(request):
    """Execute a single RAG search query."""
    
    # Enable CORS
    if request.method == 'OPTIONS':
        headers = {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '3600'
        }
        return ('', 204, headers)
    
    headers = {
        'Access-Control-Allow-Origin': '*',
        'Content-Type': 'application/json',
    }
    
    try:
        request_json = request.get_json()
        if not request_json:
            return jsonify({'error': 'No JSON data received'}), 400, headers
        
        # Handle single query
        query_text = request_json.get('query', '')
        query_type = request_json.get('query_type', 'general')
        query_focus = request_json.get('query_focus', '')
        num_articles = request_json.get('num_articles', 10)
        
        if not query_text:
            return jsonify({'error': 'No query provided'}), 400, headers
        
        # Execute single search
        query_info = {
            'query': query_text,
            'type': query_type,
            'focus': query_focus
        }
        
        result = search_single_query(query_info, num_articles)
        
        # Return simple JSON response
        return jsonify({
            'query': query_text,
            'type': query_type,
            'focus': query_focus,
            'articles': result['articles'],
            'count': result['count']
        }), 200, headers
        
    except Exception as e:
        logger.error(f"Error processing request: {str(e)}")
        return jsonify({"error": str(e)}), 500, headers

if __name__ == "__main__":
    app = functions_framework.create_app(target="search_articles")
    app.run(host="0.0.0.0", port=8081, debug=True)
