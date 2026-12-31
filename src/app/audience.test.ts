import { expect, it } from "vitest";
import { withoutDetails } from "./audience";

it("n'envoie jamais ce qui est écouté ou recherché", () => {
  expect(withoutDetails({ type: "pageview", url: "https://bible.test/application?q=jean#livre/43" })).toEqual({
    type: "pageview",
    url: "https://bible.test/application",
  });
});
