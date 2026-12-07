import { makePot } from "src/server/domain/pot-collection/pot.factory";
import { PotCollection } from "src/server/domain/pot-collection/pot-collection";
import { Color } from "src/server/domain/shared/value-object/color";
import { Id } from "src/server/domain/shared/value-object/id";
import { Name } from "src/server/domain/shared/value-object/name";

describe("pot collection", () => {
  it("throws when pot is empty", () => {
    expect(() => new PotCollection({ pots: [] })).toThrow();
  });

  describe("addPot", () => {
    it("creates the pot without touching the existing ones", () => {
      const defaultPot = makePot({ isDefault: true });
      const collection = new PotCollection({ pots: [defaultPot] });

      const createdPot = collection.addPot(
        new Name("Pot"),
        new Color("#888888"),
        Id.generate(),
      );

      expect(createdPot.data.name.value).toBe("Pot");
      expect(createdPot.data.color.value).toBe("#888888");
      expect(createdPot.data.isDefault).toBe(false);
      expect(defaultPot.data.updatedAt).toBeNull();
    });
  });

  describe("archivePot", () => {
    it("throws when pot is not found", () => {
      const collection = new PotCollection({ pots: [makePot({})] });
      expect(() => collection.archivePot(Id.generate())).toThrow(
        "Pot not found",
      );
    });

    it("throws when pot is default", () => {
      const defaultPot = makePot({ isDefault: true });
      const collection = new PotCollection({ pots: [defaultPot] });
      expect(() => collection.archivePot(defaultPot.data.id)).toThrow(
        "Cannot archive the default pot",
      );
    });

    it("sets archivedAt on the archived pot", () => {
      const defaultPot = makePot({ isDefault: true });
      const pot = makePot({});
      const collection = new PotCollection({ pots: [defaultPot, pot] });

      collection.archivePot(pot.data.id);

      expect(pot.data.archivedAt).not.toBeNull();
      expect(defaultPot.data.archivedAt).toBeNull();
    });
  });
});
