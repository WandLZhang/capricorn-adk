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
from flask import jsonify, request
from google import genai
from google.genai import types
import json
import logging
import os

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Initialize Gemini client
client = genai.Client(
    vertexai=True,
    project=os.environ.get('GENAI_PROJECT_ID', 'gemini-med-lit-review'),
    location=os.environ.get('LOCATION', 'us-central1'),
)

def create_query_prompt(disease, mutations, clinical_context):
    """Create prompt for generating diverse search queries."""
    
    # Format mutations list
    mutations_text = ", ".join([m["gene"] for m in mutations if "gene" in m])
    
    # Extract patient age if available
    age_context = "pediatric" if "year" in clinical_context.lower() else ""
    
    prompt = f"""Given the following clinical case:
- Disease: {disease}
- Key Mutations: {mutations_text}
- Clinical Context: {clinical_context if clinical_context else "9-year-old patient with refractory disease"}

Generate 5-7 natural language search queries for semantic similarity search.
Each query should be a clear, descriptive sentence optimized for finding relevant medical literature.
DO NOT suggest specific drugs or treatments - the goal is to find papers that will provide treatment recommendations.

Return your response with ONLY this exact JSON structure:

{{
    "queries": [
        {{"query": "JAK3 V573A mutation in pediatric T-cell acute lymphoblastic leukemia", "focus": "JAK3 mutation studies", "type": "mutation"}},
        {{"query": "KMT2A-CBL fusion in children with refractory T-ALL", "focus": "KMT2A fusion research", "type": "mutation"}},
        {{"query": "Treatment strategies for JAK-mutated pediatric T-ALL patients", "focus": "Treatment approaches", "type": "treatment"}},
        {{"query": "Clinical trials for pediatric T-ALL with JAK3 mutations", "focus": "Clinical trials", "type": "clinical_trial"}},
        {{"query": "JAK-STAT pathway alterations in childhood T-cell leukemia", "focus": "Pathway analysis", "type": "pathway"}},
        {{"query": "Targeted therapy outcomes for pediatric T-ALL with EGFR alterations", "focus": "EGFR studies", "type": "mutation"}}
    ],
    "total_queries": 6
}}

Important:
- Write natural language queries (no boolean operators or database syntax)
- Include "pediatric" or "children" or patient age in ALL queries
- Ensure at least one "pathway" type and one "clinical_trial" type query
- Focus on the specific mutations provided: {mutations_text}
- Queries should be optimized for semantic similarity search
- DO NOT include drug names or specific treatment recommendations
- Return ONLY the queries array and total_queries count"""

    return prompt

@functions_framework.http
def generate_queries(request):
    """Generate search queries from clinical case data."""
    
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
        'Content-Type': 'application/json'
    }
    
    try:
        request_json = request.get_json()
        if not request_json:
            return jsonify({'error': 'No JSON data received'}), 400, headers
        
        disease = request_json.get('disease', '')
        mutations = request_json.get('mutations', [])
        clinical_context = request_json.get('clinical_context', '')
        
        if not disease or not mutations:
            return jsonify({'error': 'Missing disease or mutations data'}), 400, headers
        
        # Create prompt
        prompt = create_query_prompt(disease, mutations, clinical_context)
        
        # Configure Gemini
        model = "gemini-2.5-flash"
        generate_content_config = types.GenerateContentConfig(
            temperature=0.2,
            top_p=0.95,
            max_output_tokens=8192,
            response_modalities=["TEXT"],
            safety_settings=[
                types.SafetySetting(category=cat, threshold="OFF")
                for cat in ["HARM_CATEGORY_HATE_SPEECH", "HARM_CATEGORY_DANGEROUS_CONTENT", 
                           "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_HARASSMENT"]
            ]
        )
        
        # Generate queries
        contents = [types.Content(role="user", parts=[{"text": prompt}])]
        
        try:
            response = client.models.generate_content(
                model=model,
                contents=contents,
                config=generate_content_config,
            )
            
            # Parse response
            response_text = response.text.strip()
            
            # Extract JSON from response
            if '```json' in response_text:
                response_text = response_text.split('```json')[1].split('```')[0].strip()
            elif '{' in response_text and '}' in response_text:
                start = response_text.find('{')
                end = response_text.rfind('}') + 1
                response_text = response_text[start:end]
            
            query_data = json.loads(response_text)
            
            # Ensure we only return queries and total count
            simplified_response = {
                'queries': query_data.get('queries', []),
                'total_queries': len(query_data.get('queries', []))
            }
            
            logger.info(f"Generated {simplified_response['total_queries']} queries for {disease}")
            
            return jsonify(simplified_response), 200, headers
            
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse Gemini response: {str(e)}")
            return jsonify({'error': 'Failed to parse query generation response'}), 500, headers
            
    except Exception as e:
        logger.error(f"Error generating queries: {str(e)}")
        return jsonify({"error": str(e)}), 500, headers

if __name__ == "__main__":
    app = functions_framework.create_app(target="generate_queries")
    app.run(host="0.0.0.0", port=8080, debug=True)
