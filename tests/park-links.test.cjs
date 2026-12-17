const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const html = read("index.html");
const stock = "https://africacars.bj/voitures-a-vendre/benin?parc=zone-fifa-cotonou";
const sellers = "https://africacars.bj/car-parcs/zone-fifa-cotonou/concessionnaires";

function links() {
  return [...html.matchAll(/<a\b[^>]*data-park-link="([^"]+)"[^>]*>/g)].map(([tag, parkLink]) => ({
    dataset: { parkLink },
    href: tag.match(/\bhref="([^"]+)"/)[1],
  }));
}

test("the park inventory and seller directory work without JavaScript", () => {
  const anchors = links();
  assert.equal(anchors.filter(a => a.href === stock).length, 7);
  assert.equal(anchors.filter(a => a.href === sellers).length, 1);
  const schema = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(match => JSON.parse(match[1]));
  assert.ok(JSON.stringify(schema).includes(stock));
});

test("language changes keep buyers in the same park, including after reload", () => {
  const anchors = links();
  const window = { dispatchEvent() {} };
  const document = {
    cookie: "zone_fifa_lang=en",
    documentElement: {},
    querySelector: () => null,
    querySelectorAll: selector => selector === "a[data-park-link]" ? anchors : [],
  };
  vm.runInNewContext(read("i18n.js"), { document, window, CustomEvent: class {} });
  const api = window.ZoneFifaI18n;
  for (const locale of ["en", "fr", "en"]) {
    assert.equal(api.locale, locale);
    const en = locale === "en";
    for (const link of anchors) {
      const expected = link.dataset.parkLink === "directory"
        ? (en ? sellers.replace("/car-parcs", "/en/car-parcs") : sellers)
        : (en ? stock.replace("/voitures-a-vendre", "/en/cars-for-sale") : stock);
      assert.equal(link.href, expected);
    }
    api.setLocale(en ? "fr" : "en");
  }
});
