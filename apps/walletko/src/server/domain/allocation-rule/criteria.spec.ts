import { Criteria } from "src/server/domain/allocation-rule/criteria";
import { Id } from "src/server/domain/shared/value-object/id";

const criteria = (nameContains: string | null, tagIds: Id[] = []) =>
  new Criteria({ nameContains, tagIds });

const income = (name: string, tagIds: Id[] = []) => ({ name, tagIds });

describe("criteria", () => {
  describe("when empty", () => {
    it("matches every income", () => {
      expect(criteria(null).matches(income("Anything"))).toBe(true);
    });

    it("treats a blank name as no name", () => {
      const blank = criteria("   ");

      expect(blank.isEmpty).toBe(true);
      expect(blank.nameContains).toBeNull();
    });
  });

  describe("with a name", () => {
    it("matches incomes whose name contains it", () => {
      expect(criteria("salary").matches(income("March salary"))).toBe(true);
      expect(criteria("salary").matches(income("Freelance"))).toBe(false);
    });

    it("trims the name", () => {
      expect(criteria("  salary ").nameContains).toBe("salary");
    });

    it("ignores case and accents", () => {
      expect(criteria("Prime d'ete").matches(income("PRIME D'ÉTÉ 2026"))).toBe(
        true,
      );
      expect(criteria("été").matches(income("Bonus ete"))).toBe(true);
    });

    it("matches the exact phrase only", () => {
      expect(criteria("march salary").matches(income("salary march"))).toBe(
        false,
      );
    });
  });

  describe("with tags", () => {
    it("matches incomes having any of the tags", () => {
      const rent = Id.generate();
      const bonus = Id.generate();
      const other = Id.generate();
      const tagged = criteria(null, [rent, bonus]);

      expect(tagged.matches(income("x", [other, bonus]))).toBe(true);
      expect(tagged.matches(income("x", [other]))).toBe(false);
      expect(tagged.matches(income("x"))).toBe(false);
    });
  });

  describe("with a name and tags", () => {
    it("matches only incomes satisfying both", () => {
      const bonus = Id.generate();
      const both = criteria("salary", [bonus]);

      expect(both.matches(income("Salary", [bonus]))).toBe(true);
      expect(both.matches(income("Salary"))).toBe(false);
      expect(both.matches(income("Gift", [bonus]))).toBe(false);
    });
  });

  describe("withoutTag", () => {
    it("drops the tag and keeps the rest", () => {
      const removed = Id.generate();
      const kept = Id.generate();

      const result = criteria("salary", [removed, kept]).withoutTag(removed);

      expect(result.nameContains).toBe("salary");
      expect(result.tagIds.map((id) => id.value)).toEqual([kept.value]);
    });

    it("becomes empty when the tag was all it had", () => {
      const removed = Id.generate();

      expect(criteria(null, [removed]).withoutTag(removed).isEmpty).toBe(true);
    });
  });

  it("keeps each tag once", () => {
    const tag = Id.generate();

    expect(criteria(null, [tag, new Id(tag.value)]).tagIds).toHaveLength(1);
  });
});
