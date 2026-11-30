# TapReview Compliance & Analytics Guide

## Anti-Review-Gating Policy Guardrails

Google Business Profile policies prohibit selectively soliciting only positive reviews or blocking dissatisfied customers from leaving public reviews.

TapReview enforces compliance in two ways:
1. **UI Design:** The Google review link remains visible on every rating screen, including 1–3 star private feedback flows.
2. **Automated Copy Auditor (`auditReviewGatingCompliance`):** Rejects campaign taglines or prompts that prohibit negative public reviews or offer incentives exclusively for 5-star ratings.

## Fleet Analytics & Feedback Triage

- **Wilson Lower-Bound Ranking (`wilsonLowerBound`):** Ranks locations fairly across high-volume and low-volume storefronts using a 95% confidence interval on 4–5 star ratings.
- **Anomaly Detection (`detectRatingAnomaly`):** Compares the trailing 7-day average against the prior 23-day baseline and raises `watch` (-0.4★) or `alert` (-0.8★) flags.
- **Automated Inbox Triage (`triageFeedbackInbox`):** Tags feedback (`wait_time`, `staff`, `pricing`, `quality`, `cleanliness`, `billing`), classifies urgency (`critical` 2h SLA, `high` 12h SLA, `normal` 48h SLA), and drafts owner replies.
- **Staff Attribution (`buildAttributionLeaderboard`):** Tracks `?src=staff_<name>` and `?src=qr|sms|email|receipt` tags to measure scan-to-Google conversion per channel or team member.
