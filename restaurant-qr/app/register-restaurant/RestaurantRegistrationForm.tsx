"use client";

import { useState } from "react";
import { restaurantThemes } from "@/app/lib/restaurantThemes";

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
}

export default function RestaurantRegistrationForm() {
  const [restaurantName, setRestaurantName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [tagline, setTagline] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [theme, setTheme] = useState("himalayan");
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [submittedSlug, setSubmittedSlug] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setFeedback(null);
    try {
      const response = await fetch("/api/platform/applications", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantName, slug, ownerName, ownerEmail, tagline, logoUrl, theme }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not submit your request.");
      setSubmittedSlug(slug);
      setFeedback({ kind: "success", text: `${data.message} Your requested address is ${slug}.` });
    } catch (error) {
      setFeedback({ kind: "error", text: error instanceof Error ? error.message : "Could not submit your request." });
    } finally { setBusy(false); }
  }

  return <form className="platform-form-card" onSubmit={submit}>
    <p className="platform-eyebrow">RESTAURANT DETAILS</p><h2>Start with the basics</h2>
    {feedback && <p className={`platform-feedback ${feedback.kind}`} role={feedback.kind === "error" ? "alert" : "status"}>{feedback.text}</p>}
    {submittedSlug && feedback?.kind === "success" && <p className="platform-form-note">Once the platform owner confirms approval, <a href={`/r/${encodeURIComponent(submittedSlug)}/login`}>sign in here</a> with the owner Google account.</p>}
    <label>Restaurant name<input required minLength={2} maxLength={120} value={restaurantName} onChange={(event) => { setRestaurantName(event.target.value); if (!slugEdited) setSlug(slugify(event.target.value)); }} placeholder="e.g. Mountain Table" /></label>
    <label>Restaurant web address<span className="platform-slug-input"><i>orders.example.com/r/</i><input required value={slug} onChange={(event) => { setSlugEdited(true); setSlug(slugify(event.target.value)); }} minLength={2} maxLength={48} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="mountain-table" /></span></label>
    <label>Owner or manager name<input required minLength={2} maxLength={80} value={ownerName} onChange={(event) => setOwnerName(event.target.value)} autoComplete="name" placeholder="Your full name" /></label>
    <label>Owner Google account email<input required type="email" value={ownerEmail} onChange={(event) => setOwnerEmail(event.target.value)} autoComplete="email" placeholder="owner@example.com" /></label>
    <label>Short introduction <span className="platform-optional">Optional</span><input maxLength={240} value={tagline} onChange={(event) => setTagline(event.target.value)} placeholder="Freshly prepared. Traditionally inspired." /></label>
    <label>Restaurant logo image URL <span className="platform-optional">Optional · public HTTPS image</span><input type="url" maxLength={2048} value={logoUrl} onChange={(event) => setLogoUrl(event.target.value)} placeholder="https://example.com/your-logo.png" /></label>
    <fieldset className="platform-theme-picker"><legend>Requested restaurant theme</legend><p>The platform operator applies this theme once during workspace setup.</p><div>{restaurantThemes.map((option) => <label className={theme === option.id ? "platform-theme-choice selected" : "platform-theme-choice"} key={option.id}><input type="radio" name="theme" value={option.id} checked={theme === option.id} onChange={() => setTheme(option.id)} /><span className="platform-theme-swatches" aria-hidden="true">{option.colors.map((color) => <i key={color} style={{ backgroundColor: color }} />)}</span><strong>{option.name}</strong><small>{option.detail}</small></label>)}</div></fieldset>
    <p className="platform-form-note">The platform operator confirms your restaurant name, logo, and theme during setup. These identity settings are locked after approval. Your restaurant administrator can manage menu categories and dishes.</p>
    <p className="platform-form-note">After approval, this email becomes the restaurant administrator. You’ll activate access by signing in with this Google account.</p>
    <button className="platform-primary-button" type="submit" disabled={busy}>{busy ? "Submitting request…" : "Submit for review"}<span aria-hidden="true">→</span></button>
  </form>;
}
