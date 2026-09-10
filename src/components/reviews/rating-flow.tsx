"use client";

import { useState } from "react";
import { StarIcon } from "lucide-react";
import { accent } from "@/lib/reviews/accent";

type Stage = "rate" | "after" | "feedback" | "done";

const LABELS = ["", "Poor", "Fair", "Okay", "Good", "Excellent"];

export function RatingFlow({
  slug,
  name,
  googleReviewUrl,
  accent: accentKey,
  preview,
  src,
}: {
  slug: string;
  name: string;
  googleReviewUrl: string;
  accent: string;
  preview: boolean;
  src?: string;
}) {
  const a = accent(accentKey);
  const [stage, setStage] = useState<Stage>("rate");
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [message, setMessage] = useState("");
  const [contactName, setContactName] = useState("");
  const [contact, setContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const post = (path: string, body: unknown) =>
    preview
      ? Promise.resolve(new Response(null, { status: 204 }))
      : fetch(`/api/r/${slug}/${path}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...(body as object), src }),
          keepalive: true,
        });

  const choose = (value: number) => {
    setRating(value);
    void post("event", { type: "rating", rating: value });
    setStage(value >= 4 ? "after" : "feedback");
  };

  const openGoogle = () => {
    void post("event", { type: "google_click" });
    window.open(googleReviewUrl, "_blank", "noopener");
    setStage("done");
  };

  const submitFeedback = async () => {
    if (message.trim().length < 3) {
      setError("Tell us a little more so we can put it right.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await post("feedback", { rating, message, name: contactName, contact });
      if (!res.ok && res.status !== 204) throw new Error();
      setStage("done");
    } catch {
      setError("Could not send right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (stage === "rate") {
    const shown = hover || rating;
    return (
      <div className="mt-6 text-center">
        <p className="text-base font-medium text-slate-800">How was your experience today?</p>
        <div className="mt-4 flex justify-center gap-1" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={rating === v}
              aria-label={`${v} star${v === 1 ? "" : "s"} — ${LABELS[v]}`}
              onMouseEnter={() => setHover(v)}
              onMouseLeave={() => setHover(0)}
              onClick={() => choose(v)}
              className="rounded-full p-1.5 transition-transform active:scale-95"
            >
              <StarIcon
                className={`size-11 transition-colors ${
                  v <= shown ? "fill-amber-400 text-amber-400" : "fill-slate-100 text-slate-200"
                }`}
              />
            </button>
          ))}
        </div>
        <p className="mt-2 h-5 text-sm text-slate-500">{shown ? LABELS[shown] : "Tap a star"}</p>
      </div>
    );
  }

  if (stage === "after") {
    return (
      <div className="mt-6 text-center">
        <Stars value={rating} />
        <p className="mt-4 text-base font-medium text-slate-800">Thank you! That made our day.</p>
        <p className="mt-1 text-sm text-slate-500">
          Would you share it on Google? It takes about 30 seconds and helps others find {name}.
        </p>
        <button
          type="button"
          onClick={openGoogle}
          className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl ${a.bg} px-4 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90`}
        >
          <GoogleG />
          Leave a Google review
        </button>
        <button
          type="button"
          onClick={() => setStage("feedback")}
          className="mt-3 text-sm text-slate-500 underline-offset-2 hover:underline"
        >
          Or send us a private note instead
        </button>
      </div>
    );
  }

  if (stage === "feedback") {
    const low = rating <= 3;
    return (
      <div className="mt-6">
        <Stars value={rating} />
        <p className="mt-4 text-center text-base font-medium text-slate-800">
          {low ? "We're sorry we fell short." : "We'd love to hear more."}
        </p>
        <p className="mt-1 text-center text-sm text-slate-500">
          {low
            ? "Tell us what happened. This goes straight to the owner, who will personally follow up."
            : "Your note goes straight to the owner."}
        </p>
        <div className="mt-4 grid gap-2">
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            placeholder={low ? "What went wrong, and what would have made it right?" : "What did you like?"}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Your name (optional)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
            <input
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Phone or email (optional)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
          </div>
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <button
            type="button"
            disabled={submitting}
            onClick={submitFeedback}
            className={`mt-1 rounded-xl ${a.bg} px-4 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60`}
          >
            {submitting ? "Sending…" : "Send to the owner"}
          </button>
          <button
            type="button"
            onClick={openGoogle}
            className="mt-1 text-center text-xs text-slate-400 underline-offset-2 hover:underline"
          >
            Prefer to post a public review on Google?
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6 text-center">
      <div className={`mx-auto flex size-12 items-center justify-center rounded-full ${a.soft} ${a.text}`}>
        <StarIcon className="size-6 fill-current" />
      </div>
      <p className="mt-4 text-base font-medium text-slate-800">Thank you</p>
      <p className="mt-1 text-sm text-slate-500">
        {rating >= 4 ? `We appreciate you taking the time. See you again soon at ${name}.` : "The owner has your message and will be in touch."}
      </p>
      {preview && <p className="mt-4 text-xs text-slate-400">Preview mode — nothing was recorded.</p>}
    </div>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <div className="flex justify-center gap-0.5" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((v) => (
        <StarIcon
          key={v}
          className={`size-6 ${v <= value ? "fill-amber-400 text-amber-400" : "fill-slate-100 text-slate-200"}`}
        />
      ))}
    </div>
  );
}

function GoogleG() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path fill="#fff" d="M21.6 12.2c0-.7-.1-1.3-.2-1.9H12v3.7h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z" opacity=".95" />
      <path fill="#fff" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z" opacity=".8" />
      <path fill="#fff" d="M6.4 13.9A6 6 0 0 1 6.1 12c0-.7.1-1.3.3-1.9V7.5H3.1A10 10 0 0 0 2 12c0 1.6.4 3.1 1.1 4.5l3.3-2.6Z" opacity=".65" />
      <path fill="#fff" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.5l3.3 2.6C7.2 7.8 9.4 6 12 6Z" opacity=".9" />
    </svg>
  );
}
