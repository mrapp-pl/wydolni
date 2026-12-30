import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ExerciseHowTo } from "./ExerciseHowTo";

describe("ExerciseHowTo", () => {
  it("shows the start, the movement and both mistakes", () => {
    const html = renderToStaticMarkup(<ExerciseHowTo text={{ start: "Stań", move: "Zejdź", mistakes: ["Pierwszy", "Drugi"] }} />);
    for (const text of ["Jak to zrobić", "Stań", "Zejdź", "Pierwszy", "Drugi"]) expect(html).toContain(text);
  });

});
