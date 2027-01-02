"use client";

import { useCallback, useState } from "react";
import StoreHeader from "@/components/StoreHeader";

type Review = {
  id: string;
  product_id: string;
  reviewer_name: string;
  reviewer_email: string;
  rating: number;
  review_title: string | null;
  comment: string;
  order_reference: string | null;
  publish_permission: number;
  verified_purchase: number;
  status: string;
  created_at: string;
};

const productNames: Record<string, string> = {
  "blazer-001": "The Évrand Blazer",
  "trouser-001": "The Straight Trouser",
  "suit-001": "The Signature Suit",
};

export default function ReviewAdminPage() {
  const [token, setToken] = useState("");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [status, setStatus] = useState("pending");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const loadReviews = useCallback(async () => {
    if (token.length < 32) { setMessage("Enter the private admin token configured in Cloudflare."); return; }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/reviews?status=" + status, {
        headers: { "x-admin-review-token": token },
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load reviews.");
      setReviews(data.reviews || []);
      setMessage((data.reviews || []).length ? "" : "No reviews in this queue.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Something went wrong."); }
    finally { setBusy(false); }
  }, [token, status]);

  async function moderate(review: Review, nextStatus: "approved" | "rejected", verifiedPurchase = false) {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/reviews", {
        method: "PATCH",
        headers: { "content-type": "application/json", "x-admin-review-token": token },
        body: JSON.stringify({ id: review.id, status: nextStatus, verifiedPurchase }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update review.");
      await loadReviews();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Something went wrong."); setBusy(false); }
  }

  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <StoreHeader />
      <div className="mx-auto max-w-4xl px-6 py-14">
        <p className="text-[9px] tracking-[0.25em] text-[#A58A62]">PRIVATE ADMINISTRATION</p>
        <h1 className="mt-3 font-serif text-4xl">Customer reviews</h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#22221F]/70">Review each submission before publication. Check any order reference against your order records yourself. Only mark a purchase verified after that check.</p>
        <div className="mt-8 grid gap-3 border-y border-[#C4AD89] py-6 sm:grid-cols-[1fr_auto_auto]">
          <label className="text-xs">Private admin token
            <input type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent px-1 py-3 text-sm outline-none" placeholder="Paste Cloudflare ADMIN_REVIEW_TOKEN" />
          </label>
          <label className="text-xs">Queue
            <select value={status} onChange={e => setStatus(e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent px-1 py-3 text-sm"><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select>
          </label>
          <button type="button" onClick={loadReviews} disabled={busy} className="self-end bg-[#22221F] px-6 py-3 text-[9px] tracking-[0.18em] text-[#F3EFE7] disabled:opacity-50">{busy ? "LOADING…" : "LOAD REVIEWS"}</button>
        </div>
        {message && <p role="status" className="mt-5 text-sm">{message}</p>}
        <div className="mt-8 grid gap-5">
          {reviews.map(review => (
            <article key={review.id} className="border border-[#C4AD89] p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-[9px] tracking-[0.18em] text-[#A58A62]">{productNames[review.product_id] || review.product_id}</p><h2 className="mt-2 font-serif text-2xl">{review.review_title || "Customer review"}</h2></div>
                <p className="text-sm" aria-label={review.rating + " out of 5 stars"}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</p>
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-7">{review.comment}</p>
              <dl className="mt-5 grid gap-2 border-t border-[#C4AD89]/60 pt-4 text-xs sm:grid-cols-2">
                <div><dt className="text-[#7C705F]">Reviewer</dt><dd>{review.reviewer_name} · {review.reviewer_email}</dd></div>
                <div><dt className="text-[#7C705F]">Submitted</dt><dd>{new Date(review.created_at).toLocaleString()}</dd></div>
                <div><dt className="text-[#7C705F]">Order reference</dt><dd>{review.order_reference || "Not supplied"}</dd></div>
                <div><dt className="text-[#7C705F]">Publication consent</dt><dd>{review.publish_permission ? "Given" : "Not given"}</dd></div>
              </dl>
              {status === "pending" && <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" disabled={busy} onClick={() => moderate(review, "approved", false)} className="bg-[#22221F] px-5 py-3 text-[9px] tracking-[0.16em] text-white disabled:opacity-50">APPROVE</button>
                <button type="button" disabled={busy || !review.order_reference} title={!review.order_reference ? "An order reference is required" : "Only use after checking the order record"} onClick={() => moderate(review, "approved", true)} className="border border-[#22221F] px-5 py-3 text-[9px] tracking-[0.16em] disabled:opacity-50">VERIFY PURCHASE &amp; APPROVE</button>
                <button type="button" disabled={busy} onClick={() => moderate(review, "rejected", false)} className="border border-[#9B4B42] px-5 py-3 text-[9px] tracking-[0.16em] text-[#8A3028] disabled:opacity-50">REJECT</button>
              </div>}
              {review.verified_purchase === 1 && <p className="mt-4 text-xs">Verified purchase</p>}
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
