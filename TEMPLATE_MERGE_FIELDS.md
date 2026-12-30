# ZNS SmartDocs — Word template merge fields

SmartDocs now supports DOCX template merging using `{{field_name}}` placeholders. The merge engine deliberately does not guess where customer data belongs: the owner must add placeholders to the correct positions in each Word template, then upload the edited file as a new template version and activate it.

## Supported placeholders

### Document and customer details
- `{{document_title}}`
- `{{document_type}}`
- `{{issue_date}}`
- `{{customer_name}}`
- `{{project_name}}`
- `{{reference_number}}`
- `{{site_location}}`

### Proposal content (primarily Commercial Offer)
- `{{executive_summary}}`
- `{{understanding_of_requirements}}`
- `{{scope_of_work}}`
- `{{methodology}}`
- `{{execution_plan}}`
- `{{quality_and_safety}}`
- `{{assumptions}}`
- `{{exclusions}}`
- `{{clarifications_required}}`
- `{{commercial_terms}}`
- `{{payment_terms}}`

### Pricing (owner-entered and calculated)
- `{{pricing_currency}}`
- `{{pricing_line_items}}`
- `{{pricing_subtotal}}`
- `{{pricing_vat_percent}}`
- `{{pricing_vat_amount}}`
- `{{pricing_grand_total}}`

### Source and review
- `{{original_request}}`
- `{{additional_instructions}}`
- `{{owner_review_status}}`
- `{{generated_notice}}`

## Template setup

1. Make a backup copy of the current Word template.
2. Open the copy in Microsoft Word.
3. Replace sample customer-specific text with the matching placeholder, keeping the existing table, fonts, colours, header and footer. For example, replace the sample customer name with `{{customer_name}}` and the reference number with `{{reference_number}}`.
4. Put proposal text placeholders in the correct content areas. Use `{{scope_of_work}}` where the scope list should appear, `{{methodology}}` where methodology belongs, and so on.
5. For pricing tables, put the relevant simple pricing placeholders in their intended cells. `{{pricing_line_items}}` is a text summary; it is not yet a repeating Word table row. Do not assume it will automatically create multiple formatted table rows.
6. Save as `.docx`, upload it under the correct template category, and activate the new version.
7. Open a test document and generate a DOCX. Inspect every page before using it externally.

## Important limitations

- The merge engine supports simple scalar placeholders. It does not yet dynamically add or repeat Word table rows, create page sections, or infer where fields should be placed.
- Templates without any `{{...}}` merge fields are rejected instead of silently returning an unchanged sample document.
- PDF output is created only when LibreOffice is installed and available on PATH, or `LIBREOFFICE_PATH` points to its executable. Otherwise SmartDocs still creates the DOCX and reports why PDF was skipped.
- The current pricing engine applies markup to owner-entered unit cost: `selling price = unit cost × (1 + markup / 100)`. This is markup, not gross-margin pricing. It does not supply market rates, labour costs, overheads, or margins automatically. Enter approved ZNS values only.
- Commercial Offers must have an approved owner-reviewed proposal before file generation. Quotation, Receipt, Deal and Contract generation requires a separate confirmation click. Contract drafts still require legal review.
