import type { AllocationPipe } from "src/server/domain/allocation-rule/allocation-pipe";
import {
  makeAllocationPipe,
  makeAllocationRule,
} from "src/server/domain/allocation-rule/allocation-rule.factory";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import { Id } from "src/server/domain/shared/value-object/id";
import { makeTag } from "src/server/domain/tag/tag.factory";

const ruleIds = (pipe: AllocationPipe) =>
  pipe.data.rules.map((r) => r.data.id.value);

describe("allocation rule", () => {
  it("throws when it has no pour", () => {
    expect(() => makeAllocationRule({ kind: "fixed", pours: [] })).toThrow(
      "An allocation rule needs at least one pour",
    );
  });

  it("throws when a pot appears twice", () => {
    const pot = makePot({});

    expect(() =>
      makeAllocationRule({
        kind: "fixed",
        pours: [
          [pot, 1000],
          [pot, 2000],
        ],
      }),
    ).toThrow("A pot appears at most once in an allocation rule");
  });

  it("throws when its percentages total more than 100", () => {
    expect(() =>
      makeAllocationRule({
        kind: "percentage",
        pours: [
          [makePot({}), 60],
          [makePot({}), 41],
        ],
      }),
    ).toThrow("Percentage pours cannot total more than 100");
  });
});

describe("allocation pipe", () => {
  describe("addRule", () => {
    it("appends the rule at the end of the pipe", () => {
      const pot = makePot({});
      const first = makeAllocationRule({ kind: "fixed", pours: [[pot, 1000]] });
      const pipe = makeAllocationPipe([
        { id: first.data.id, kind: "fixed", pours: [[pot, 1000]] },
      ]);
      const added = makeAllocationRule({
        kind: "percentage",
        pours: [[pot, 50]],
      });

      pipe.addRule(added, [pot], []);

      expect(ruleIds(pipe)).toEqual([first.data.id.value, added.data.id.value]);
    });

    it("throws when a pour goes to a pot that is not active", () => {
      const pipe = makeAllocationPipe([]);
      const archived = makePot({});

      expect(() =>
        pipe.addRule(
          makeAllocationRule({ kind: "fixed", pours: [[archived, 1000]] }),
          [makePot({})],
          [],
        ),
      ).toThrow("Pot not found");
    });

    it("throws when its criteria use a tag the user does not own", () => {
      const pipe = makeAllocationPipe([]);
      const pot = makePot({});

      expect(() =>
        pipe.addRule(
          makeAllocationRule({
            kind: "fixed",
            pours: [[pot, 1000]],
            criteria: { tags: [makeTag()] },
          }),
          [pot],
          [makeTag()],
        ),
      ).toThrow("Tag not found");
    });
  });

  describe("replaceRule", () => {
    it("replaces the rule with the same id, keeping its place", () => {
      const pot = makePot({});
      const other = makePot({});
      const id = Id.generate();
      const pipe = makeAllocationPipe([
        { id, kind: "fixed", pours: [[pot, 1000]] },
        { kind: "fixed", pours: [[pot, 2000]] },
      ]);

      pipe.replaceRule(
        makeAllocationRule({ id, kind: "percentage", pours: [[other, 40]] }),
        [pot, other],
        [],
      );

      const [replaced] = pipe.data.rules;
      expect(replaced.data.id.value).toBe(id.value);
      expect(replaced.data.kind).toBe("percentage");
      expect(replaced.usesPot(other.data.id)).toBe(true);
      expect(pipe.data.rules).toHaveLength(2);
    });

    it("throws when the rule is not found", () => {
      const pot = makePot({});
      const pipe = makeAllocationPipe([]);

      expect(() =>
        pipe.replaceRule(
          makeAllocationRule({ kind: "fixed", pours: [[pot, 1000]] }),
          [pot],
          [],
        ),
      ).toThrow("Allocation rule not found");
    });
  });

  describe("deleteRule", () => {
    it("removes the rule from the pipe", () => {
      const pot = makePot({});
      const kept = Id.generate();
      const deleted = Id.generate();
      const pipe = makeAllocationPipe([
        { id: kept, kind: "fixed", pours: [[pot, 1000]] },
        { id: deleted, kind: "fixed", pours: [[pot, 2000]] },
      ]);

      pipe.deleteRule(deleted);

      expect(ruleIds(pipe)).toEqual([kept.value]);
    });

    it("throws when the rule is not found", () => {
      const pipe = makeAllocationPipe([]);

      expect(() => pipe.deleteRule(Id.generate())).toThrow(
        "Allocation rule not found",
      );
    });
  });

  describe("reorder", () => {
    it("puts the rules in the given order", () => {
      const pot = makePot({});
      const a = Id.generate();
      const b = Id.generate();
      const c = Id.generate();
      const pipe = makeAllocationPipe([
        { id: a, kind: "fixed", pours: [[pot, 1000]] },
        { id: b, kind: "fixed", pours: [[pot, 2000]] },
        { id: c, kind: "fixed", pours: [[pot, 3000]] },
      ]);

      pipe.reorder([c, a, b]);

      expect(ruleIds(pipe)).toEqual([c.value, a.value, b.value]);
    });

    it("throws when the order does not list every rule exactly once", () => {
      const pot = makePot({});
      const a = Id.generate();
      const b = Id.generate();
      const pipe = makeAllocationPipe([
        { id: a, kind: "fixed", pours: [[pot, 1000]] },
        { id: b, kind: "fixed", pours: [[pot, 2000]] },
      ]);

      expect(() => pipe.reorder([a, a])).toThrow(
        "The order must list every allocation rule once",
      );
    });
  });

  describe("removePot", () => {
    it("drops the pot's pours and deletes the rules left with no pour", () => {
      const removed = makePot({});
      const kept = makePot({});
      const shared = Id.generate();
      const emptied = Id.generate();
      const pipe = makeAllocationPipe([
        {
          id: shared,
          kind: "percentage",
          pours: [
            [removed, 30],
            [kept, 20],
          ],
        },
        { id: emptied, kind: "fixed", pours: [[removed, 10000]] },
      ]);

      pipe.removePot(removed.data.id);

      expect(ruleIds(pipe)).toEqual([shared.value]);
      const [rule] = pipe.data.rules;
      expect(rule.usesPot(removed.data.id)).toBe(false);
      expect(rule.usesPot(kept.data.id)).toBe(true);
    });
  });

  describe("removeTag", () => {
    it("drops the tag from the criteria and deletes the rules left matching every income", () => {
      const pot = makePot({});
      const removed = makeTag({ name: "removed" });
      const kept = makeTag({ name: "kept" });
      const narrowed = Id.generate();
      const named = Id.generate();
      const emptied = Id.generate();
      const untouched = Id.generate();
      const pipe = makeAllocationPipe([
        {
          id: narrowed,
          kind: "fixed",
          pours: [[pot, 1000]],
          criteria: { tags: [removed, kept] },
        },
        {
          id: named,
          kind: "fixed",
          pours: [[pot, 1000]],
          criteria: { nameContains: "salary", tags: [removed] },
        },
        {
          id: emptied,
          kind: "fixed",
          pours: [[pot, 1000]],
          criteria: { tags: [removed] },
        },
        { id: untouched, kind: "fixed", pours: [[pot, 1000]] },
      ]);

      pipe.removeTag(removed.data.id);

      expect(ruleIds(pipe)).toEqual([
        narrowed.value,
        named.value,
        untouched.value,
      ]);
      const [first, second] = pipe.data.rules;
      expect(first.data.criteria.tagIds.map((id) => id.value)).toEqual([
        kept.data.id.value,
      ]);
      expect(second.data.criteria).toMatchObject({
        nameContains: "salary",
        tagIds: [],
      });
    });
  });
});
