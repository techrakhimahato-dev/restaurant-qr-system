"use client";

import QRCode from "qrcode";
import Image from "next/image";
import { useState } from "react";

type GeneratedCode = { tableId: string; url: string; image: string };

export default function TableQrGenerator() {
  const [tableIdsText, setTableIdsText] = useState("1");
  const [siteUrl, setSiteUrl] = useState("");
  const [codes, setCodes] = useState<GeneratedCode[]>([]);
  const [error, setError] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  async function generateCodes() {
    const tableIds = [...new Set(tableIdsText.split(/[\s,]+/).map((id) => id.trim()).filter(Boolean))];
    const invalidId = tableIds.find((id) => !/^[A-Za-z0-9_-]{1,64}$/.test(id));

    if (tableIds.length === 0) {
      setError("Enter at least one table ID.");
      setCodes([]);
      return;
    }
    if (invalidId) {
      setError(`“${invalidId}” is not a valid table ID. Use letters, numbers, hyphens, or underscores.`);
      setCodes([]);
      return;
    }

    setError("");
    setIsGenerating(true);
    try {
      const baseUrl = new URL(siteUrl.trim() || window.location.origin);
      if (baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") {
        throw new Error("Use a website address that begins with http:// or https://");
      }
      const generated = await Promise.all(tableIds.map(async (tableId) => {
        const url = new URL(`/table/${encodeURIComponent(tableId)}`, baseUrl.origin).toString();
        const image = await QRCode.toDataURL(url, { width: 320, margin: 2, errorCorrectionLevel: "H" });
        return { tableId, url, image };
      }));
      setCodes(generated);
    } catch {
      setError("Could not generate the QR codes. Check the website address and try again.");
      setCodes([]);
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <section className="staff-qr-workspace" aria-label="Generate table QR codes">
      <div className="staff-qr-controls">
        <label htmlFor="site-url">Customer website address</label>
        <p>Use the deployed website address, or your computer’s network address when testing with a phone. Leave blank to use this page’s current address.</p>
        <input
          id="site-url"
          type="url"
          value={siteUrl}
          onChange={(event) => setSiteUrl(event.target.value)}
          placeholder="https://your-restaurant.example"
          autoComplete="url"
        />
        <label htmlFor="table-ids">Table IDs</label>
        <p>Enter IDs that already exist as active tables in the backend. Separate them with commas, spaces, or new lines.</p>
        <textarea
          id="table-ids"
          rows={4}
          value={tableIdsText}
          onChange={(event) => setTableIdsText(event.target.value)}
          placeholder={"1\n2\n3"}
          spellCheck={false}
        />
        <div className="staff-qr-actions">
          <button className="staff-primary-action" type="button" onClick={generateCodes} disabled={isGenerating}>
            {isGenerating ? "Generating…" : "Generate QR codes"}
          </button>
          {codes.length > 0 && <button className="staff-secondary-action" type="button" onClick={() => window.print()}>Print codes</button>}
        </div>
        {error && <p className="staff-error" role="alert">{error}</p>}
      </div>

      {codes.length > 0 && (
        <div className="staff-qr-grid">
          {codes.map(({ tableId, url, image }) => (
            <article className="staff-qr-card" key={tableId}>
              <p className="staff-kicker">HIMALAYAN RESTAURANT</p>
              <h2>Table {tableId}</h2>
              <Image src={image} alt={`QR code for Table ${tableId}`} width={240} height={240} unoptimized />
              <a className="staff-qr-url" href={url}>{url}</a>
              <a className="staff-secondary-action staff-qr-download" href={image} download={`table-${tableId}-qr.png`}>Download PNG</a>
            </article>
          ))}
        </div>
      )}
      <p className="staff-qr-note">A QR code only contains a table link. A customer must be at a table that exists and is active for ordering to work.</p>
    </section>
  );
}
