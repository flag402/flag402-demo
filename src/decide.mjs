/**
 * Example decision policy.
 * This is NOT a Flag402 recommendation or guarantee. Builders should
 * choose their own rule, including how they treat "warn".
 *
 * This demo stops at the decision. It does not pay the seller.
 */

export function decideFromReport(report) {
  if (!report || typeof report !== "object") {
    return {
      paySeller: false,
      reason: "missing preflight report",
      verdict: null,
    };
  }
  const verdict = report.verdict;
  if (verdict === "fail") {
    return { paySeller: false, reason: "skip seller (verdict is fail)", verdict };
  }
  if (verdict === "warn") {
    return { paySeller: false, reason: "review before paying (verdict is warn)", verdict };
  }
  if (verdict === "pass") {
    return {
      paySeller: true,
      reason: "preflight verdict is pass; this demo still does not pay the seller",
      verdict,
    };
  }
  return {
    paySeller: false,
    reason: `unknown verdict ${String(verdict)}; refusing to pay`,
    verdict,
  };
}
