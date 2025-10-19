# ADK Simulation - Medical Literature Analysis Pipeline

A professional FDA CNPV-style flow diagram visualization of Google's Agent Development Kit (ADK) for medical literature analysis, featuring real-time multi-agent coordination and treatment pathway mapping.

## 🎯 Overview

This project simulates the ADK multi-agent workflow for analyzing pediatric oncology cases. It demonstrates:
- Real-time agent coordination visualization
- Integration with Gemini API for query generation
- BigQuery RAG search for medical literature
- Intelligent paper analysis and treatment recommendations
- Professional Material Design with glassmorphism effects

## 🏗️ Architecture

### Frontend (React + Vite)
- **React Flow**: Interactive flow diagram visualization
- **Material Design**: Professional UI with glassmorphism
- **Real-time Updates**: Streaming API integration
- **TypeScript**: Type-safe development

### Backend (Cloud Functions)
- **adk-query-generator**: Generates targeted search queries using Gemini
- **adk-rag-search**: Vector search through PubMed articles
- **adk-paper-analysis**: Analyzes papers for treatment insights

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Google Cloud SDK
- GCP Project with billing enabled
- BigQuery dataset with PubMed embeddings

### Local Development

1. **Clone and install dependencies:**
```bash
cd adk_simulation
npm install
```

2. **Set up environment variables:**
```bash
cp .env.example .env
# Edit .env with your API URLs
```

3. **Run the development server:**
```bash
npm run dev
```

4. **Run backend functions locally (in separate terminals):**
```bash
# Terminal 1: Query Generator
cd backend/adk-query-generator
python main.py

# Terminal 2: RAG Search  
cd backend/adk-rag-search
python main.py

# Terminal 3: Paper Analysis
cd backend/adk-paper-analysis
python main.py
```

## 🌐 Deployment

### Deploy Cloud Functions

1. **Configure environment:**
```bash
export GCP_PROJECT_ID="your-project-id"
export GCP_REGION="us-central1"
```

2. **Update `.env.yaml` files in each function directory**

3. **Run deployment script:**
```bash
cd backend
./deploy.sh
```

4. **Update frontend with deployed URLs:**
```bash
# Edit .env with the Cloud Function URLs from deployment output
```

5. **Build and deploy frontend:**
```bash
npm run build
# Deploy dist/ folder to your hosting service
```

## 📁 Project Structure

```
adk_simulation/
├── src/
│   ├── api/              # API integration layer
│   ├── components/       # React components
│   │   ├── ADKFlowDiagram.tsx    # Main flow visualization
│   │   ├── FlowNodes.tsx         # Custom agent/tool nodes
│   │   └── ClinicalCards.tsx     # Case data display
│   ├── data/             # Clinical case data
│   └── styles/           # Material Design CSS
├── backend/
│   ├── adk-query-generator/      # Gemini query generation
│   ├── adk-rag-search/           # BigQuery vector search
│   ├── adk-paper-analysis/       # Paper analysis & scoring
│   └── deploy.sh                 # Deployment script
└── .env.example          # Environment template
```

## 🔧 Configuration

### Environment Variables

```env
# API URLs for Cloud Functions
VITE_QUERY_GENERATOR_URL=https://...
VITE_RAG_SEARCH_URL=https://...
VITE_PAPER_ANALYSIS_URL=https://...
```

### Cloud Function Configuration

Each function requires a `.env.yaml` file:
```yaml
GENAI_PROJECT_ID: "your-genai-project"
LOCATION: "us-central1"
BIGQUERY_PROJECT_ID: "your-bigquery-project"
PMID_DATASET: "pmid_uscentral"
```

## 🧬 Features

### Multi-Agent Workflow
1. **Medical Oncologist**: Coordinates the analysis
2. **Query Generator**: Creates targeted search queries
3. **RAG Search Agents**: Parallel literature search
4. **Paper Analysis**: Scores and extracts treatments

### Real-time Visualization
- Active agent highlighting
- Animated data flow edges
- Progress tracking
- Tool activation indicators

### Clinical Integration
- T-ALL case analysis demo
- Mutation pathway mapping
- Treatment recommendation scoring
- Clinical trial identification

## 📊 API Integration

The project uses streaming APIs for real-time updates:

```typescript
// Example: Run complete pipeline
for await (const event of runADKPipeline(disease, mutations)) {
  if (event.type === 'queries_generated') {
    // Handle query generation results
  } else if (event.type === 'article_analysis') {
    // Handle individual article analysis
  }
}
```

## 🛠️ Development

### Adding New Agents
1. Create agent definition in flow diagram
2. Implement corresponding Cloud Function
3. Add API integration in `adkApi.ts`
4. Update visualization logic

### Customizing the Flow
- Edit node positions in `ADKFlowDiagram.tsx`
- Modify edge connections and styling
- Add new node types in `FlowNodes.tsx`

## 📝 License

Copyright 2025 Google LLC. Licensed under Apache 2.0.

## 🤝 Contributing

This is a demonstration project. For production use, please refer to the official Google ADK documentation.
