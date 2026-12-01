import { describe, expect, it } from "vitest";
import { decodeEntities, hasTdmMetaReservation, htmlToText } from "./html";

describe("decodeEntities", () => {
  it("dekoduje nazwane i liczbowe encje", () => {
    expect(decodeEntities("a &amp; b &lt;c&gt; &quot;d&quot;")).toBe('a & b <c> "d"');
    expect(decodeEntities("&#65;&#x42;")).toBe("AB");
    expect(decodeEntities("&bdquo;tekst&rdquo;")).toBe("„tekst”");
  });
  it("nieznane encje zostawia bez zmian", () => {
    expect(decodeEntities("&nieznana;")).toBe("&nieznana;");
  });
});

describe("htmlToText", () => {
  it("bierze tylko <article>, gdy jest", () => {
    const html = "<body><nav>menu</nav><article><p>Treść</p></article><footer>stopka</footer></body>";
    expect(htmlToText(html)).toBe("Treść");
  });
  it("bez article/main usuwa skrypty, style i komentarze", () => {
    const html = "<div>Jeden<script>alert(1)</script><style>p{}</style><!-- x --> dwa</div>";
    expect(htmlToText(html)).toBe("Jeden dwa");
  });
  it("akapity i <br> dają nowe linie", () => {
    expect(htmlToText("<main><p>A</p><p>B<br>C</p></main>")).toBe("A\nB\nC");
  });
});

describe("hasTdmMetaReservation", () => {
  it("rozpoznaje obie kolejności atrybutów", () => {
    expect(hasTdmMetaReservation('<meta name="tdm-reservation" content="1">')).toBe(true);
    expect(hasTdmMetaReservation("<meta content='1' name='tdm-reservation'>")).toBe(true);
  });
  it("zero i brak znacznika to brak zastrzeżenia", () => {
    expect(hasTdmMetaReservation('<meta name="tdm-reservation" content="0">')).toBe(false);
    expect(hasTdmMetaReservation("<html></html>")).toBe(false);
  });
});
