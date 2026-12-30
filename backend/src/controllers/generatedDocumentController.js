import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { fileURLToPath } from "url";

import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";

import Document from "../models/Document.js";
import Template from "../models/Template.js";
import {
  calculatePricing,
  researchMarketPricing
} from "../services/pricingService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const generatedDirectory = path.resolve(
  __dirname,
  "../../uploads/generated"
);

fs.mkdirSync(generatedDirectory, { recursive: true });

function cleanFileName(value) {
  return String(value || "ZNS-Document")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "-")
    .replace(/\s+/g, "-")
    .slice(0, 100);
}

function asText(value) {
  if (value === null || value === undefined) return "";

  if (Array.isArray(value)) {
    return value.map(asText).filter(Boolean).join("\n");
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, item]) => `${key}: ${asText(item)}`)
      .join("\n");
  }

  return String(value);
}

function buildTemplateData(document) {
  const proposal = document.proposalContent || {};
  const analysis = document.aiAnalysis || {};
  const draft = document.aiDraft || {};
  const pricing = document.pricingData || {};

  const scopeItems =
    proposal.scopeOfWork ||
    proposal.scopeItems ||
    draft.scopeOfWork ||
    draft.scopeItems ||
    [];

  const methodology = proposal.methodology || draft.methodology || "";
  const exclusions = proposal.exclusions || draft.exclusions || [];
  const assumptions = proposal.assumptions || draft.assumptions || [];
  const clarifications = proposal.clarifications || draft.clarifications || [];

  return {
    documentTitle: document.title,
    documentType: document.documentType,
    customerName: document.customerName,
    projectName: document.projectName,
    referenceNumber: document.referenceNumber,
    siteLocation: document.siteLocation,
    issueDate: new Date().toLocaleDateString("en-GB"),
    rawInput: document.rawInput,

    executiveSummary: asText(
      proposal.executiveSummary || draft.executiveSummary
    ),
    understandingOfRequirements: asText(
      proposal.understandingOfRequirements ||
      draft.understandingOfRequirements
    ),
    scopeOfWork: asText(scopeItems),
    methodology: asText(methodology),
    executionPlan: asText(
      proposal.executionPlan || draft.executionPlan
    ),
    qualityAssurance: asText(
      proposal.qualityAssurance || draft.qualityAssurance
    ),
    assumptions: asText(assumptions),
    exclusions: asText(exclusions),
    clarifications: asText(clarifications),
    missingInformation: asText(analysis.missingInformation),
    riskFlags: asText(analysis.riskFlags),

    pricingItems: asText(pricing.items || []),
    pricingSubtotal: pricing.subtotal ?? "",
    pricingVatPercent: pricing.vatPercent ?? 5,
    pricingVatAmount: pricing.vatAmount ?? "",
    pricingGrandTotal: pricing.grandTotal ?? "",

    companyName: "ZNS Facilities Management Services"
  };
}

// Generate a DOCX using the active template for this document type.
export async function generateDocument(req, res) {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      createdBy: req.ownerId
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found."
      });
    }

    if (
      document.documentType === "commercial-offer" &&
      document.proposalApproval?.status !== "approved"
    ) {
      return res.status(400).json({
        success: false,
        message: "Approve the commercial proposal before generating its final document."
      });
    }

    if (
      document.documentType === "commercial-offer" &&
      document.pricingData?.approvalStatus !== "approved"
    ) {
      return res.status(400).json({
        success: false,
        message: "Review and approve the pricing before generating the commercial offer."
      });
    }

    const template = await Template.findOne({
      templateType: document.documentType,
      isActive: true
    });

    if (!template) {
      return res.status(400).json({
        success: false,
        message: `No active ${document.documentType} template is uploaded.`
      });
    }

    if (!fs.existsSync(template.filePath)) {
      return res.status(404).json({
        success: false,
        message: "The active template file is missing."
      });
    }

    const content = fs.readFileSync(template.filePath, "binary");
    const zip = new PizZip(content);

    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      delimiters: {
        start: "{",
        end: "}"
      }
    });

    doc.render(buildTemplateData(document));

    const buffer = doc.getZip().generate({
      type: "nodebuffer",
      compression: "DEFLATE"
    });

    const safeTitle = cleanFileName(document.title);
    const fileName = `${safeTitle}-${randomUUID()}.docx`;
    const outputPath = path.join(generatedDirectory, fileName);

    fs.writeFileSync(outputPath, buffer);

    const fileRecord = {
      fileName,
      originalName: `${safeTitle}.docx`,
      format: "docx",
      templateId: template._id,
      templateVersion: template.version,
      generatedAt: new Date()
    };

    document.generatedFiles.push(fileRecord);

    if (document.documentType === "commercial-offer") {
      document.status = "completed";
    }

    await document.save();

    return res.status(201).json({
      success: true,
      message: "DOCX document generated successfully.",
      file: fileRecord,
      files: [fileRecord]
    });
  } catch (error) {
    console.error("Document generation error:", error);

    const detail = error.properties?.errors
      ?.map(item => item.properties?.explanation)
      .filter(Boolean);

    return res.status(500).json({
      success: false,
      message: detail?.length
        ? `Template error: ${detail.join("; ")}`
        : "Unable to generate the document. Check the template fields."
    });
  }
}

// Download only a file belonging to the authenticated owner's document.
export async function downloadGeneratedDocument(req, res) {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      createdBy: req.ownerId
    });

    if (!document) {
      return res.status(404).json({ message: "Document not found." });
    }

    const fileRecord = document.generatedFiles.find(
      file => file.fileName === req.params.fileName
    );

    if (!fileRecord) {
      return res.status(404).json({ message: "Generated file not found." });
    }

    const safeName = path.basename(fileRecord.fileName);
    const filePath = path.join(generatedDirectory, safeName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: "Generated file is missing from storage."
      });
    }

    return res.download(
      filePath,
      fileRecord.originalName || safeName
    );
  } catch (error) {
    console.error("Generated file download error:", error);
    return res.status(500).json({
      message: "Unable to download generated document."
    });
  }
}

// Generate market-based pricing and save it as pending owner approval.
export async function calculateDocumentPricing(req, res) {
  try {
    const { documentId } = req.body;

    if (!documentId) {
      return res.status(400).json({
        success: false,
        message: "Document ID is required."
      });
    }

    const document = await Document.findOne({
      _id: documentId,
      createdBy: req.ownerId
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found."
      });
    }

    if (document.documentType !== "commercial-offer") {
      return res.status(400).json({
        success: false,
        message: "Market pricing is currently available for commercial offers."
      });
    }

    const marketRecommendation = await researchMarketPricing({
      rawInput: document.rawInput,
      location: document.siteLocation || "United Arab Emirates",
      ollamaUrl: process.env.OLLAMA_URL || "http://localhost:11434",
      ollamaModel: process.env.OLLAMA_MODEL || "qwen2.5:3b",
      tavilyApiKey: process.env.TAVILY_API_KEY
    });

    const pricing = calculatePricing({
      lineItems: marketRecommendation.lineItems,
      vatPercent: 5
    });

    document.pricingData = {
      ...marketRecommendation,
      ...pricing,
      approvalStatus: "pending",
      approvedAt: null,
      approvedBy: null
    };

    await document.save();

    return res.status(200).json({
      success: true,
      message: "Market pricing recommendation generated. Review it before approval.",
      pricing: document.pricingData
    });
  } catch (error) {
    console.error("Market pricing error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to generate market pricing."
    });
  }
}

// Owner approval endpoint.
export async function approveDocumentPricing(req, res) {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      createdBy: req.ownerId
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found."
      });
    }

    if (!document.pricingData?.items?.length) {
      return res.status(400).json({
        success: false,
        message: "Generate and review pricing before approving it."
      });
    }

    // Recalculate using the owner's final edited values.
    const finalItems = Array.isArray(req.body.items) && req.body.items.length
      ? req.body.items
      : document.pricingData.items;

    const finalVat = req.body.vatPercent ?? document.pricingData.vatPercent ?? 5;

    const recalculated = calculatePricing({
      lineItems: finalItems,
      vatPercent: finalVat
    });

    const existingPricing = document.pricingData.toObject
      ? document.pricingData.toObject()
      : document.pricingData;

    document.pricingData = {
      ...existingPricing,
      ...recalculated,
      approvalStatus: "approved",
      approvedAt: new Date(),
      approvedBy: req.ownerId
    };

    await document.save();

    return res.status(200).json({
      success: true,
      message: "Pricing approved.",
      pricing: document.pricingData
    });
  } catch (error) {
    console.error("Pricing approval error:", error);
    return res.status(400).json({
      success: false,
      message: error.message || "Unable to approve pricing."
    });
  }
}

export async function generateDocumentFiles(req, res) {
  return generateDocument(req, res);
}

export async function downloadGeneratedFile(req, res) {
  return downloadGeneratedDocument(req, res);
}
