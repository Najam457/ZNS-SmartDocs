# ZNS SmartDocs

ZNS SmartDocs is a MERN-stack document-generation application for creating and managing owner-reviewed commercial documents.

## Features

- Owner authentication and protected document workflows
- Commercial Offer, Quotation, Receipt, Deal, and Contract modules
- AI-assisted proposal analysis and drafting
- Deterministic pricing calculation and saved pricing data
- DOCX generation from Word templates
- Optional PDF conversion through LibreOffice
- Document history and generated-file downloads

## Tech Stack

- Frontend: React, Vite
- Backend: Node.js, Express
- Database: MongoDB
- AI: Local Ollama provider
- Document generation: Docxtemplater and PizZip

## Prerequisites

- Node.js 18 or newer
- MongoDB
- Ollama with a compatible installed model
- LibreOffice, if PDF conversion is required

## Setup

### 1. Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` with your MongoDB credentials, JWT secret, owner credentials, and Ollama configuration.

Start the backend:

```powershell
npm run dev
```

Seed the owner account if required:

```powershell
npm run seed:owner
```

### 2. Frontend

```powershell
cd ../frontend
npm install
npm run dev
```

The frontend is configured with Vite and the backend runs separately.

## Word Templates

Template placeholders and setup instructions are documented in [TEMPLATE_MERGE_FIELDS.md](TEMPLATE_MERGE_FIELDS.md).

Templates must contain merge placeholders and must be uploaded and activated through the application. The merge engine supports simple placeholders; it does not repeat arbitrary Word table rows.

## Environment

Use [backend/.env.example](backend/.env.example) as the configuration template. Never commit `.env`, database credentials, API keys, owner passwords, or JWT secrets.

## Production Notes

This project is suitable for development and controlled pilot use, but still requires:

- Production MongoDB and environment configuration
- Production-ready persistent file storage
- LibreOffice and PDF QA on the deployment host
- Template-specific visual QA
- Complete validation for document types
- Legal review for contracts
- Deployment hardening and monitoring
