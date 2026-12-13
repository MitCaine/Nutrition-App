import { findCreatedServing } from "../src/features/recipes/screens/RecipeFormScreen";
import type { ServingDefinition } from "../src/features/foods/api/types";

function serving(id: string, gram: string): ServingDefinition {
  return { id, label: "1 scoop", quantity: "1.000000", unit: "scoop", gram_weight: gram } as ServingDefinition;
}

const input = { label: "1 scoop", quantity: "1", unit: "scoop", gram_weight: "32", is_default: false };

test("selects the newly created serving even when an older one has the same label", () => {
  const before = [serving("old", "30.000000")];
  const after = [...before, serving("new", "32.000000")];
  expect(findCreatedServing(before, after, input)?.id).toBe("new");
});

test("falls back to a field match when no new id is visible (idempotent replay)", () => {
  const existing = [serving("only", "32.000000")];
  expect(findCreatedServing(existing, existing, input)?.id).toBe("only");
});
