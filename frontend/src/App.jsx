import { useEffect, useMemo, useRef, useState } from "react";

const formatTimestamp = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  });
};

const statusPill = (value) => {
  const normalized = (value || "pending").toLowerCase();
  const critical = normalized === "defaced" || normalized === "alert" || normalized === "confirmed";
  const tone = critical
    ? "border-rose-200/80 bg-rose-50 text-rose-600"
    : "border-emerald-200/80 bg-emerald-50 text-emerald-600";
  return `inline-flex items-center rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.3em] ${tone}`;
};

const heroStatusClass = (value) => {
  const normalized = (value || "pending").toLowerCase();
  if (normalized === "defaced") {
    return "rounded-full border border-rose-300/80 bg-rose-100 px-4 py-1 text-xs font-semibold uppercase tracking-[0.35em] text-rose-600";
  }
  if (normalized === "safe") {
    return "rounded-full border border-emerald-300/80 bg-emerald-100 px-4 py-1 text-xs font-semibold uppercase tracking-[0.35em] text-emerald-600";
  }
  return "rounded-full border border-slate-300/80 bg-slate-100 px-4 py-1 text-xs font-semibold uppercase tracking-[0.35em] text-slate-600";
};

const runRequest = async (path, options = {}) => {
  const response = await fetch(path, options);
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.message || "Unexpected error");
  }
  return response.json();
};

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

  useEffect(() => {
    fetchStatus();
    fetchLogs();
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
      setLogs(payload.logs ?? []);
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
      fetchLogs();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setIsChecking(false);
    }
  };

  const handleFeedback = async (feedbackType) => {
    const selectedLog = sortedLogs.find((log) => log.id === selectedLogId);
    if (!selectedLog) {
      return;
    }
    setFeedbackLoading(true);
    setMessage("");
    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selectedLog.id, feedback: feedbackType })
      });
      setMessage("Feedback saved");
      await fetchLogs();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setFeedbackLoading(false);
    }
  };

  const statusLabel = useMemo(() => {
    if (status.status === "defaced") return "Defaced";
    if (status.status === "safe") return "Safe";
    return "Pending";
  }, [status.status]);

  const sortedLogs = useMemo(() => {
    return [...logs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }, [logs]);

  useEffect(() => {
    if (sortedLogs.length === 0) {
      setSelectedLogId(null);
      return;
    }
    const currentExists = sortedLogs.some((log) => log.id === selectedLogId);
    if (!currentExists) {
      setSelectedLogId(sortedLogs[0].id);
    }
  }, [selectedLogId, sortedLogs]);

  const selectedLog = sortedLogs.find((log) => log.id === selectedLogId) || null;
  const selectedLogIndex = sortedLogs.findIndex((log) => log.id === selectedLogId);
  const latestCheck = sortedLogs[0] || null;
  const latestAttackLog = sortedLogs.find((log) => log.status === "defaced") || null;

  useEffect(() => {
    if (selectedLog && detailRef.current) {
      detailRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [selectedLog]);

  const statsCards = [
    {
      label: "Baseline hash",
      value: status.baselineHash || "—",
      helper: "Anchored on chain"
    },
    {
      label: "Current hash",
      value: status.currentHash || "—",
      helper: "Latest snapshot"
    },
    {
      label: "Total checks",
      value: logs.length.toLocaleString(),
      helper: "Observations captured"
    },
    {
      label: "Last AI verdict",
      value: latestAttackLog ? latestAttackLog.status?.toUpperCase() : "Clean",
      helper: latestAttackLog
        ? `Confidence ${(latestAttackLog.ml?.confidence ?? 0).toFixed(2)}`
        : "Standby mode"
    }
  ];

  const lastCheckConfidence =
    latestCheck && typeof latestCheck.ml?.confidence === "number"
      ? `${(latestCheck.ml.confidence * 100).toFixed(0)}%`
      : "—";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10">
        <header className="rounded-2xl border border-slate-200 bg-white/90 px-6 py-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.5em] text-slate-500">Research Prototype</p>
              <h1 className="text-2xl font-semibold text-slate-900">
                Blockchain-Based Website Defacement Detection System
              </h1>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setView("dashboard")}
                className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] transition ${
                  view === "dashboard"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setView("logs")}
                className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] transition ${
                  view === "logs"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                Logs
              </button>
            </div>
          </div>
          <p className="mt-3 max-w-2xl text-sm text-slate-600">
            Monitor a website, hash each snapshot, and track every change with blockchain proof and AI warnings.
          </p>
        </header>

        {message && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-sm text-rose-700">
            {message}
          </div>
        )}

        {view === "dashboard" ? (
          <section className="space-y-6">
            <div className="grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
              <div className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm">
                <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Website URL</p>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(event) => setUrlInput(event.target.value)}
                  placeholder="https://example.com"
                  className="mt-3 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                />
                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    onClick={handleMonitor}
                    disabled={isMonitoring}
                    className="inline-flex items-center justify-center rounded-2xl border border-emerald-500 bg-emerald-500/10 px-6 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-emerald-600 transition hover:bg-emerald-500/20 disabled:opacity-60"
                  >
                    {isMonitoring ? "Recording..." : "Start monitoring"}
                  </button>
                  <button
                    onClick={handleCheck}
                    disabled={isChecking}
                    className="inline-flex items-center justify-center rounded-2xl border border-slate-300 bg-white px-6 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-slate-700 transition hover:border-slate-400 disabled:opacity-60"
                  >
                    {isChecking ? "Checking..." : "Check now"}
                  </button>
                </div>
                <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Monitoring status</p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <span className={heroStatusClass(status.status)}>{statusLabel}</span>
                    <p className="text-sm font-medium text-slate-600">Last checked {formatTimestamp(status.lastChecked)}</p>
                  </div>
                  <p className="mt-4 text-sm text-slate-600">
                    {status.status === "defaced"
                      ? "Alert: The current hash no longer matches the stored baseline. Check logs below."
                      : "Baseline hash is anchored and we will alert if anything drifts."}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-5">
                <div className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Latest checkpoint</p>
                    <span className={statusPill(latestCheck?.status)}>{(latestCheck?.status || "pending").toUpperCase()}</span>
                  </div>
                  <h3 className="mt-3 text-lg font-semibold text-slate-900">{latestCheck?.url || "Awaiting first run"}</h3>
                  <p className="text-sm text-slate-500">{formatTimestamp(latestCheck?.timestamp)}</p>
                  <div className="mt-4 flex flex-wrap gap-2 text-xs uppercase tracking-[0.35em] text-slate-500">
                    <span className="rounded-full border border-slate-200 px-3 py-1">Confidence {lastCheckConfidence}</span>
                    <span className="rounded-full border border-slate-200 px-3 py-1">{latestCheck?.ml?.attackType || "Integrity"}</span>
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm">
                  <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Quick insight</p>
                  <p className="mt-2 text-sm text-slate-600">
                    Blockchain ID <span className="font-mono text-xs text-slate-800">{status.transactionId || "—"}</span>
                  </p>
                  <p className="text-sm text-slate-600">
                    Hash drift {(status.currentHash && status.baselineHash && status.currentHash !== status.baselineHash) ? "detected" : "within tolerance"}.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">All checkpoints stay verifiable on the ledger.</p>
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {statsCards.map((card) => (
                <div key={card.label} className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm">
                  <p className="text-[10px] uppercase tracking-[0.35em] text-slate-500">{card.label}</p>
                  <p className="mt-3 text-sm font-semibold text-slate-900 break-words">{card.value}</p>
                  <p className="mt-1 text-xs text-slate-500">{card.helper}</p>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Event logs</p>
                  <h2 className="text-2xl font-semibold text-slate-900">Latest checks</h2>
                </div>
                <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Latest first</p>
              </div>

              {logs.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-10 text-center text-sm text-slate-500">
                  Logs populate once you run “Check now”.
                </div>
              ) : (
                <div className="mt-6 space-y-4">
                  {sortedLogs.map((log, index) => (
                    <div key={`${log.timestamp}-${log.newHash}`}>
                      <button
                        type="button"
                        onClick={() => setSelectedLogId((prev) => (prev === log.id ? null : log.id))}
                        className={`w-full rounded-2xl border px-4 py-4 text-left transition ${
                          index === selectedLogIndex ? "border-emerald-400 bg-emerald-50" : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Entry</p>
                          <p className="text-sm font-semibold text-slate-900">{sortedLogs.length - index}</p>
                          <span className="text-xs uppercase tracking-[0.35em] text-slate-500 lg:hidden">Website</span>
                          <p className="text-base font-semibold text-slate-900">{log.url}</p>
                          <span className="text-xs uppercase tracking-[0.35em] text-slate-500">Status</span>
                          <span className={statusPill(log.status)}>{log.status}</span>
                          <span className="text-xs uppercase tracking-[0.35em] text-slate-500">Timestamp</span>
                          <p className="text-xs text-slate-500">{formatTimestamp(log.timestamp)}</p>
                          <span className="text-xs uppercase tracking-[0.35em] text-slate-500">AI confidence</span>
                          <p className="text-xs text-slate-500">{log.ml?.confidence?.toFixed(2) ?? "0.00"}</p>
                        </div>
                        <div className="mt-3 grid gap-3 text-[11px] text-slate-500 sm:grid-cols-2">
                          <div>
                            <p className="uppercase tracking-[0.3em] text-slate-400">Old hash</p>
                            <p className="font-mono break-all text-slate-700">{log.oldHash}</p>
                          </div>
                          <div>
                            <p className="uppercase tracking-[0.3em] text-slate-400">New hash</p>
                            <p className="font-mono break-all text-slate-700">{log.newHash}</p>
                          </div>
                        </div>
                      </button>

                      {selectedLogId === log.id && (
                        <div
                          ref={detailRef}
                          className="mt-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-5 text-sm text-slate-700 shadow-sm"
                        >
                          <p className="text-[10px] uppercase tracking-[0.35em] text-slate-500">Detailed audit summary</p>
                          <div className="mt-3 grid gap-5 sm:grid-cols-2">
                            <div>
                              <p className="uppercase tracking-[0.3em] text-slate-400">Blockchain ID</p>
                              <p className="mt-1 font-mono text-[11px] text-slate-900">{log.transactionId || "n/a"}</p>
                            </div>
                            <div>
                              <p className="uppercase tracking-[0.3em] text-slate-400">ML attack</p>
                              <p className="mt-1 text-[11px] text-slate-700">{log.ml?.attackType || "none"}</p>
                              <p className="text-[11px] text-slate-500">Confidence {log.ml?.confidence?.toFixed(2) ?? "0.00"}</p>
                            </div>
                            <div>
                              <p className="uppercase tracking-[0.3em] text-slate-400">Status</p>
                              <p className="mt-1 text-sm font-semibold text-slate-900">{log.status}</p>
                            </div>
                            <div>
                              <p className="uppercase tracking-[0.3em] text-slate-400">Feedback</p>
                              <p className="mt-1 text-[11px] text-slate-700">{log.feedback || "not reviewed"}</p>
                              <div className="mt-2 flex gap-2">
                                <button
                                  onClick={() => handleFeedback("false-positive")}
                                  disabled={feedbackLoading}
                                  className="flex-1 rounded-2xl border border-slate-300 bg-white px-3 py-2 text-[11px] font-semibold text-slate-700 disabled:opacity-60"
                                  type="button"
                                >
                                  Mark false positive
                                </button>
                                <button
                                  onClick={() => handleFeedback("confirmed")}
                                  disabled={feedbackLoading}
                                  className="flex-1 rounded-2xl border border-rose-300 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-600 disabled:opacity-60"
                                  type="button"
                                >
                                  Confirm attack
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white/90 p-6 text-sm text-slate-600">
              Every entry keeps the URL, hashes, timestamp, and blockchain reference so your research log stays searchable and verifiable.
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
