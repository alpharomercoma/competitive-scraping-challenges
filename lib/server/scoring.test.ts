import { describe, it, expect } from "vitest";
import {
  normalizedSimilarity,
  scoreRecord,
  scoreDataset,
  type FieldSpec,
} from "./scoring";

describe("normalizedSimilarity", () => {
  it("is 1 for identical strings", () => {
    expect(normalizedSimilarity("hello", "hello")).toBe(1);
  });

  it("is ~0.95 for a single substitution in 20 chars", () => {
    const a = "abcdefghijklmnopqrst"; // 20 chars
    const b = "abcdefghijklmnopqrsX"; // one char changed
    expect(normalizedSimilarity(a, b)).toBeCloseTo(0.95, 5);
  });

  it("is low for completely different strings", () => {
    expect(normalizedSimilarity("abcdef", "uvwxyz")).toBeLessThan(0.2);
  });

  it("treats two empty strings as identical", () => {
    expect(normalizedSimilarity("", "")).toBe(1);
  });

  it("ignores case and surrounding whitespace", () => {
    expect(normalizedSimilarity("  Hello ", "hello")).toBe(1);
  });
});

const JOB_FIELDS: FieldSpec[] = [
  { key: "title", type: "fuzzy" },
  { key: "department", type: "exact" },
  { key: "salaryMax", type: "number" },
  { key: "recruiterEmail", type: "fuzzy" },
];

describe("scoreRecord", () => {
  const expected = {
    uuid: "1",
    title: "Senior Synergy Architect",
    department: "Engineering",
    salaryMax: 240000,
    recruiterEmail: "h.recruiter@omnicorp.example",
  };

  it("gives a perfect score for an exact submission", () => {
    const r = scoreRecord(expected, { ...expected }, JOB_FIELDS);
    expect(r.matched).toBe(true);
    expect(r.score).toBe(1);
  });

  it("scores a missing record as zero and unmatched", () => {
    const r = scoreRecord(expected, undefined, JOB_FIELDS);
    expect(r.matched).toBe(false);
    expect(r.score).toBe(0);
  });

  it("gives an exact field zero credit when it is wrong", () => {
    const r = scoreRecord(
      expected,
      { ...expected, department: "Marketing" },
      JOB_FIELDS
    );
    expect(r.fields.department).toBe(0);
    // 3 of 4 equally-weighted fields correct
    expect(r.score).toBeCloseTo(0.75, 5);
  });

  it("gives partial credit for an OCR near-miss above threshold", () => {
    // one transposed char in the email -> high similarity, above 0.85
    const r = scoreRecord(
      expected,
      { ...expected, recruiterEmail: "h.recrutier@omnicorp.example" },
      JOB_FIELDS
    );
    expect(r.fields.recruiterEmail).toBeGreaterThan(0.85);
    expect(r.fields.recruiterEmail).toBeLessThan(1);
  });

  it("gives zero credit for a fuzzy field below threshold", () => {
    const r = scoreRecord(
      expected,
      { ...expected, recruiterEmail: "totally-wrong@example.com" },
      JOB_FIELDS
    );
    expect(r.fields.recruiterEmail).toBe(0);
  });

  it("matches numbers regardless of formatting", () => {
    const r = scoreRecord(
      expected,
      { ...expected, salaryMax: "$240,000" },
      JOB_FIELDS
    );
    expect(r.fields.salaryMax).toBe(1);
  });
});

describe("dot-path fields (nested data)", () => {
  const NESTED: FieldSpec[] = [
    { key: "designation", type: "exact" },
    { key: "containment.cellType", type: "exact" },
    { key: "containment.protocol", type: "fuzzy" },
  ];
  const expected = {
    uuid: "x",
    designation: "SP-001",
    containment: { cellType: "Faraday", protocol: "Cold storage, sealed" },
  };

  it("scores nested fields via dot-paths", () => {
    const r = scoreRecord(expected, JSON.parse(JSON.stringify(expected)), NESTED);
    expect(r.score).toBe(1);
  });

  it("gives zero for a missing nested branch", () => {
    const r = scoreRecord(expected, { uuid: "x", designation: "SP-001" }, NESTED);
    expect(r.fields["containment.cellType"]).toBe(0);
    expect(r.score).toBeCloseTo(1 / 3, 5);
  });
});

describe("sparse / empty fields", () => {
  const FIELDS: FieldSpec[] = [
    { key: "title", type: "fuzzy" },
    { key: "salaryMax", type: "number" },
  ];
  it("an empty ground-truth field is matched by an empty/absent submission", () => {
    const expected = { uuid: "1", title: "Analyst", salaryMax: "" };
    expect(scoreRecord(expected, { title: "Analyst", salaryMax: "" }, FIELDS).score).toBe(1);
    expect(scoreRecord(expected, { title: "Analyst" }, FIELDS).score).toBe(1); // absent == empty
  });
  it("over-reporting a value for an empty field scores 0 for that field", () => {
    const expected = { uuid: "1", title: "Analyst", salaryMax: "" };
    const r = scoreRecord(expected, { title: "Analyst", salaryMax: 240000 }, FIELDS);
    expect(r.fields.salaryMax).toBe(0);
    expect(r.score).toBeCloseTo(0.5, 5);
  });
});

describe("scoreDataset", () => {
  const expected = [
    { uuid: "a", title: "Alpha", department: "Eng", salaryMax: 100, recruiterEmail: "a@x.com" },
    { uuid: "b", title: "Beta", department: "Eng", salaryMax: 200, recruiterEmail: "b@x.com" },
  ];

  it("is fully complete when every record matches exactly", () => {
    const d = scoreDataset(expected, [...expected], "uuid", JOB_FIELDS);
    expect(d.completeness).toBe(1);
    expect(d.matchedRecords).toBe(2);
    expect(d.expectedRecords).toBe(2);
  });

  it("is half complete when one of two records is missing", () => {
    const d = scoreDataset(expected, [expected[0]], "uuid", JOB_FIELDS);
    expect(d.completeness).toBe(0.5);
    expect(d.matchedRecords).toBe(1);
  });

  it("ignores extra junk records the participant invents", () => {
    const d = scoreDataset(
      expected,
      [...expected, { uuid: "zzz", title: "Fake", department: "Eng", salaryMax: 1, recruiterEmail: "z@x.com" }],
      "uuid",
      JOB_FIELDS
    );
    expect(d.completeness).toBe(1);
    expect(d.matchedRecords).toBe(2);
  });

  it("matches records by id regardless of submission order", () => {
    const d = scoreDataset(expected, [expected[1], expected[0]], "uuid", JOB_FIELDS);
    expect(d.completeness).toBe(1);
  });

  it("reports accuracy over matched fuzzy fields", () => {
    const d = scoreDataset(expected, [...expected], "uuid", JOB_FIELDS);
    expect(d.accuracy).toBe(1);
  });
});
