import { useEffect, useId, useMemo, useState } from "react";
import usePreferences from "../context/usePreferences.js";
import { parseSandboxMessage, SANDBOX_MESSAGE_TYPE } from "../utils/sandboxMessage";
import "./CodeSandbox.css";

const DEFAULT_HTML = `<main class="card">
  <h1>Hello, Academia</h1>
  <p>Edit HTML, CSS, or JS and click Run.</p>
  <button id="btn" type="button">Click me</button>
</main>`;

const DEFAULT_CSS = `body {
  font-family: system-ui, sans-serif;
  padding: 16px;
  margin: 0;
  color: #16241d;
  background: #f6faf7;
}
.card {
  padding: 16px;
  border-radius: 12px;
  border: 1px solid #cfe0d6;
  background: #ffffff;
}
button {
  padding: 8px 14px;
  border: none;
  border-radius: 8px;
  background: #245c45;
  color: #ffffff;
  font-weight: 600;
  cursor: pointer;
}`;

const DEFAULT_JS = `document.getElementById("btn")?.addEventListener("click", () => {
  console.log("Button clicked!");
});`;

function buildSrcDoc({ html, css, js, channel }) {
  const safeChannel = JSON.stringify(channel);
  const safeType = JSON.stringify(SANDBOX_MESSAGE_TYPE);
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>${css}</style>
</head>
<body>
${html}
<script>
(function () {
  var channel = ${safeChannel};
  var msgType = ${safeType};
  function send(level, args) {
    try {
      var text = Array.prototype.slice.call(args).map(function (a) {
        return typeof a === "object" ? JSON.stringify(a) : String(a);
      }).join(" ");
      parent.postMessage({ type: msgType, channel: channel, level: level, text: text }, "*");
    } catch (e) {}
  }
  ["log", "warn", "error"].forEach(function (lvl) {
    var orig = console[lvl];
    console[lvl] = function () {
      send(lvl, arguments);
      if (orig) orig.apply(console, arguments);
    };
  });
  window.addEventListener("error", function (ev) {
    send("error", [ev.message || "Script error"]);
  });
})();
</script>
<script>${js}</script>
</body>
</html>`;
}

export default function CodeSandbox({
  initialHtml = DEFAULT_HTML,
  initialCss = DEFAULT_CSS,
  initialJs = DEFAULT_JS,
}) {
  const { t } = usePreferences();
  const channel = useId();
  const [activeTab, setActiveTab] = useState("html");
  const [html, setHtml] = useState(initialHtml);
  const [css, setCss] = useState(initialCss);
  const [js, setJs] = useState(initialJs);
  const [runSeed, setRunSeed] = useState(0);
  const [logs, setLogs] = useState([]);

  const srcDoc = useMemo(
    () => buildSrcDoc({ html, css, js, channel }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [runSeed, channel],
  );

  useEffect(() => {
    const onMessage = (event) => {
      const parsed = parseSandboxMessage(event, channel);
      if (parsed) {
        setLogs((prev) => [...prev.slice(-24), parsed]);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [channel]);

  const handleRun = () => {
    setLogs([]);
    setRunSeed((n) => n + 1);
  };

  const handleReset = () => {
    setHtml(initialHtml);
    setCss(initialCss);
    setJs(initialJs);
    setLogs([]);
    setRunSeed((n) => n + 1);
  };

  const codeValue = activeTab === "html" ? html : activeTab === "css" ? css : js;
  const setCodeValue = activeTab === "html" ? setHtml : activeTab === "css" ? setCss : setJs;

  return (
    <section className="code-sandbox" aria-label={t("sandbox.title")}>
      <header className="code-sandbox-header">
        <div className="code-sandbox-tabs" role="tablist">
          {["html", "css", "js"].map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              className={`code-sandbox-tab${activeTab === tab ? " is-active" : ""}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab.toUpperCase()}
            </button>
          ))}
        </div>
        <div className="code-sandbox-actions">
          <button type="button" className="code-sandbox-btn" onClick={handleReset}>
            {t("sandbox.reset")}
          </button>
          <button type="button" className="code-sandbox-btn is-primary" onClick={handleRun}>
            {t("sandbox.run")}
          </button>
        </div>
      </header>

      <div className="code-sandbox-split">
        <textarea
          className="code-sandbox-editor"
          aria-label={`${activeTab.toUpperCase()} ${t("sandbox.editor")}`}
          value={codeValue}
          onChange={(e) => setCodeValue(e.target.value)}
          spellCheck={false}
        />
        <div className="code-sandbox-preview-wrap">
          <iframe
            key={runSeed}
            title={t("sandbox.preview")}
            className="code-sandbox-preview"
            sandbox="allow-scripts"
            srcDoc={srcDoc}
          />
          <div className="code-sandbox-console" aria-live="polite">
            <span className="code-sandbox-console-label">{t("sandbox.console")}</span>
            {logs.length === 0 ? (
              <span className="code-sandbox-console-empty">{t("sandbox.consoleEmpty")}</span>
            ) : (
              logs.map((entry, idx) => (
                <div key={idx} className={`code-sandbox-log is-${entry.level}`}>
                  {entry.text}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
