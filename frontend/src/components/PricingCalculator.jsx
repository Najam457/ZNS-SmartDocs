import { useState } from "react";
import {
  calculateDocumentPricing,
  approveDocumentPricing
} from "../services/documentService";

const money = value =>
  new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: "AED"
  }).format(Number(value || 0));

export default function PricingCalculator({
  documentId,
  initialPricing,
  onCalculated
}) {
  const [pricing, setPricing] = useState(initialPricing || null);
  const [loading, setLoading] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const updateItem = (index, field, value) => {
    setPricing(previous => {
      if (!previous) return previous;

      const items = previous.items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      );

      return {
        ...previous,
        items,
        approvalStatus: "pending"
      };
    });
  };

  const calculate = async () => {
    try {
      setLoading(true);
      setError("");
      setMessage("");

      const result = await calculateDocumentPricing({ documentId });
      setPricing(result.pricing);
      onCalculated?.(result.pricing);
      setMessage("Market recommendation generated. Review each rate and source.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to generate market pricing."
      );
    } finally {
      setLoading(false);
    }
  };

  const approve = async () => {
    try {
      setApproving(true);
      setError("");
      setMessage("");

      const result = await approveDocumentPricing(documentId, {
        items: pricing.items,
        vatPercent: pricing.vatPercent
      });
      setPricing(result.pricing);
      onCalculated?.(result.pricing);
      setMessage("Pricing approved. You can now generate the final commercial offer.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to approve pricing."
      );
    } finally {
      setApproving(false);
    }
  };

  return (
    <section className="history-content-section pricing-calculator">
      <h3>UAE Market Pricing & Recommendation</h3>

      <p>
        The system researches UAE market information and recommends
        competitive selling rates. Review the assumptions and references
        before approving any price.
      </p>

      <button
        type="button"
        className="primary-button"
        onClick={calculate}
        disabled={loading || approving}
      >
        {loading ? "Researching UAE market rates..." : "Generate Market Pricing"}
      </button>

      {error && <p className="error-message">{error}</p>}
      {message && <p className="success-message">{message}</p>}

      {pricing && (
        <>
          <div className="pricing-result">
            <h4>Market recommendation</h4>
            <p>{pricing.summary}</p>

            <p>
              <strong>Subtotal:</strong> {money(pricing.subtotal)}
            </p>
            <p>
              <strong>VAT ({pricing.vatPercent}%):</strong>{" "}
              {money(pricing.vatAmount)}
            </p>
            <p>
              <strong>Grand total:</strong> {money(pricing.grandTotal)}
            </p>

            <p>
              <strong>Approval:</strong>{" "}
              {pricing.approvalStatus === "approved"
                ? "Approved"
                : "Pending owner review"}
            </p>
          </div>

          <h4>Recommended line items</h4>

          {pricing.items?.map((item, index) => (
            <div className="pricing-line" key={index}>
              <label>
                Description
                <input
                  value={item.description}
                  onChange={e =>
                    updateItem(index, "description", e.target.value)
                  }
                />
              </label>

              <label>
                Quantity
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={item.quantity}
                  onChange={e =>
                    updateItem(index, "quantity", e.target.value)
                  }
                />
              </label>

              <label>
                Unit
                <input
                  value={item.unit || ""}
                  onChange={e =>
                    updateItem(index, "unit", e.target.value)
                  }
                />
              </label>

              <label>
                Recommended selling rate (AED)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={item.unitSellingPrice}
                  onChange={e =>
                    updateItem(index, "unitSellingPrice", e.target.value)
                  }
                />
              </label>

              <p>
                Market range:{" "}
                {item.marketLow == null || item.marketHigh == null
                  ? "Not established"
                  : `${money(item.marketLow)} – ${money(item.marketHigh)}`}
              </p>

              <p>
                Confidence: {item.confidence || "low"}
              </p>

              <p>{item.reasoning}</p>
            </div>
          ))}

          <h4>Research assumptions</h4>
          <ul>
            {(pricing.assumptions || []).map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>

          <h4>Exclusions</h4>
          <ul>
            {(pricing.exclusions || []).map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>

          {(pricing.warnings || []).length > 0 && (
            <>
              <h4>Warnings and items to verify</h4>
              <ul>
                {pricing.warnings.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </>
          )}

          <h4>Market research references</h4>
          <ol>
            {(pricing.sources || []).map(source => (
              <li key={source.number}>
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.title}
                </a>
                {source.publishedDate && (
                  <small> — {source.publishedDate}</small>
                )}
              </li>
            ))}
          </ol>

          <button
            type="button"
            className="primary-button"
            onClick={approve}
            disabled={
              approving ||
              loading ||
              pricing.approvalStatus === "approved" ||
              !pricing.items?.length
            }
          >
            {approving
              ? "Approving..."
              : pricing.approvalStatus === "approved"
                ? "Pricing Approved"
                : "Approve Final Pricing"}
          </button>

          <small>
            Editing a rate requires a new approval. Verify market evidence,
            supplier costs and applicable VAT treatment before issuing.
          </small>
        </>
      )}
    </section>
  );
}
