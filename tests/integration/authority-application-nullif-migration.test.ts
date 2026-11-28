import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261129020000_fix_authority_application_review_nullif.sql"),
  "utf8",
);
const functionMatch = migration.match(
  /create or replace function public\.review_authority_application\([\s\S]*?\n\$\$;/i,
);
if (!functionMatch) {
  throw new Error("Review Authority application function definition is missing from the corrective migration.");
}

const reviewFunction = functionMatch[0];
const nullIfExpression = /review_notes\s*=\s*NULLIF\(pg_catalog\.btrim\(p_review_notes\), ''\)/i;

describe("Authority application review NULLIF migration", () => {
  it("uses unqualified NULLIF in both review branches", () => {
    expect(migration).not.toMatch(/pg_catalog\.nullif/i);
    expect(migration.match(/NULLIF\(pg_catalog\.btrim\(p_review_notes\), ''\)/gi)).toHaveLength(2);

    const approvalBranch = reviewFunction.match(
      /if p_decision = 'APPROVED' then([\s\S]*?)\n  else/i,
    )?.[1];
    const nonApprovalBranch = reviewFunction.match(/\n  else([\s\S]*?)\n  end if;/i)?.[1];

    expect(approvalBranch).toMatch(nullIfExpression);
    expect(nonApprovalBranch).toMatch(nullIfExpression);
  });
});
