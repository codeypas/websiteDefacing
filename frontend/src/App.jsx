import { useEffect, useMemo, useRef, useState } from "react";

const formatTimestamp = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  });
};

const confidenceLabel = (value) =>
  typeof value === "number" ? `${Math.round(value * 100)}%` : "—";

const verdictTone = (value) => {
  const normalized = (value || "pending").toLowerCase();
  if (normalized === "defaced") {
    return "danger";
  }
  if (normalized === "suspicious") {
    return "warning";
  }
  if (normalized === "safe") {
    return "success";
  }
  return "neutral";
};

const statusPill = (value) => `status-pill status-pill-${verdictTone(value)}`;
const statRing = (value) => `stat-ring stat-ring-${verdictTone(value)}`;

const stableLogId = (log, index = 0) =>
  log?.id || `${log?.timestamp || "no-time"}-${log?.url || "no-url"}-${log?.newHash || "no-hash"}-${index}`;

const normalizeLog = (log, index = 0) => {
  const ml = log?.ml && typeof log.ml === "object" ? log.ml : null;
  return {
    ...log,
    attackFamily: log?.attackFamily || ml?.attackFamily || ml?.attackType || "clean",
    confidence:
      typeof log?.confidence === "number"
        ? log.confidence
        : typeof ml?.confidence === "number"
          ? ml.confidence
          : 0,
    id: stableLogId(log, index),
    modelVersion: log?.modelVersion || ml?.modelVersion || null,
    signals: log?.signals && typeof log.signals === "object" ? log.signals : {},
    status: log?.status || log?.verdict || ml?.verdict || "safe",
    topSignals: Array.isArray(log?.topSignals) ? log.topSignals : []
  };
};

const formatSignalValue = (value) => {
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (typeof value === "number") {
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
  }
  return value || "—";
};

const LOG_DETAIL_SIGNAL_CONFIG = [
  { key: "htmlSimilarity", label: "htmlSimilarity" },
  { key: "textSimilarity", label: "textSimilarity" },
  { key: "visualDistance", label: "visualDistance" },
  { key: "hashChanged", label: "hashChanged" },
  { key: "scriptDelta", label: "scriptDelta" },
  { key: "redirectIndicatorCount", label: "redirectIndicatorCount" },
  { key: "iframeDelta", label: "iframeDelta" },
  { key: "suspiciousKeywordGrowth", label: "suspiciousKeywordGrowth" },
  { key: "changedPixelRatio", label: "changedPixelRatio" },
  { key: "topSignals", label: "topSignals" }
];

const runRequest = async (path, options = {}) => {
  const response = await fetch(path, options);
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.message || "Unexpected error");
  }
  return response.json();
};

function IconGrid() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function IconGlobe() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a15 15 0 0 1 0 18" />
      <path d="M12 3a15 15 0 0 0 0 18" />
    </svg>
  );
}

function IconDocument() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6" />
      <path d="M9 17h6" />
    </svg>
  );
}

function IconBell() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M15 17H5.5a1 1 0 0 1-.78-1.63L6 13.8V11a6 6 0 1 1 12 0v2.8l1.28 1.57A1 1 0 0 1 18.5 17H15Z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </svg>
  );
}

function IconChart() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 20V10" />
      <path d="M10 20V4" />
      <path d="M16 20v-7" />
      <path d="M22 20V8" />
    </svg>
  );
}

function IconShield() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3 5 6v6c0 4.5 2.8 7.7 7 9 4.2-1.3 7-4.5 7-9V6l-7-3Z" />
    </svg>
  );
}

function IconShieldCheck() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3 5 6v6c0 4.5 2.8 7.7 7 9 4.2-1.3 7-4.5 7-9V6l-7-3Z" />
      <path d="m9.4 12.4 1.8 1.8 3.8-4" />
    </svg>
  );
}

function IconAlertCircle() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5" />
      <circle cx="12" cy="16.8" r=".7" fill="currentColor" stroke="none" />
    </svg>
  );
}

function IconShieldX() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3 5 6v6c0 4.5 2.8 7.7 7 9 4.2-1.3 7-4.5 7-9V6l-7-3Z" />
      <path d="m9.4 9.4 5.2 5.2" />
      <path d="m14.6 9.4-5.2 5.2" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function IconSun() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.5" />
      <path d="M12 19.5V22" />
      <path d="m4.9 4.9 1.7 1.7" />
      <path d="m17.4 17.4 1.7 1.7" />
      <path d="M2 12h2.5" />
      <path d="M19.5 12H22" />
      <path d="m4.9 19.1 1.7-1.7" />
      <path d="m17.4 6.6 1.7-1.7" />
    </svg>
  );
}

function IconEye() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function IconCode() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="m8 8-4 4 4 4" />
      <path d="m16 8 4 4-4 4" />
    </svg>
  );
}

function IconHash() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="m9 3-2 18" />
      <path d="m17 3-2 18" />
      <path d="M4 9h18" />
      <path d="M3 15h18" />
    </svg>
  );
}

function IconCalendar() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M8 3v4" />
      <path d="M16 3v4" />
      <path d="M3.5 9.5h17" />
    </svg>
  );
}

function IconChevronRight() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

function SummaryCard({ icon, label, value, helper, tone = "neutral" }) {
  return (
    <article className="summary-card">
      <div className={`stat-ring stat-ring-${tone}`}>{icon}</div>
      <div>
        <p className="summary-label">{label}</p>
        <p className="summary-value">{value}</p>
        <p className={`summary-helper summary-helper-${tone}`}>{helper}</p>
      </div>
    </article>
  );
}

function getLogDetailSignals(log) {
  return LOG_DETAIL_SIGNAL_CONFIG.map((item) => ({
    ...item,
    value:
      item.key === "topSignals"
        ? log.topSignals?.length
          ? log.topSignals.join(", ")
          : "—"
        : formatSignalValue(log.signals?.[item.key])
  }));
}

function buildCountEntries(items, getKey) {
  const counts = new Map();
  for (const item of items) {
    const key = getKey(item);
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

function ChartRows({ entries, tone = "primary", emptyLabel }) {
  const maxValue = Math.max(...entries.map((entry) => entry.value), 1);

  if (entries.length === 0) {
    return <div className="empty-state chart-empty">{emptyLabel}</div>;
  }

  return (
    <div className="chart-rows">
      {entries.map((entry) => (
        <div key={entry.label} className="chart-row">
          <div className="chart-row-head">
            <span>{entry.label}</span>
            <span>{entry.value}</span>
          </div>
          <div className="chart-track">
            <div
              className={`chart-fill chart-fill-${tone}`}
              style={{ width: `${Math.max((entry.value / maxValue) * 100, 6)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const [view, setView] = useState("dashboard");
  const [status, setStatus] = useState({});
  const [logs, setLogs] = useState([]);
  const [selectedLogId, setSelectedLogId] = useState(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const detailRef = useRef(null);
  const [urlInput, setUrlInput] = useState("");
  const [message, setMessage] = useState("");
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    fetchStatus();
    fetchLogs();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const fetchStatus = async () => {
    try {
      const payload = await runRequest("/api/status");
      setStatus(payload);
      if (payload.url) {
        setUrlInput(payload.url);
      }
    } catch (error) {
      setMessage(error.message);
    }
  };

  const fetchLogs = async () => {
    try {
      const payload = await runRequest("/api/logs");
      setLogs((payload.logs ?? []).map((log, index) => normalizeLog(log, index)));
    } catch (error) {
      setMessage(error.message);
    }
  };

  const handleMonitor = async () => {
    if (!urlInput.trim()) {
      setMessage("Please provide a website URL before starting.");
      return;
    }
    setIsMonitoring(true);
    setMessage("");
    try {
      const payload = await runRequest("/api/monitor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput.trim() })
      });
      setStatus(payload);
      setMessage(payload.message);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setIsMonitoring(false);
    }
  };

  const handleCheck = async () => {
    if (!urlInput.trim()) {
      setMessage("Set a monitored URL before checking.");
      return;
    }
    setIsChecking(true);
    setMessage("");
    try {
      const payload = await runRequest("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput.trim() })
      });
      setStatus(payload);
      setMessage(payload.message);
      await fetchLogs();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setIsChecking(false);
    }
  };

  const handleFeedback = async (feedbackType) => {
    const selectedLog = sortedLogs.find((log) => log.id === selectedLogId);
    if (!selectedLog) return;
    setFeedbackLoading(true);
    setMessage("");
    try {
      await runRequest("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selectedLog.id, feedback: feedbackType })
      });
      setMessage("Feedback saved");
      await fetchLogs();
      await fetchStatus();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setFeedbackLoading(false);
    }
  };

  const sortedLogs = useMemo(
    () => [...logs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)),
    [logs]
  );

  useEffect(() => {
    if (sortedLogs.length === 0) {
      setSelectedLogId(null);
      return;
    }
    const exists = sortedLogs.some((log) => log.id === selectedLogId);
    if (!exists) {
      setSelectedLogId(sortedLogs[0].id);
    }
  }, [selectedLogId, sortedLogs]);

  const selectedLog = sortedLogs.find((log) => log.id === selectedLogId) || null;
  const latestCheck = sortedLogs[0] || null;
  const latestAlert = sortedLogs.find((log) => ["suspicious", "defaced"].includes(log.status)) || null;

  useEffect(() => {
    if (selectedLog && detailRef.current) {
      detailRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [selectedLog]);

  const statusLabel = useMemo(() => {
    if (status.status === "defaced") return "Defaced";
    if (status.status === "suspicious") return "Suspicious";
    if (status.status === "safe") return "Safe";
    return "Pending";
  }, [status.status]);

  const latestByUrl = useMemo(() => {
    const map = new Map();
    for (const log of sortedLogs) {
      if (log.url && !map.has(log.url)) {
        map.set(log.url, log);
      }
    }
    if (status.url && !map.has(status.url) && status.status) {
      map.set(status.url, {
        attackFamily: status.attackFamily || "clean",
        confidence: status.confidence || 0,
        status: status.status,
        url: status.url
      });
    }
    return [...map.values()];
  }, [sortedLogs, status]);

  const counts = useMemo(() => {
    const result = {
      defaced: 0,
      monitored: latestByUrl.length,
      safe: 0,
      suspicious: 0
    };

    for (const item of latestByUrl) {
      if (item.status === "defaced") {
        result.defaced += 1;
      } else if (item.status === "suspicious") {
        result.suspicious += 1;
      } else if (item.status === "safe") {
        result.safe += 1;
      }
    }

    return result;
  }, [latestByUrl]);

  const topSignalName = status.topSignals?.[0] || latestAlert?.topSignals?.[0] || "No notable risk signal";
  const scoreValue = typeof status.confidence === "number" ? Math.round(status.confidence * 100) : 0;
  const currentVerdictTone = verdictTone(status.status);

  const signalHighlights = [
    {
      icon: <IconEye />,
      label: "Visual Change",
      value: formatSignalValue(status.signals?.visualDistance)
    },
    {
      icon: <IconCode />,
      label: "Content Replacement",
      value: formatSignalValue(status.attackFamily === "content_replacement" || status.topSignals?.includes("content replacement"))
    },
    {
      icon: <IconHash />,
      label: "Redirect Indicators",
      value: formatSignalValue(status.signals?.redirectIndicatorCount)
    }
  ];

  const navItems = [
    { key: "dashboard", label: "Dashboard", icon: <IconGrid /> },
    { key: "monitor", label: "Monitor Website", icon: <IconGlobe /> },
    { key: "logs", label: "Logs", icon: <IconDocument /> },
    { key: "alerts", label: "Alerts", icon: <IconBell /> },
    { key: "reports", label: "Reports", icon: <IconChart /> }
  ];

  const activeMenu = view === "logs" ? "logs" : view === "monitor" ? "monitor" : view;
  const alertLogs = useMemo(
    () => sortedLogs.filter((log) => ["suspicious", "defaced"].includes(log.status)),
    [sortedLogs]
  );
  const alertTypeCounts = useMemo(() => buildCountEntries(alertLogs, (log) => log.status), [alertLogs]);
  const alertFamilyCounts = useMemo(() => buildCountEntries(alertLogs, (log) => log.attackFamily || "clean"), [alertLogs]);
  const reportVerdictCounts = useMemo(
    () => [
      { label: "Safe", value: counts.safe },
      { label: "Suspicious", value: counts.suspicious },
      { label: "Defaced", value: counts.defaced }
    ],
    [counts]
  );
  const reportSignalCounts = useMemo(
    () => buildCountEntries(alertLogs, (log) => log.topSignals?.[0] || "No dominant signal").slice(0, 5),
    [alertLogs]
  );

  const renderDashboard = () => (
    <section className="dashboard-stack">
      <header className="page-header">
        <h1>Dashboard</h1>
        <p>Overview of your website monitoring and defacement detection</p>
      </header>

      <section className="summary-grid">
        <SummaryCard
          icon={<IconGlobe />}
          label="Monitored Websites"
          value={counts.monitored}
          helper="Active websites"
          tone="primary"
        />
        <SummaryCard
          icon={<IconShieldCheck />}
          label="Safe"
          value={counts.safe}
          helper="No issues detected"
          tone="success"
        />
        <SummaryCard
          icon={<IconAlertCircle />}
          label="Suspicious"
          value={counts.suspicious}
          helper="Needs attention"
          tone="warning"
        />
        <SummaryCard
          icon={<IconShieldX />}
          label="Defaced"
          value={counts.defaced}
          helper="High risk detected"
          tone="danger"
        />
      </section>

      <section className="content-grid">
        <article className="dashboard-card">
          <div className="card-header-row">
            <h2>Latest Checkpoint</h2>
            <span className={statusPill(latestCheck?.status)}>{(latestCheck?.status || "pending").toUpperCase()}</span>
          </div>

          <div className="checkpoint-link">
            <span className="mini-icon">
              <IconGlobe />
            </span>
            <div>
              <a href={latestCheck?.url || "#"} target="_blank" rel="noreferrer">
                {latestCheck?.url || "Awaiting first run"}
              </a>
              <p>{formatTimestamp(latestCheck?.timestamp || status.lastChecked)}</p>
            </div>
          </div>

          <div className="tag-row">
            <span className="info-tag info-tag-blue">Confidence: {confidenceLabel(latestCheck?.confidence ?? status.confidence)}</span>
            <span className="info-tag info-tag-violet">{status.attackFamily || latestCheck?.attackFamily || "clean"}</span>
          </div>

          <div className={`alert-banner alert-banner-${currentVerdictTone}`}>
            <span className="alert-icon">
              <IconAlertCircle />
            </span>
            <p>
              {status.status === "defaced"
                ? "This page crossed the high-risk threshold after combining HTML, visual, and model signals."
                : status.status === "suspicious"
                  ? "The page changed in a risky way and should be reviewed before it escalates further."
                  : "The latest comparison is within acceptable drift and no critical defacement signal is dominating."}
            </p>
          </div>
        </article>

        <article className="dashboard-card verdict-card">
          <div className="card-header-row">
            <h2>Current Verdict</h2>
          </div>
          <div className={`verdict-hero verdict-hero-${currentVerdictTone}`}>
            <div className={`verdict-icon verdict-icon-${currentVerdictTone}`}>
              {status.status === "defaced" ? <IconShieldX /> : status.status === "suspicious" ? <IconAlertCircle /> : <IconShieldCheck />}
            </div>
            <h3 className={`verdict-title verdict-title-${currentVerdictTone}`}>{statusLabel.toUpperCase()}</h3>
            <p>
              {status.status === "defaced"
                ? "High-risk defacement detected"
                : status.status === "suspicious"
                  ? "Potentially malicious change detected"
                  : "No critical defacement detected"}
            </p>
          </div>
        </article>

        <article className="dashboard-card">
          <div className="card-header-row">
            <h2>Detection Score</h2>
          </div>
          <div className="score-row">
            <div className="score-track">
              <div className={`score-fill score-fill-${currentVerdictTone}`} style={{ width: `${scoreValue}%` }} />
            </div>
            <span className={`score-value score-value-${currentVerdictTone}`}>{scoreValue}%</span>
          </div>
          <p className="card-footnote">
            This score is calculated using rule-based checks and ML model prediction.
          </p>
        </article>

        <article className="dashboard-card">
          <div className="card-header-row">
            <h2>Top Signal</h2>
          </div>
          <div className="signal-list">
            {signalHighlights.map((signal) => (
              <div key={signal.label} className="signal-row">
                <div className="signal-name">
                  <span className="mini-icon mini-icon-subtle">{signal.icon}</span>
                  <span>{signal.label}</span>
                </div>
                <span className="signal-value">{signal.value}</span>
              </div>
            ))}
          </div>
          <button type="button" className="link-row" onClick={() => setView("monitor")}>
            <span>{topSignalName}</span>
            <span className="mini-icon mini-icon-link">
              <IconChevronRight />
            </span>
          </button>
        </article>

        <article className="dashboard-card dashboard-card-wide">
          <div className="card-header-row">
            <h2>Baseline Snapshot</h2>
          </div>
          <div className="baseline-meta">
            <div className="baseline-line">
              <span className="mini-icon">
                <IconCalendar />
              </span>
              <span>Captured: {formatTimestamp(status.lastChecked)}</span>
            </div>
            <div className="baseline-hash">Hash: {status.baselineHash || "No baseline captured yet"}</div>
          </div>
        </article>
      </section>
    </section>
  );

  const renderMonitor = () => (
    <section className="dashboard-stack">
      <header className="page-header">
        <h1>Monitor Website</h1>
        <p>Capture a baseline snapshot and run live hybrid defacement checks</p>
      </header>

      <article className="dashboard-card monitor-card">
        <label className="input-label" htmlFor="website-url">
          Website URL
        </label>
        <input
          id="website-url"
          type="url"
          value={urlInput}
          onChange={(event) => setUrlInput(event.target.value)}
          placeholder="https://example.com"
          className="dashboard-input"
        />

        <div className="action-row">
          <button type="button" onClick={handleMonitor} disabled={isMonitoring} className="primary-button">
            {isMonitoring ? "Capturing..." : "Capture Baseline"}
          </button>
          <button type="button" onClick={handleCheck} disabled={isChecking} className="secondary-button">
            {isChecking ? "Scoring..." : "Run Check"}
          </button>
        </div>

        <div className="monitor-info-grid">
          <div className="inline-stat">
            <span className="inline-stat-label">Current Verdict</span>
            <span className={statusPill(status.status)}>{statusLabel}</span>
          </div>
          <div className="inline-stat">
            <span className="inline-stat-label">Confidence</span>
            <span className="inline-stat-value">{confidenceLabel(status.confidence)}</span>
          </div>
          <div className="inline-stat">
            <span className="inline-stat-label">Top Signal</span>
            <span className="inline-stat-value">{topSignalName}</span>
          </div>
          <div className="inline-stat">
            <span className="inline-stat-label">Model Version</span>
            <span className="inline-stat-value">{status.modelVersion || "heuristic fallback"}</span>
          </div>
        </div>
      </article>
    </section>
  );

  const renderLogs = () => (
    <section className="dashboard-stack">
      <header className="page-header">
        <h1>Logs</h1>
        <p>Detailed audit history for each hybrid check</p>
      </header>

      <article className="dashboard-card">
        {logs.length === 0 ? (
          <div className="empty-state">Logs populate once you run a hybrid check.</div>
        ) : (
          <div className="logs-stack">
            {sortedLogs.map((log) => (
              <div key={log.id || `${log.timestamp}-${log.newHash}`}>
                <button
                  type="button"
                  onClick={() => setSelectedLogId((prev) => (prev === log.id ? null : log.id))}
                  className={`log-entry ${selectedLogId === log.id ? "log-entry-active" : ""}`}
                >
                  <div className="log-entry-head">
                    <div>
                      <p className="log-entry-label">Website</p>
                      <p className="log-entry-url">{log.url}</p>
                    </div>
                    <span className={statusPill(log.status)}>{log.status}</span>
                  </div>
                  <div className="log-entry-grid">
                    <div>
                      <p className="log-entry-label">Timestamp</p>
                      <p>{formatTimestamp(log.timestamp)}</p>
                    </div>
                    <div>
                      <p className="log-entry-label">Confidence</p>
                      <p>{confidenceLabel(log.confidence)}</p>
                    </div>
                    <div>
                      <p className="log-entry-label">Attack Family</p>
                      <p>{log.attackFamily || "clean"}</p>
                    </div>
                    <div>
                      <p className="log-entry-label">Top Signal</p>
                      <p>{log.topSignals?.[0] || "No dominant signal"}</p>
                    </div>
                  </div>
                </button>

                {selectedLogId === log.id && (
                  <div ref={detailRef} className="log-detail">
                    <div className="detail-section-heading">
                      <p className="log-entry-label">Core Detection Signals</p>
                    </div>
                    <div className="signal-metric-grid">
                      {getLogDetailSignals(log).map((signal) => (
                        <div key={signal.key} className="metric-box">
                          <p className="metric-box-label">{signal.label}</p>
                          <p className="metric-box-value">{signal.value}</p>
                        </div>
                      ))}
                    </div>

                    <div className="action-row">
                      <button
                        type="button"
                        onClick={() => handleFeedback("false-positive")}
                        disabled={feedbackLoading}
                        className="secondary-button"
                      >
                        Mark False Positive
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFeedback("confirmed")}
                        disabled={feedbackLoading}
                        className="danger-button"
                      >
                        Confirm Attack
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  );

  const renderAlerts = () => (
    <section className="dashboard-stack">
      <header className="page-header">
        <h1>Alerts</h1>
        <p>Current alert volume and alert types from monitored checks</p>
      </header>

      <section className="summary-grid">
        <SummaryCard
          icon={<IconBell />}
          label="Total Alerts"
          value={alertLogs.length}
          helper="Suspicious and defaced events"
          tone="danger"
        />
        <SummaryCard
          icon={<IconAlertCircle />}
          label="Suspicious"
          value={alertTypeCounts.find((item) => item.label === "suspicious")?.value || 0}
          helper="Needs review"
          tone="warning"
        />
        <SummaryCard
          icon={<IconShieldX />}
          label="Defaced"
          value={alertTypeCounts.find((item) => item.label === "defaced")?.value || 0}
          helper="High-risk alerts"
          tone="danger"
        />
        <SummaryCard
          icon={<IconCode />}
          label="Top Alert Type"
          value={alertFamilyCounts[0]?.label || "—"}
          helper={`${alertFamilyCounts[0]?.value || 0} occurrences`}
          tone="primary"
        />
      </section>

      <section className="content-grid">
        <article className="dashboard-card">
          <div className="card-header-row">
            <h2>Alert by Verdict</h2>
          </div>
          <ChartRows entries={alertTypeCounts} tone="danger" emptyLabel="No alerts recorded yet." />
        </article>

        <article className="dashboard-card">
          <div className="card-header-row">
            <h2>Alert by Type</h2>
          </div>
          <ChartRows entries={alertFamilyCounts} tone="warning" emptyLabel="No alert types available yet." />
        </article>
      </section>
    </section>
  );

  const renderReports = () => (
    <section className="dashboard-stack">
      <header className="page-header">
        <h1>Reports</h1>
        <p>Visual summary of verdict distribution and dominant alert signals</p>
      </header>

      <section className="content-grid">
        <article className="dashboard-card">
          <div className="card-header-row">
            <h2>Verdict Distribution</h2>
          </div>
          <ChartRows entries={reportVerdictCounts} tone="primary" emptyLabel="No verdict data available yet." />
        </article>

        <article className="dashboard-card">
          <div className="card-header-row">
            <h2>Top Attack Families</h2>
          </div>
          <ChartRows entries={alertFamilyCounts} tone="danger" emptyLabel="No alert family data available yet." />
        </article>

        <article className="dashboard-card dashboard-card-wide">
          <div className="card-header-row">
            <h2>Top Signals</h2>
          </div>
          <ChartRows entries={reportSignalCounts} tone="warning" emptyLabel="No signal trends available yet." />
        </article>
      </section>
    </section>
  );

  let mainContent = renderDashboard();
  if (view === "monitor") {
    mainContent = renderMonitor();
  } else if (view === "logs") {
    mainContent = renderLogs();
  } else if (view === "alerts") {
    mainContent = renderAlerts();
  } else if (view === "reports") {
    mainContent = renderReports();
  }

  return (
    <div className="app-frame">
      <aside className="sidebar-shell">
        <div className="brand-row">
          <div className="brand-mark">
            <IconShield />
          </div>
          <div className="brand-copy">
            <span>DefaceGuard</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const active = activeMenu === item.key;
            const targetView = item.key === "dashboard" ? "dashboard" : item.key === "monitor" ? "monitor" : item.key;
            return (
              <button
                key={item.key}
                type="button"
                className={`nav-button ${active ? "nav-button-active" : ""}`}
                onClick={() => setView(targetView)}
              >
                <span className="nav-icon">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="main-shell">
        <div className="topbar-shell">
          <div />
          <div className="topbar-meta">
            <span className="topbar-chip">
              <span className="topbar-icon">
                <IconClock />
              </span>
              {formatTimestamp(now)}
            </span>
            <span className="topbar-separator">•</span>
            <span className="topbar-icon topbar-icon-plain">
              <IconSun />
            </span>
          </div>
        </div>

        {message && <div className="message-banner">{message}</div>}

        {mainContent}
      </main>
    </div>
  );
}
