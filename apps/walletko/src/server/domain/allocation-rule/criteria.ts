import type { Id } from "../shared/value-object/id";

export type IncomeSample = { name: string; tagIds: Id[] };

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();

export class Criteria {
  readonly nameContains: string | null;
  readonly tagIds: Id[];

  constructor(params: { nameContains: string | null; tagIds: Id[] }) {
    const name = params.nameContains?.trim() ?? "";
    this.nameContains = name === "" ? null : name;
    this.tagIds = params.tagIds.filter(
      (tagId, i) =>
        params.tagIds.findIndex((other) => other.isEqual(tagId)) === i,
    );
  }

  get isEmpty() {
    return this.nameContains === null && this.tagIds.length === 0;
  }

  usesTag(tagId: Id) {
    return this.tagIds.some((id) => id.isEqual(tagId));
  }

  matches(income: IncomeSample) {
    const nameMatches =
      this.nameContains === null ||
      normalize(income.name).includes(normalize(this.nameContains));
    const tagsMatch =
      this.tagIds.length === 0 ||
      income.tagIds.some((tagId) => this.usesTag(tagId));
    return nameMatches && tagsMatch;
  }

  withoutTag(tagId: Id) {
    return new Criteria({
      nameContains: this.nameContains,
      tagIds: this.tagIds.filter((id) => !id.isEqual(tagId)),
    });
  }
}
