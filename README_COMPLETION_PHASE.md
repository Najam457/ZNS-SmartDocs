# ZNS SmartDocs — Consolidated completion update

This update preserves the existing React/MERN application and adds the first complete document-output and pricing foundation.

## Added

- Owner-authenticated DOCX generation from the active document-type Word template.
- Merge fields using `{{field_name}}` placeholders.
- Generated-file records saved to the document and downloadable from Document History.
- Optional PDF conversion when LibreOffice is installed and discoverable.
- Deterministic pricing calculator using owner-entered unit cost, quantity, markup and VAT.
- Pricing data saved against the document and available to Word template merge fields.
- Commercial Offer file generation blocked until the proposal editor's owner approval status is `approved`.
- Other document types require an explicit confirmation before generation.
- Generated file paths are excluded from document API responses.
- Removed console output that printed full AI proposal bodies.

## Install the new backend dependencies

Open PowerShell:

```powershell
cd "D:\Coding\MERN Stack\ZNS SmartDocs\backend"
npm install docxtemplater pizzip
```

This updates `package-lock.json` for the new packages. Do not copy `node_modules` from another computer or operating system.

## Apply the updated source

Extract this ZIP to a temporary folder. Copy the updated `backend` and `frontend` source files into your existing project, preserving your current `.env` and any locally uploaded templates. Do not overwrite your `.env` with `.env.example`.

If you prefer to replace the project folder, first back up your current project and preserve the existing `backend/.env` and `backend/uploads/templates` directory separately. Never share the `.env` file.

## Word template setup is required

The three existing sample Word templates do not contain SmartDocs merge placeholders. The generator intentionally refuses to create an unchanged sample document. Follow `TEMPLATE_MERGE_FIELDS.md` to replace fixed sample values with placeholders, upload each edited `.docx` as a new version, and activate it.

Useful examples:

- Customer name: `{{customer_name}}`
- Reference: `{{reference_number}}`
- Project: `{{project_name}}`
- Scope: `{{scope_of_work}}`
- Technical methodology: `{{methodology}}`
- Subtotal: `{{pricing_subtotal}}`
- VAT: `{{pricing_vat_amount}}`
- Grand total: `{{pricing_grand_total}}`

The merge engine currently fills simple placeholders. It does not yet repeat a formatted Word table row for an arbitrary number of pricing line items. Use `{{pricing_line_items}}` as a text summary in a paragraph/cell for now.

## PDF conversion

DOCX generation works without LibreOffice. For automatic PDF conversion, install LibreOffice on the development computer and either add `soffice`/`libreoffice` to PATH or set `LIBREOFFICE_PATH` in `backend/.env` to the full executable path. Restart the backend after changing environment variables.

## Start the application

Terminal 1:

```powershell
cd "D:\Coding\MERN Stack\ZNS SmartDocs\backend"
npm run dev
```

Terminal 2:

```powershell
cd "D:\Coding\MERN Stack\ZNS SmartDocs\frontend"
npm run dev
```

## Test sequence

1. Sign in with the existing owner account.
2. Open a saved Commercial Offer that has an AI analysis and proposal.
3. Use the pricing calculator with approved ZNS cost, quantity, markup and VAT values. Confirm the displayed subtotal, VAT and grand total.
4. Confirm pricing is saved after closing and reopening the document.
5. Complete all review findings and approve the proposal.
6. Add merge fields to the active Commercial Offer Word template, upload it as a new version, and activate it.
7. Generate DOCX. If LibreOffice is configured, verify PDF is also created.
8. Download both files from the generated-file list.
9. Test Quotation, Receipt, Deal and Contract only after their own active templates contain the appropriate placeholders and the owner confirms the content.
10. Verify one owner's generated file cannot be downloaded by another authenticated account.

## Pricing formula

For each line:

`line total = quantity × unit cost × (1 + markup percentage / 100)`

Then VAT is calculated on the subtotal. This is a markup-on-cost calculation, not gross-margin pricing. The system does not invent rates, overheads, labour costs, supplier quotes or market prices. Enter only approved commercial inputs.

## Important remaining production work

This is not a claim that every production requirement is finished. Before launch, the system still needs a full live end-to-end test against your MongoDB records and local Ollama, final template-specific field placement and visual QA, repeating pricing-table rows, complete structured quotation/receipt/deal/contract forms and validations, persistent cloud file storage, production AI-provider integration, and deployment hardening. Contracts require legal review.

The existing local upload directory is not suitable as the final production file-storage strategy on a host where deployments can replace local files.
