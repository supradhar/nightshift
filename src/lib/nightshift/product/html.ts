const MARKER = "data-nightshift-product";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Rewrites engineer HTML so waitlist and checkout post to this server, not a dead mailto. */
export function wireLandingHtml(
  html: string,
  opts: {
    slug: string;
    companyName: string;
    underConstruction?: boolean;
    brand?: { primary: string };
  },
): string {
  let out = html.trim();
  out = out.replace(new RegExp(`<!--${MARKER}-->[\\s\\S]*?<!--/${MARKER}-->`, "g"), "");
  const waitlist = `/api/c/${encodeURIComponent(opts.slug)}/waitlist`;
  const checkout = `/c/${encodeURIComponent(opts.slug)}/checkout`;
  const app = `/c/${encodeURIComponent(opts.slug)}/app`;
  const brand = opts.brand?.primary ?? "#4f46e5";
  out = out.replace(/href="mailto:[^"]+"/gi, `href="${checkout}"`);
  out = out.replace(/href='#pricing'|href="#pricing"/g, `href="${checkout}"`);
  out = out.replace(/href='#app'|href="#app"/g, `href="${app}"`);

  const banner = opts.underConstruction
    ? `<div style="background:#0f172a;color:#fff;font:600 13px/1.4 ui-sans-serif,system-ui,sans-serif;padding:10px 16px;text-align:center">This product is live for waitlist and checkout while the Engineer finishes the public site.</div>`
    : "";

  const widget = `<!--${MARKER}-->
${banner}
<section id="join" style="font-family:ui-sans-serif,system-ui,sans-serif;max-width:520px;margin:48px auto;padding:0 20px 56px">
  <h2 style="font-size:28px;letter-spacing:-.02em;margin:0 0 8px">Join the first group</h2>
  <p style="color:#475569;margin:0 0 16px">Leave your email. ${esc(opts.companyName)} will follow up. No card required to join the waitlist.</p>
  <form action="${waitlist}" method="post" style="display:grid;gap:10px">
    <input type="hidden" name="source" value="landing">
    <label style="display:grid;gap:4px;font-size:14px">Name
      <input name="name" autocomplete="name" style="padding:12px 14px;border:1px solid #e2e8f0;border-radius:12px;font:inherit">
    </label>
    <label style="display:grid;gap:4px;font-size:14px">Email
      <input name="email" type="email" required autocomplete="email" style="padding:12px 14px;border:1px solid #e2e8f0;border-radius:12px;font:inherit">
    </label>
    <button type="submit" style="padding:12px 18px;border:0;border-radius:12px;background:${brand};color:#fff;font:600 15px/1.2 inherit;cursor:pointer">Join waitlist</button>
  </form>
  <p style="margin:14px 0 0;font-size:14px"><a href="${app}" style="color:${brand};font-weight:600">Open the product →</a> · <a href="${checkout}" style="color:${brand};font-weight:600">Start a paid plan →</a></p>
</section>
<!--/${MARKER}-->`;

  if (/<\/body>/i.test(out)) out = out.replace(/<\/body>/i, `${widget}</body>`);
  else out += widget;
  return out;
}

export const PRODUCT_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; font-src https: data:; form-action 'self'; connect-src 'none'; base-uri 'none'";
