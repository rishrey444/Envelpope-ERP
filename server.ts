import express from "express";
import path from "path";
import fs from "fs";
import { GoogleGenAI } from "@google/genai";

// Candidate models to fallback through if primary model is experiencing temporary demand spikes
const FALLBACK_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.1-flash-lite',
  'gemini-3.1-pro-preview'
];

let ai: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  if (!ai) {
    ai = new GoogleGenAI({ apiKey: key });
  }
  return ai;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  
  app.use(express.json({ limit: '10mb' }));

  // Health check endpoints for Cloud Run and container probes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/healthz", (req, res) => {
    res.status(200).send("OK");
  });

  // API Route for Gemini with multi-model fallback and high-demand handling
  app.post("/api/ask", async (req, res) => {
    try {
      const { prompt, dataContext } = req.body;
      const aiClient = getAiClient();
      
      if (!aiClient) {
        return res.json({ 
          answer: null, 
          message: "GEMINI_API_KEY not configured. Using local intelligence diagnostics." 
        });
      }

      const promptContent = `You are an elite Business Intelligence & Operations AI for an envelope manufacturing and wholesale business.
Here is the live factory, inventory, sales, customer ledger, staff, paper stock, and production data context:
${JSON.stringify(dataContext)}

User query: ${prompt}

Analyze the data with extreme precision:
1. Provide accurate numbers, quantities (in pieces and reams), and financial figures (in ₹).
2. Identify operational gaps, bottlenecks, and recommendations.
3. DATA MANAGEMENT ACTIONS: If the user is asking to ADD / CREATE, DELETE / REMOVE, or EDIT / UPDATE an entry in the system (such as Customer, Paper Stock, Expense, Product, Staff, or Payment), you MUST append a valid JSON action block at the end of your answer in the following format:
\`\`\`action
{
  "type": "ADD" | "EDIT" | "DELETE",
  "entity": "CUSTOMER" | "PAPER_STOCK" | "EXPENSE" | "STAFF" | "PRODUCT" | "PAYMENT",
  "description": "Clear human-readable summary of the exact action",
  "data": {
    // For CUSTOMER ADD: { "name": "...", "phone": "..." }
    // For CUSTOMER EDIT: { "id": "...", "name": "...", "phone": "...", "balance": 0 }
    // For CUSTOMER DELETE: { "id": "...", "name": "..." }
    // For PAPER_STOCK ADD: { "colour": "Kraft/White/...", "size": "18x23/...", "gsm": 70, "reams": 20 }
    // For PAPER_STOCK EDIT: { "id": "...", "reams": 25 }
    // For PAPER_STOCK DELETE: { "id": "..." }
    // For EXPENSE ADD: { "description": "...", "amount": 250 }
    // For EXPENSE DELETE: { "id": "...", "description": "..." }
    // For STAFF ADD: { "name": "...", "role": "CUTTER/MAKER_INHOUSE/MAKER_OUTSIDE/LABOUR" }
    // For STAFF DELETE: { "id": "...", "name": "..." }
    // For PRODUCT EDIT: { "id": "...", "price": 500, "officeStock": 10000 }
    // For PRODUCT DELETE: { "id": "...", "name": "..." }
    // For PAYMENT ADD: { "customerId": "...", "amount": 5000, "description": "..." }
  }
}
\`\`\`
4. Structure the response cleanly using Markdown with headings, bullet points, and highlighted numbers.`;

      let generatedText: string | null = null;
      let lastErrorMessage = '';

      // Attempt generation with primary model and automatic fallback on 503/429/failures
      for (const modelName of FALLBACK_MODELS) {
        try {
          const response = await aiClient.models.generateContent({
            model: modelName,
            contents: promptContent
          });
          
          if (response && response.text) {
            generatedText = response.text;
            break; // Success, exit fallback loop
          }
        } catch (modelErr: any) {
          const status = modelErr?.status || modelErr?.code;
          lastErrorMessage = modelErr?.message || 'Model call failed';
          console.warn(`Gemini model ${modelName} returned status ${status || 'error'}: ${lastErrorMessage}. Trying next candidate model...`);
        }
      }

      if (generatedText) {
        let action: any = null;
        try {
          const actionMatch = generatedText.match(/```(?:action|json)\s*\n?([\s\S]*?)\n?```/i);
          if (actionMatch) {
            action = JSON.parse(actionMatch[1]);
          }
        } catch (parseErr) {
          console.warn("Could not parse action block from model:", parseErr);
        }
        return res.json({ answer: generatedText, action });
      }

      // If all candidate models experienced temporary demand spikes (503) or rate limits (429)
      return res.json({ 
        answer: null, 
        temporaryDemand: true,
        message: `Temporary cloud model demand spike: ${lastErrorMessage}. Seamless fallback enabled.` 
      });

    } catch (error: any) {
      console.warn('Gemini request handling notice:', error?.message || error);
      res.json({ answer: null, error: error?.message || 'Request could not be processed by AI model' });
    }
  });

  // Vite middleware for development or fallback if dist is not yet built
  const distPath = path.join(process.cwd(), 'dist');
  const hasDist = fs.existsSync(path.join(distPath, 'index.html'));

  if (process.env.NODE_ENV !== "production" || !hasDist) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.use((req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
