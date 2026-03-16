import { useEffect, useMemo, useRef, useState } from "react";

const formatTimestamp = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  });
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
      setMessage("Please provide a website URL before starting." );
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

  const statusClass = useMemo(() => {
    return status.status === "defaced"
      ? "bg-rose-100 text-rose-700 border-rose-200"
      : "bg-emerald-100 text-emerald-700 border-emerald-200";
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

  useEffect(() => {
    if (selectedLog && detailRef.current) {
      detailRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [selectedLog]);

  const statusPill = (value) =>
    value === "defaced"
      ? "inline-flex items-center rounded-full bg-rose-100 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-rose-700"
      : "inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-emerald-700";

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 via-white to-slate-100 py-10">
      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.4em] text-slate-500">Research Prototype</p>
          <h1 className="text-2xl font-semibold text-slate-900">
            Blockchain-Based Website Defacement Detection System
          </h1>
        </div>
        <nav className="flex gap-3 text-xs uppercase tracking-[0.4em] text-slate-600">
          <button
            onClick={() => setView("dashboard")}
            className={`rounded-full border px-4 py-2 ${view === "dashboard" ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white"}`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setView("logs")}
            className={`rounded-full border px-4 py-2 ${view === "logs" ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white"}`}
          >
            Logs
          </button>
        </nav>
      </header>

      {view === "dashboard" ? (
        <section className="space-y-6">
          <div className="card space-y-4">
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-slate-500">Website URL</p>
              <input
                type="url"
                value={urlInput}
                onChange={(event) => setUrlInput(event.target.value)}
                placeholder="https://example.com"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={handleMonitor}
                disabled={isMonitoring}
                className="inline-flex items-center justify-center rounded-full border border-slate-900 bg-slate-900 px-6 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {isMonitoring ? "Recording..." : "Start Monitoring"}
              </button>
              <button
                onClick={handleCheck}
                disabled={isChecking}
                className="inline-flex items-center justify-center rounded-full border border-transparent bg-emerald-600 px-6 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-white transition hover:bg-emerald-500 disabled:opacity-60"
              >
                {isChecking ? "Checking..." : "Check Now"}
              </button>
            </div>
            {message && <p className="text-sm text-slate-600">{message}</p>}
          </div>
          <div className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Monitoring status</h2>
              <span className={`rounded-full border px-4 py-1 text-xs font-semibold uppercase ${statusClass}`}>{statusLabel}</span>
            </div>
            <div className="space-y-3 text-sm text-slate-600">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Baseline hash</p>
                <p className="break-all text-xs font-mono text-slate-900">{status.baselineHash || "—"}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Current hash</p>
                <p className="break-all text-xs font-mono text-slate-900">{status.currentHash || "—"}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Last checked</p>
                <p className="text-sm font-medium text-slate-900">{formatTimestamp(status.lastChecked)}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Blockchain ID</p>
                <p className="text-sm font-medium text-slate-900">
                  {status.status === "defaced" && status.transactionId ? status.transactionId : "—"}
                </p>
              </div>
            </div>
          </div>
          <div className="card">
            <p className="text-sm text-slate-600">
              This research flow captures hashes, statuses, and mock blockchain records to make it easy to switch to a real Web3 logger later.
            </p>
          </div>
        </section>
      ) : (
        <section className="space-y-6">
          <div className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Event logs</h2>
              <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Latest first</p>
            </div>
            {selectedLog && (
              <div
                ref={detailRef}
                className="rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-50 via-white to-slate-50/80 px-4 py-3 text-sm text-slate-700 shadow-lg"
              >
                <p className="text-[10px] uppercase tracking-[0.4em] text-slate-400">Detailed audit summary</p>
                <h3 className="mt-2 text-lg font-semibold text-slate-900">{selectedLog.url}</h3>
                <p className="text-[11px] text-slate-600">
                  {formatTimestamp(selectedLog.timestamp)} · {selectedLog.status?.toUpperCase()}
                </p>
                <div className="mt-3 grid gap-3 text-[11px] text-slate-800 sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Old hash</p>
                    <p className="font-mono text-[11px] break-all">{selectedLog.oldHash}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">New hash</p>
                    <p className="font-mono text-[11px] break-all">{selectedLog.newHash}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Transaction ID</p>
                    <p className="text-[11px] break-all text-slate-600">{selectedLog.transactionId || "n/a"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Status</p>
                    <div className="mt-1">
                      <span className={statusPill(selectedLog.status)}>{selectedLog.status}</span>
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">ML attack</p>
                    <p className="text-[11px] text-slate-600">{selectedLog.ml?.attackType || "none"}</p>
                    <p className="text-[11px] text-slate-500">Confidence {selectedLog.ml?.confidence?.toFixed(2) ?? "0.00"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Feedback</p>
                    <p className="text-[11px] text-slate-600">{selectedLog.feedback || "not reviewed"}</p>
                    <div className="mt-2 flex flex-wrap gap-2 text-[10px]">
                      <button
                        onClick={() => handleFeedback("false-positive")}
                        disabled={feedbackLoading}
                        className="rounded-full border border-slate-300 px-3 py-1 font-semibold text-slate-700 disabled:opacity-60"
                      >
                        Mark false positive
                      </button>
                      <button
                        onClick={() => handleFeedback("confirmed")}
                        disabled={feedbackLoading}
                        className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 font-semibold text-rose-700 disabled:opacity-60"
                      >
                        Confirm attack
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {logs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500">
                Logs populate once you run “Check Now”.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-xs text-slate-600">
                  <thead className="hidden lg:table-header-group">
                    <tr className="text-[11px] uppercase tracking-[0.3em] text-slate-400">
                      <th className="px-3 py-2 font-semibold">#</th>
                      <th className="px-3 py-2 font-semibold">Website</th>
                      <th className="px-3 py-2 font-semibold">Old hash</th>
                      <th className="px-3 py-2 font-semibold">New hash</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold">Timestamp</th>
                      <th className="px-3 py-2 font-semibold">AI</th>
                    </tr>
                  </thead>
                  <tbody className="space-y-3 lg:space-y-0">
                    {sortedLogs.map((log, index) => (
                      <tr
                        key={`${log.timestamp}-${log.newHash}`}
                        onClick={() => setSelectedLogId(log.id)}
                        className={`block rounded-2xl border border-slate-200 bg-white p-4 text-[12px] shadow-sm transition hover:border-slate-300 hover:shadow-lg lg:table-row lg:border-0 lg:bg-transparent lg:p-0 ${
                          index === selectedLogIndex ? "ring-2 ring-emerald-200" : ""
                        }`}
                      >
                        <td className="block lg:table-cell">
                          <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400 lg:hidden">Entry</p>
                          <p className="font-semibold text-slate-900">{sortedLogs.length - index}</p>
                        </td>
                        <td className="mt-3 block lg:mt-0 lg:table-cell">
                          <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400 lg:hidden">Website</p>
                          <p className="font-semibold text-slate-900">{log.url}</p>
                        </td>
                        <td className="mt-3 block lg:mt-0 lg:table-cell">
                          <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400 lg:hidden">Old hash</p>
                          <p className="font-mono text-[10px] text-slate-600 break-all">{log.oldHash}</p>
                        </td>
                        <td className="mt-3 block lg:mt-0 lg:table-cell">
                          <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400 lg:hidden">New hash</p>
                          <p className="font-mono text-[10px] text-slate-600 break-all">{log.newHash}</p>
                        </td>
                        <td className="mt-3 block lg:mt-0 lg:table-cell">
                          <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400 lg:hidden">Status</p>
                          <span className={statusPill(log.status)}>{log.status}</span>
                        </td>
                        <td className="mt-3 block lg:mt-0 lg:table-cell">
                          <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400 lg:hidden">Timestamp</p>
                          <p className="text-[11px] text-slate-600">{formatTimestamp(log.timestamp)}</p>
                        </td>
                        <td className="mt-3 block lg:mt-0 lg:table-cell">
                          <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400 lg:hidden">AI flag</p>
                          <div className="space-y-1">
                            <span className={statusPill(log.ml?.isMalicious ? "defaced" : "safe")}>{log.ml?.isMalicious ? "Alert" : "Clean"}</span>
                            <p className="text-[10px] text-slate-500">{log.ml?.confidence?.toFixed(2) ?? "0.00"}</p>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="card">
            <p className="text-sm text-slate-600">
              Each row preserves the monitored URL, both hashes, status, timestamp, and blockchain reference so the research log stays readable.
            </p>
          </div>
        </section>
      )}
      <footer className="text-center text-xs text-slate-500">
        This is a research prototype for Website Defacement Detection using Blockchain-Based Logging.
      </footer>
    </div>
  </div>
  );
}
