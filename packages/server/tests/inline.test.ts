import { afterAll, describe, expect, it } from "vitest";

import { documentFor, escapeForScript, escapeForStyle, inlineEntry, resourceHtml } from "../src/inline.js";
import { SukuServerError } from "../src/manifest.js";
import { SIMPLE_FILES, cleanupTemp, simpleManifest, writeBuild } from "./helpers.js";

afterAll(cleanupTemp);

describe("inlineEntry", () => {
  const loaded = (): ReturnType<typeof writeBuild> =>
    writeBuild(simpleManifest(), SIMPLE_FILES);

  it("produces a document with no external references", () => {
    const html = inlineEntry(loaded(), "projects");

    expect(html).not.toMatch(/<script[^>]*\ssrc=/i);
    expect(html).not.toMatch(/<link[^>]*rel=["']?stylesheet/i);
    expect(html).not.toContain("assets/");
  });

  it("inlines the script and the stylesheet", () => {
    const html = inlineEntry(loaded(), "projects");

    expect(html).toContain('console.log("hello");');
    expect(html).toContain("#root { color: red; }");
    expect(html).toContain('<script type="module">');
    expect(html).toContain("<style>");
  });

  it("changes nothing else in the document", () => {
    const html = inlineEntry(loaded(), "projects");

    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('<meta charset="UTF-8" />');
  });

  it("is deterministic", () => {
    const build = loaded();
    expect(inlineEntry(build, "projects")).toBe(inlineEntry(build, "projects"));
  });

  /**
   * The failure this escaping prevents is silent: the script truncates,
   * the page renders blank, and the console says nothing.
   */
  it("survives a bundle containing a </script> literal", () => {
    const build = writeBuild(simpleManifest(), {
      ...SIMPLE_FILES,
      "apps/projects/assets/index-aaa.js":
        'const marker = "</script><h1>escaped</h1>";\nconsole.log(marker);\n',
    });
    const html = inlineEntry(build, "projects");

    // The sequence must not appear raw, or the element ends early.
    expect(html).not.toContain('"</script>');
    expect(html).toContain("<\\/script>");
    // And the document must still have exactly one script element.
    expect([...html.matchAll(/<script/gi)]).toHaveLength(1);
    expect([...html.matchAll(/<\/script>/gi)]).toHaveLength(1);
  });

  it("neutralises a comment opener inside a bundle", () => {
    const build = writeBuild(simpleManifest(), {
      ...SIMPLE_FILES,
      "apps/projects/assets/index-aaa.js": 'const s = "<!--";\n',
    });
    expect(inlineEntry(build, "projects")).toContain("<\\!--");
  });

  it("neutralises a </style> sequence inside CSS", () => {
    const build = writeBuild(simpleManifest(), {
      ...SIMPLE_FILES,
      "apps/projects/assets/index-bbb.css": '#root::after { content: "</style>"; }\n',
    });
    const html = inlineEntry(build, "projects");

    expect(html).not.toContain('"</style>"');
    expect([...html.matchAll(/<\/style>/gi)]).toHaveLength(1);
  });

  /** A partial document renders blank with nothing to explain it. */
  it("fails loudly when an asset is missing, emitting nothing", () => {
    const build = writeBuild(simpleManifest(), {
      "apps/projects/index.html": SIMPLE_FILES["apps/projects/index.html"],
      "apps/projects/assets/index-bbb.css": "#root {}",
    });

    expect(() => inlineEntry(build, "projects")).toThrow(SukuServerError);
    expect(() => inlineEntry(build, "projects")).toThrow(/index-aaa\.js.*missing/s);
  });

  it("fails when the manifest and the document disagree", () => {
    const build = writeBuild(simpleManifest(), {
      ...SIMPLE_FILES,
      // A document that references neither listed asset.
      "apps/projects/index.html": "<!DOCTYPE html><html><body></body></html>",
    });

    expect(() => inlineEntry(build, "projects")).toThrow(/disagree/);
  });

  it("names the known entries when asked for one that is not there", () => {
    expect(() => inlineEntry(loaded(), "nope")).toThrow(/Known entries: projects/);
  });

  it("drops a modulepreload link, whose target is gone", () => {
    const build = writeBuild(simpleManifest(), {
      ...SIMPLE_FILES,
      "apps/projects/index.html": SIMPLE_FILES["apps/projects/index.html"].replace(
        "<link rel=",
        '<link rel="modulepreload" href="./assets/index-aaa.js">\n    <link rel=',
      ),
    });
    const html = inlineEntry(build, "projects");

    expect(html).not.toContain("modulepreload");
    expect(html).not.toContain("assets/");
  });

  /** Order comes from the manifest, not from re-parsing the document. */
  it("uses the manifest's asset list", () => {
    const build = writeBuild(
      simpleManifest({
        entries: {
          projects: {
            dir: "apps/projects",
            file: "apps/projects/index.html",
            resourceUri: "ui://demo/projects",
            // Only the script is listed; the stylesheet must stay a link.
            assets: [{ path: "apps/projects/assets/index-aaa.js", type: "script" }],
          },
        },
      }),
      SIMPLE_FILES,
    );
    const html = inlineEntry(build, "projects");

    expect(html).toContain('console.log("hello");');
    expect(html).toContain('href="./assets/index-bbb.css"');
  });
});

describe("Strategy A", () => {
  const build = (): ReturnType<typeof writeBuild> =>
    writeBuild(
      simpleManifest({ assetBaseUrl: "https://cdn.example.com/demo/" }),
      SIMPLE_FILES,
    );

  it("refuses to inline, and says what to use instead", () => {
    expect(() => inlineEntry(build(), "projects")).toThrow(/must not be inlined/);
    expect(() => inlineEntry(build(), "projects")).toThrow(/resourceHtml/);
  });

  it("returns the document as built", () => {
    expect(resourceHtml(build(), "projects")).toContain("./assets/index-aaa.js");
  });

  it("documentFor picks the right one for the strategy", () => {
    expect(documentFor(build(), "projects")).toContain("src=");
    expect(
      documentFor(writeBuild(simpleManifest(), SIMPLE_FILES), "projects"),
    ).not.toContain("src=");
  });
});

describe("escaping", () => {
  it("is inert to JavaScript", () => {
    expect(eval(escapeForScript('"</script>"')) as string).toBe("</script>");
    expect(eval(escapeForScript('"<!--"')) as string).toBe("<!--");
  });

  it("leaves ordinary content alone", () => {
    expect(escapeForScript("const x = 1 < 2;")).toBe("const x = 1 < 2;");
    expect(escapeForStyle("a { color: red }")).toBe("a { color: red }");
  });

  it("is case-insensitive", () => {
    expect(escapeForScript("</SCRIPT>")).toContain("<\\/script");
    expect(escapeForStyle("</STYLE>")).toContain("\\3c /style");
  });
});
