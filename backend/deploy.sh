#!/bin/bash

# ADK Simulation - Deploy Cloud Functions Script

set -e

# Configuration
PROJECT_ID="${GCP_PROJECT_ID:-your-project-id}"
REGION="${GCP_REGION:-us-central1}"

echo "Deploying ADK Cloud Functions to project: $PROJECT_ID in region: $REGION"

# Deploy Query Generator
echo "Deploying adk-query-generator..."
cd adk-query-generator
gcloud functions deploy adk-query-generator \
  --gen2 \
  --runtime=python312 \
  --region=$REGION \
  --source=. \
  --entry-point=generate_queries \
  --trigger-http \
  --allow-unauthenticated \
  --cpu=2 \
  --memory=1Gi \
  --timeout=600s \
  --max-instances=100 \
  --concurrency=1 \
  --env-vars-file=.env.yaml \
  --project=$PROJECT_ID

# Deploy RAG Search
echo "Deploying adk-rag-search..."
cd ../adk-rag-search
gcloud functions deploy adk-rag-search \
  --gen2 \
  --runtime=python312 \
  --region=$REGION \
  --source=. \
  --entry-point=search_articles \
  --trigger-http \
  --allow-unauthenticated \
  --cpu=4 \
  --memory=4Gi \
  --timeout=1800s \
  --max-instances=100 \
  --concurrency=1 \
  --env-vars-file=.env.yaml \
  --project=$PROJECT_ID

# Deploy Paper Analysis
echo "Deploying adk-paper-analysis..."
cd ../adk-paper-analysis
gcloud functions deploy adk-paper-analysis \
  --gen2 \
  --runtime=python312 \
  --region=$REGION \
  --source=. \
  --entry-point=analyze_papers \
  --trigger-http \
  --allow-unauthenticated \
  --cpu=6 \
  --memory=8Gi \
  --timeout=3600s \
  --max-instances=100 \
  --concurrency=1 \
  --env-vars-file=.env.yaml \
  --project=$PROJECT_ID

cd ..

echo "✅ All functions deployed successfully!"
echo ""
echo "Function URLs:"
echo "Query Generator: https://$REGION-$PROJECT_ID.cloudfunctions.net/adk-query-generator"
echo "RAG Search: https://$REGION-$PROJECT_ID.cloudfunctions.net/adk-rag-search"
echo "Paper Analysis: https://$REGION-$PROJECT_ID.cloudfunctions.net/adk-paper-analysis"
echo ""
echo "Update your frontend .env file with these URLs"
