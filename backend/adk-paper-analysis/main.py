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
from google import genaij
from google.genai import types
from google.cloud import bigquery
import json
import logging
import os
import time

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Initialize clients
client = genai.Client(
    vertexai=True,
    project=os.environ.get('GENAI_PROJECT_ID', 'gemini-med-lit-review'),
    location=os.environ.get('LOCATION', 'us-central1'),
)

bq_client = bigquery.Client(project=os.environ.get('BIGQUERY_PROJECT_ID', 'wz-capricorn-adk'))

def create_analysis_prompt(article_text, pmc_id, disease, mutations):
    """Create prompt for analyzing article relevance and extracting treatments."""
    
    mutations_text = ", ".join([m.get("gene", "") for m in mutations])
    
    prompt = f"""You are an expert pediatric oncologist analyzing research articles for treatment insights.

Patient Context:
- Disease: {disease}
- Key Mutations: {mutations_text}

Article PMCID: {pmc_id}

<Article>
{article_text}
</Article>

Analyze this article and provide a JSON response with the following structure:
{{
    "relevance_score": 0-100,  # How relevant to the patient's condition
    "relevance_explanation": "brief explanation of relevance score",
    "disease_match": true/false,  # Does it address the patient's disease?
    "mutation_matches": ["list of patient mutations found in article"],
    "treatments_mentioned": [
        {{
            "drug_name": "drug or treatment name",
            "mechanism": "how it works",
            "efficacy": "reported effectiveness",
            "applicable_to_patient": true/false
        }}
    ],
    "clinical_trials": [
        {{
            "trial_id": "if mentioned",
            "phase": "trial phase",
            "status": "if known",
            "relevant": true/false
        }}
    ],
    "key_findings": ["list of important findings relevant to patient"],
    "pathway_insights": ["relevant pathway information"],
    "recommendation_level": "high|medium|low",  # Based on evidence quality
    "summary": "2-3 sentence summary of relevance to patient"
}}

Focus on actionable insights for treating this specific patient."""
    
    return prompt

def analyze_articles_stream(articles, disease, mutations):
    """Stream analysis results for multiple articles."""
    try:
        total_articles = len(articles)
        
        # Initial metadata
        yield json.dumps({
            "type": "metadata",
            "data": {
                "total_articles": total_articles,
                "status": "analyzing"
            }
        }) + "\n"
        
        analyzed_articles = []
        
        for idx, article in enumerate(articles):
            pmc_id = article.get('pmc_id')
            
            logger.info(f"Analyzing article {idx + 1}/{total_articles}: {pmc_id}")
            
            # Fetch full article text
            try:
                query = f"""
                SELECT article_text 
                FROM `bigquery-public-data.pmc_open_access_commercial.articles`
                WHERE pmc_id = '{pmc_id}'
                LIMIT 1
                """
                
                query_job = bq_client.query(query)
                results = list(query_job.result())
                
                if not results:
                    logger.error(f"No article found for PMC ID: {pmc_id}")
                    continue
                
                article_text = article.get('article_text', '')
                
                # If article_text is not provided in the request, fetch it
                if not article_text:
                    article_text = results[0]['article_text']
                
                # Create analysis prompt
                prompt = create_analysis_prompt(article_text, pmc_id, disease, mutations)
                
                # Configure Gemini
                model = "gemini-2.5-pro"
                generate_content_config = types.GenerateContentConfig(
                    temperature=0.1,
                    top_p=0.95,
                    max_output_tokens=8192,
                    response_modalities=["TEXT"],
                    safety_settings=[
                        types.SafetySetting(category=cat, threshold="OFF")
                        for cat in ["HARM_CATEGORY_HATE_SPEECH", "HARM_CATEGORY_DANGEROUS_CONTENT", 
                                   "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_HARASSMENT"]
                    ]
                )
                
                # Analyze with Gemini
                contents = [types.Content(role="user", parts=[{"text": prompt}])]
                
                response = client.models.generate_content(
                    model=model,
                    contents=contents,
                    config=generate_content_config,
                )
                
                # Parse response
                response_text = response.text.strip()
                
                # Extract JSON
                if '```json' in response_text:
                    response_text = response_text.split('```json')[1].split('```')[0].strip()
                elif '{' in response_text and '}' in response_text:
                    start = response_text.find('{')
                    end = response_text.rfind('}') + 1
                    response_text = response_text[start:end]
                
                analysis = json.loads(response_text)
                
                # Add metadata
                analysis['pmc_id'] = pmc_id
                analysis['pmid'] = article.get('pmid')
                analysis['title'] = article.get('title')
                analysis['query_type'] = article.get('query_type')
                
                analyzed_articles.append(analysis)
                
                # Stream individual result
                yield json.dumps({
                    "type": "article_analysis",
                    "data": {
                        "article_number": idx + 1,
                        "total_articles": total_articles,
                        "analysis": analysis
                    }
                }) + "\n"
                
                # Delay between analyses
                if idx < total_articles - 1:
                    time.sleep(1)
                    
            except Exception as e:
                logger.error(f"Error analyzing article {pmc_id}: {str(e)}")
                yield json.dumps({
                    "type": "error",
                    "data": {
                        "article_number": idx + 1,
                        "pmc_id": pmc_id,
                        "message": str(e)
                    }
                }) + "\n"
        
        # Sort by relevance score
        analyzed_articles.sort(key=lambda x: x.get('relevance_score', 0), reverse=True)
        
        # Generate final recommendations
        high_relevance = [a for a in analyzed_articles if a.get('relevance_score', 0) >= 70]
        
        recommendations = {
            "high_priority_articles": len(high_relevance),
            "total_analyzed": len(analyzed_articles),
            "top_treatments": [],
            "clinical_trials": [],
            "pathway_insights": set()
        }
        
        # Aggregate treatments
        treatment_scores = {}
        for article in high_relevance:
            for treatment in article.get('treatments_mentioned', []):
                if treatment.get('applicable_to_patient'):
                    drug = treatment.get('drug_name')
                    if drug not in treatment_scores:
                        treatment_scores[drug] = {
                            'drug_name': drug,
                            'mentions': 0,
                            'mechanisms': [],
                            'sources': []
                        }
                    treatment_scores[drug]['mentions'] += 1
                    treatment_scores[drug]['mechanisms'].append(treatment.get('mechanism'))
                    treatment_scores[drug]['sources'].append(article.get('pmc_id'))
        
        # Sort treatments by mentions
        sorted_treatments = sorted(treatment_scores.values(), key=lambda x: x['mentions'], reverse=True)
        recommendations['top_treatments'] = sorted_treatments[:5]
        
        # Aggregate clinical trials
        for article in analyzed_articles:
            for trial in article.get('clinical_trials', []):
                if trial.get('relevant'):
                    recommendations['clinical_trials'].append(trial)
        
        # Aggregate pathway insights
        for article in analyzed_articles:
            for insight in article.get('pathway_insights', []):
                recommendations['pathway_insights'].add(insight)
        
        recommendations['pathway_insights'] = list(recommendations['pathway_insights'])
        
        # Send final summary
        yield json.dumps({
            "type": "analysis_complete",
            "data": {
                "recommendations": recommendations,
                "analyzed_articles": analyzed_articles,
                "status": "complete"
            }
        }) + "\n"
        
    except Exception as e:
        logger.error(f"Error in analyze_articles_stream: {str(e)}")
        yield json.dumps({
            "type": "error",
            "data": {
                "message": str(e)
            }
        }) + "\n"

def analyze_single_article(article, disease, mutations):
    """Analyze a single article and return the analysis result."""
    try:
        pmc_id = article.get('pmc_id')
        
        # Fetch full article text
        query = f"""
        SELECT article_text 
        FROM `bigquery-public-data.pmc_open_access_commercial.articles`
        WHERE pmc_id = '{pmc_id}'
        LIMIT 1
        """
        
        query_job = bq_client.query(query)
        results = list(query_job.result())
        
        if not results:
            raise Exception(f"No article found for PMC ID: {pmc_id}")
        
        article_text = article.get('article_text', '')
        
        # If article_text is not provided in the request, fetch it
        if not article_text:
            article_text = results[0]['article_text']
        
        # Create analysis prompt
        prompt = create_analysis_prompt(article_text, pmc_id, disease, mutations)
        
        # Configure Gemini
        model = "gemini-2.5-pro"
        generate_content_config = types.GenerateContentConfig(
            temperature=0.1,
            top_p=0.95,
            max_output_tokens=8192,
            response_modalities=["TEXT"],
            safety_settings=[
                types.SafetySetting(category=cat, threshold="OFF")
                for cat in ["HARM_CATEGORY_HATE_SPEECH", "HARM_CATEGORY_DANGEROUS_CONTENT", 
                           "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_HARASSMENT"]
            ]
        )
        
        # Analyze with Gemini
        contents = [types.Content(role="user", parts=[{"text": prompt}])]
        
        response = client.models.generate_content(
            model=model,
            contents=contents,
            config=generate_content_config,
        )
        
        # Parse response
        response_text = response.text.strip()
        
        # Extract JSON
        if '```json' in response_text:
            response_text = response_text.split('```json')[1].split('```')[0].strip()
        elif '{' in response_text and '}' in response_text:
            start = response_text.find('{')
            end = response_text.rfind('}') + 1
            response_text = response_text[start:end]
        
        analysis = json.loads(response_text)
        
        # Add metadata
        analysis['pmc_id'] = pmc_id
        analysis['pmid'] = article.get('pmid')
        analysis['title'] = article.get('title')
        analysis['query_type'] = article.get('query_type')
        
        return analysis
        
    except Exception as e:
        logger.error(f"Error analyzing article {article.get('pmc_id')}: {str(e)}")
        raise

@functions_framework.http
def analyze_papers(request):
    """Analyze papers for treatment recommendations - supports both single and batch analysis."""
    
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
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive'
    }
    
    try:
        request_json = request.get_json()
        if not request_json:
            return jsonify({'error': 'No JSON data received'}), 400, headers
        
        # Check if it's a single article request
        article = request_json.get('article')
        if article:
            # Single article analysis
            disease = request_json.get('disease', '')
            mutations = request_json.get('mutations', [])
            
            try:
                analysis = analyze_single_article(article, disease, mutations)
                return jsonify(analysis), 200, headers
            except Exception as e:
                logger.error(f"Error analyzing single article: {str(e)}")
                return jsonify({"error": str(e)}), 500, headers
        
        # Batch analysis (original behavior)
        articles = request_json.get('articles', [])
        disease = request_json.get('disease', '')
        mutations = request_json.get('mutations', [])
        
        if not articles:
            return jsonify({'error': 'No articles provided'}), 400, headers
        
        return Response(
            analyze_articles_stream(articles, disease, mutations),
            headers=headers,
            mimetype='text/event-stream'
        )
        
    except Exception as e:
        logger.error(f"Error processing request: {str(e)}")
        return jsonify({"error": str(e)}), 500, headers

if __name__ == "__main__":
    app = functions_framework.create_app(target="analyze_papers")
    app.run(host="0.0.0.0", port=8082, debug=True)
