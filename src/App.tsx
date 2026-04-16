import "@dev-agents/sdk-client/styles/base";
import { agentQueryClient, call, uploadFile } from "@dev-agents/sdk-client";
import { getUserTimeZone } from "@dev-agents/sdk-shared";
import { QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useState, useEffect, useCallback, useRef, createContext, useContext, Component } from "react";
import type { ReactNode, ErrorInfo } from "react";

dayjs.extend(utc);
dayjs.extend(timezone);
import {
  Trophy, Users, Clock, Tv, Cloud, Newspaper, Award, Shield, Gavel,
  ChevronRight, Star, Crown, Flag, Settings, Plus, Trash2, X, Upload,
  Shuffle, Play, ChevronDown, ChevronUp, BookOpen, ExternalLink,
  MessageCircle, BarChart3, GitCompare, Bell, MapPin, Send, TrendingUp,
  HelpCircle, Info, Zap, Layout, History, Pencil, AlertTriangle, BellOff,
  ListOrdered, RefreshCw, Search, Filter, Video, Landmark, Calendar,
} from "lucide-react";
import type {
  getPatrons, initializePatrons, updatePatron, uploadPatronPhoto, addPatron, deletePatron,
  getDraft, saveDraft, addDraftPick, removeDraftPick, cutGolfer,
  getScores, getTeamStandings, getChampionshipStandings,
  getHistory, initializeHistory, addHistoryRecord,
  getRules, addRule, updateRule, deleteRule, renumberRules,
  getRulings, addRequest, addRuling,
  getWeather, getNews, getMastersField, getTvSchedule,
  getSetting, setSetting, uploadSettingPhoto,
  getTextOfTournament, saveTextOfTournament, uploadTotImage,
  fetchLiveScores, fetchGolferHeadshots,
  getComments, postComment,
  getHoleScores,
  getGolferStats, getGolferHistoricalStats, fetchMissingGolferHistories, clearGolferHistoryCache, getPatronDashboard,
  getCourseData,
  getBets, createBet, respondToBet, cancelBet, settleBet,
  getTournamentPhotos, uploadTournamentPhoto, deleteTournamentPhoto,
  getChallenges, resolveChallenge,
  getNotificationPrefs, saveNotificationPrefs,
  checkIsCommissioner,
  startNewSeason,
  clearCache,
  getGuideContent,
  getAppLinks,
  exportSeasonData,
} from "./server";

interface RenderContext {
  type: "widget" | "app" | "feed_item";
  data?: unknown;
}

// ========== CURRENT YEAR (dynamic fallback) ==========
const FALLBACK_YEAR = String(dayjs().tz(getUserTimeZone()).year());

// ========== MASTERS THEME COLORS ==========
const MASTERS_GREEN = "#006747";
const MASTERS_DARK_GREEN = "#004d35";
const MASTERS_YELLOW = "#FFF44F";
const MASTERS_GOLD = "#c8a951";
const MASTERS_CREAM = "#f5e7c1";
const MASTERS_RED = "#c41e3a";

// ========== TOAST NOTIFICATION SYSTEM ==========
interface Toast {
  id: number;
  message: string;
  type: "error" | "success" | "info";
}

const ToastContext = createContext<{
  showToast: (message: string, type?: "error" | "success" | "info") => void;
}>({ showToast: () => {} });

function useToast() {
  return useContext(ToastContext);
}

function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: "error" | "success" | "info" = "error") => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type }].slice(-3));
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Toast container */}
      {toasts.length > 0 && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] flex flex-col gap-2 w-[90vw] max-w-md pointer-events-none" style={{ marginTop: "env(safe-area-inset-top, 0px)" }}>
          {toasts.map(toast => (
            <div
              key={toast.id}
              className="pointer-events-auto rounded-lg px-4 py-3 shadow-lg flex items-start gap-2 animate-in fade-in slide-in-from-top-2"
              style={{
                backgroundColor: toast.type === "error" ? "#fef2f2" : toast.type === "success" ? "#f0fdf4" : "#eff6ff",
                border: `1px solid ${toast.type === "error" ? "#fecaca" : toast.type === "success" ? "#bbf7d0" : "#bfdbfe"}`,
                color: toast.type === "error" ? "#991b1b" : toast.type === "success" ? "#166534" : "#1e40af",
              }}
            >
              <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" style={{
                color: toast.type === "error" ? MASTERS_RED : toast.type === "success" ? MASTERS_GREEN : "#2563eb",
              }} />
              <span className="text-sm font-medium flex-1">{toast.message}</span>
              <button
                onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
                className="flex-shrink-0 p-0.5 rounded hover:bg-black/5 transition-colors"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

// ========== ERROR BOUNDARY ==========
class ErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: ReactNode; fallback?: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }

  override render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="flex flex-col items-center justify-center min-h-[200px] p-6 text-center">
          <AlertTriangle size={32} style={{ color: MASTERS_RED }} />
          <h2 className="text-lg font-bold mt-3" style={{ color: MASTERS_GREEN, fontFamily: "'Playfair Display', serif" }}>
            Something went wrong
          </h2>
          <p className="text-sm text-muted-foreground mt-2 max-w-xs">
            The app ran into a problem. Try refreshing the page to get back on track.
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            className="mt-4 px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors"
            style={{ backgroundColor: MASTERS_GREEN }}
          >
            Refresh Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// ========== MUTATION ERROR HELPER ==========
function useMutationErrorHandler() {
  const { showToast } = useToast();
  return useCallback((error: Error, context?: string) => {
    console.error(`Mutation error${context ? ` (${context})` : ""}:`, error);
    const message = error instanceof Error ? error.message : "Something went wrong";
    // Make error messages more user-friendly
    if (message.includes("Only the Commissioner")) {
      showToast("Only the Commissioner can do that.", "error");
    } else if (message.includes("fetch") || message.includes("network") || message.includes("Failed to fetch")) {
      showToast("Couldn't reach the server. Check your connection and try again.", "error");
    } else {
      showToast(context ? `${context}: ${message}` : `Something went wrong. Please try again.`, "error");
    }
  }, [showToast]);
}

// ========== QUERY ERROR DISPLAY ==========
function QueryError({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
      <AlertTriangle size={24} style={{ color: MASTERS_RED }} />
      <p className="text-sm text-muted-foreground mt-2">
        {message || "Couldn't load this data right now."}
      </p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-3 px-3 py-1.5 rounded-lg text-xs font-medium text-white flex items-center gap-1.5 transition-colors"
          style={{ backgroundColor: MASTERS_GREEN }}
        >
          <RefreshCw size={12} />
          Try Again
        </button>
      )}
    </div>
  );
}

// ========== CONFIRM DIALOG ==========
function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel, destructive }: {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4" style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
      <div className="bg-card rounded-xl shadow-2xl max-w-sm w-full overflow-hidden animate-in fade-in zoom-in-95">
        <div className="p-5">
          <h3 className="text-base font-bold mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>{title}</h3>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
        <div className="flex border-t border-border">
          <button onClick={onCancel} className="flex-1 py-3 text-sm font-medium text-muted-foreground hover:bg-muted transition-colors">
            Cancel
          </button>
          <button onClick={onConfirm}
            className="flex-1 py-3 text-sm font-bold text-white transition-colors"
            style={{ backgroundColor: destructive ? "#c41e3a" : "#006747" }}>
            {confirmLabel || "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ========== IMAGE COMPRESSION ==========
async function compressImage(file: File, maxWidth = 1200, maxHeight = 1200, quality = 0.8): Promise<File> {
  // Skip non-image files or small files (under 500KB)
  if (!file.type.startsWith("image/") || file.size < 500 * 1024) {
    return file;
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;

      // Calculate new dimensions maintaining aspect ratio
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) { resolve(file); return; }
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            // If compression didn't help, use original
            resolve(file);
          } else {
            const compressed = new File([blob], file.name, { type: "image/jpeg", lastModified: Date.now() });
            console.log(`compressImage: ${file.name} ${(file.size / 1024).toFixed(0)}KB → ${(compressed.size / 1024).toFixed(0)}KB (${width}x${height})`);
            resolve(compressed);
          }
        },
        "image/jpeg",
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file); // Fall back to original on error
    };
    img.src = url;
  });
}

const DEFAULT_LINKS: Record<string, { label: string; url: string }> = {
  link_amen_corner: { label: "Amen Corner Live", url: "https://www.masters.com/en_US/watch/amen_corner.html" },
  link_featured_groups: { label: "Featured Groups", url: "https://www.masters.com/en_US/watch/featured_groups.html" },
  link_holes_4_5_6: { label: "Holes 4, 5 & 6", url: "https://www.masters.com/en_US/watch/holes_4_5_6.html" },
  link_holes_15_16: { label: "Holes 15 & 16", url: "https://www.masters.com/en_US/watch/holes_15_16.html" },
  link_main_broadcast: { label: "Main Broadcast", url: "https://www.masters.com/en_US/watch/index.html" },
  link_owgr: { label: "Official World Golf Rankings", url: "https://www.owgr.com/ranking" },
  link_course_tour: { label: "Hole-By-Hole Flyovers", url: "https://progolfweekly.com/augusta-national-the-course-tour/" },
};


// ========== LOADING ICON ==========
function LoadingIcon({ className }: { className?: string }) {
  return (
    <svg className={`animate-spin w-5 h-5 ${className || ""}`} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-50" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  );
}

// ========== LOADING SKELETONS ==========
function SkeletonCard({ height = 80 }: { height?: number }) {
  return (
    <div className="rounded-xl border border-border overflow-hidden animate-pulse">
      <div className="bg-muted" style={{ height }} />
    </div>
  );
}

function SkeletonPage({ cards = 4, cardHeight = 80 }: { cards?: number; cardHeight?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: cards }, (_, i) => (
        <SkeletonCard key={i} height={cardHeight} />
      ))}
    </div>
  );
}

// ========== AMEN CORNER PIN FLAGS (11, 12, 13) ==========
function AmenCornerFlags({ flagHeight = 48 }: { flagHeight?: number }) {
  const holes = [11, 12, 13];
  const delays = [0, 0.5, 1.0];
  const angles = [-8, 0, 8]; // Fan outward like flags planted in the ground
  return (
    <div className="flex items-end justify-center" style={{ gap: "2px" }}>
      <style>{`
        @keyframes amenFlagWave {
          0%, 100% { transform: skewY(0deg) scaleX(1); }
          15% { transform: skewY(-3deg) scaleX(0.94); }
          30% { transform: skewY(2.5deg) scaleX(1.04); }
          50% { transform: skewY(-2deg) scaleX(0.96); }
          70% { transform: skewY(1.5deg) scaleX(1.02); }
          85% { transform: skewY(-1deg) scaleX(0.98); }
        }
        @keyframes amenFlagSway {
          0%, 100% { transform: rotate(0deg); }
          20% { transform: rotate(2deg); }
          40% { transform: rotate(-1.5deg); }
          60% { transform: rotate(1deg); }
          80% { transform: rotate(-0.5deg); }
        }
      `}</style>
      {holes.map((hole, i) => {
        const w = flagHeight * 0.65;
        const h = flagHeight;
        const poleX = w * 0.18;
        const flagW = w * 0.72;
        const flagH = h * 0.36;
        const angle = angles[i]!;
        return (
          <div key={hole} className="inline-flex flex-col items-center" style={{
            transform: `rotate(${angle}deg)`,
            transformOrigin: "bottom center",
          }}>
            <div style={{
              animation: `amenFlagSway 4s ease-in-out ${delays[i]}s infinite`,
              transformOrigin: "bottom center",
            }}>
              <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
                <defs>
                  <linearGradient id={`poleShine-${hole}`} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#FFD700" stopOpacity="0.7" />
                    <stop offset="40%" stopColor="#FFF8DC" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="#B8860B" stopOpacity="0.3" />
                  </linearGradient>
                </defs>
                {/* Gold pole */}
                <line x1={poleX} y1={3} x2={poleX} y2={h - 3}
                  stroke="#DAA520" strokeWidth={2.5} strokeLinecap="round" />
                <line x1={poleX} y1={3} x2={poleX} y2={h - 3}
                  stroke={`url(#poleShine-${hole})`} strokeWidth={2.5} strokeLinecap="round" />
                {/* Gold ball topper */}
                <circle cx={poleX} cy={3.5} r={2.5} fill="#FFD700" stroke="#B8860B" strokeWidth={0.5} />
                {/* Red flag with wave animation */}
                <g style={{
                  animation: `amenFlagWave 3s ease-in-out ${delays[i]}s infinite`,
                  transformOrigin: `${poleX}px ${flagH / 2 + 6}px`,
                }}>
                  <path
                    d={`M${poleX} 6 L${poleX + flagW} ${flagH * 0.5 + 6} L${poleX} ${flagH + 6} Z`}
                    fill="#c41e3a"
                    stroke="#9b1b30"
                    strokeWidth={0.5}
                  />
                  {/* White hole number */}
                  <text
                    x={poleX + flagW * 0.38}
                    y={flagH * 0.55 + 6}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={flagH * 0.44}
                    fontWeight="bold"
                    fill="white"
                    fontFamily="'Playfair Display', serif"
                  >
                    {hole}
                  </text>
                </g>
                {/* Ground dot */}
                <circle cx={poleX} cy={h - 2} r={2} fill="#2d5a3d" />
              </svg>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ========== NOTIFICATION BANNER ==========
function NotificationBanner() {
  const [notifications, setNotifications] = useState<Array<{ id: number; message: string; type: string }>>([]);
  const [dismissed, setDismissed] = useState<Set<number>>(new Set());
  const prevDataRef = useRef<{ champLeader?: string; teamLeader?: string; lastUpdate?: string; wdGolfers?: Set<string> }>({});

  const { data: champData } = useQuery({
    queryKey: ["championshipStandings"],
    queryFn: () => call<typeof getChampionshipStandings>("getChampionshipStandings", {}),
    refetchInterval: 60000,
    staleTime: 55000,
    refetchIntervalInBackground: false,
  });
  const { data: teamData } = useQuery({
    queryKey: ["teamStandings"],
    queryFn: () => call<typeof getTeamStandings>("getTeamStandings", {}),
    refetchInterval: 60000,
    staleTime: 55000,
    refetchIntervalInBackground: false,
  });
  const { data: scoresData } = useQuery({
    queryKey: ["scores"],
    queryFn: () => call<typeof getScores>("getScores", {}),
    refetchInterval: 60000,
    staleTime: 55000,
    refetchIntervalInBackground: false,
  });
  useEffect(() => {
    const newNotifs: Array<{ id: number; message: string; type: string }> = [];
    const prev = prevDataRef.current;

    // Check for lead changes in championship
    const champLeader = champData?.standings?.[0];
    if (champLeader?.bestGolferScore !== null && champLeader?.patronName && prev.champLeader && prev.champLeader !== champLeader.patronName) {
      newNotifs.push({
        id: Date.now(),
        message: `${champLeader.patronName} has taken the lead in the Quest for the Vest!`,
        type: "champ",
      });
    }
    if (champLeader?.patronName) prev.champLeader = champLeader.patronName;

    // Check for lead changes in team competition
    const teamLeader = teamData?.standings?.[0];
    if (teamLeader?.teamScore !== null && teamLeader?.patronName && prev.teamLeader && prev.teamLeader !== teamLeader.patronName) {
      newNotifs.push({
        id: Date.now() + 1,
        message: `${teamLeader.patronName} now leads the Team Competition!`,
        type: "team",
      });
    }
    if (teamLeader?.patronName) prev.teamLeader = teamLeader.patronName;

    // Check for withdrawals/DQ
    const currentWDs = new Set((scoresData?.scores ?? []).filter(s => s.status === "WD" || s.status === "DQ").map(s => s.golferName));
    if (prev.wdGolfers) {
      for (const name of currentWDs) {
        if (!prev.wdGolfers.has(name)) {
          newNotifs.push({
            id: Date.now() + 3 + newNotifs.length,
            message: `${name} has withdrawn from the tournament!`,
            type: "wd",
          });
        }
      }
    }
    prev.wdGolfers = currentWDs;

    // Check for score updates
    const scoreCount = scoresData?.scores?.length ?? 0;
    const updateKey = scoresData?.scores?.map(s => `${s.golferName}:${s.toPar}`).join(",") ?? "";
    if (prev.lastUpdate && prev.lastUpdate !== updateKey && scoreCount > 0) {
      newNotifs.push({
        id: Date.now() + 2,
        message: "Scores have been updated!",
        type: "scores",
      });
    }
    prev.lastUpdate = updateKey;

    if (newNotifs.length > 0) {
      setNotifications(old => [...newNotifs, ...old].slice(0, 5));
    }
  }, [champData, teamData, scoresData]);

  const visibleNotifs = notifications.filter(n => !dismissed.has(n.id));
  if (visibleNotifs.length === 0) return null;

  return (
    <div className="space-y-2 mb-4">
      {visibleNotifs.slice(0, 3).map(n => (
        <div key={n.id} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm animate-in fade-in slide-in-from-top-2"
          style={{
            backgroundColor: n.type === "champ" ? "rgba(255,244,79,0.15)" : n.type === "wd" ? "rgba(196,30,58,0.1)" : n.type === "team" ? "rgba(0,103,71,0.1)" : "rgba(0,103,71,0.05)",
            border: `1px solid ${n.type === "champ" ? "rgba(255,244,79,0.3)" : n.type === "wd" ? "rgba(196,30,58,0.3)" : "rgba(0,103,71,0.2)"}`,
          }}>
          {n.type === "wd" ? <AlertTriangle size={14} style={{ color: MASTERS_RED, flexShrink: 0 }} /> :
          <Bell size={14} style={{ color: n.type === "champ" ? MASTERS_GOLD : MASTERS_GREEN, flexShrink: 0 }} />}
          <span className="flex-1 text-xs">{n.message}</span>
          <button onClick={() => setDismissed(old => new Set([...old, n.id]))} className="p-0.5 rounded hover:bg-muted transition-colors">
            <X size={12} className="text-muted-foreground" />
          </button>
        </div>
      ))}
    </div>
  );
}

// ========== VEST ICON ==========
function VestIcon({ size = 40 }: { size?: number }) {
  return (
    <div
      className="inline-flex items-center justify-center overflow-hidden flex-shrink-0"
      style={{
        width: size,
        height: size,
        borderRadius: "8px",
        backgroundColor: MASTERS_YELLOW,
      }}
    >
      <img
        src="static/home-icon.jpeg"
        alt="Home"
        width={size}
        height={size}
        className="object-cover"
        onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
      />
    </div>
  );
}

// ========== DATA INITIALIZATION HOOK ==========
function useInitialize() {
  const queryClient = useQueryClient();
  const onMutationError = useMutationErrorHandler();
  const { data: patronData } = useQuery({
    queryKey: ["patrons"],
    queryFn: () => call<typeof getPatrons>("getPatrons", {}),
  });
  const initPatrons = useMutation({
    mutationFn: () => call<typeof initializePatrons>("initializePatrons", {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["patrons"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't initialize patrons"),
  });
  const initHistory2 = useMutation({
    mutationFn: () => call<typeof initializeHistory>("initializeHistory", {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["history"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't initialize history"),
  });
  useEffect(() => {
    if (patronData && patronData.patrons.length === 0) {
      console.log("Auto-initializing patrons and history");
      initPatrons.mutate();
      initHistory2.mutate();
    }
  }, [patronData]);
}

// ========== NAVIGATION TABS ==========
type TabId = "home" | "draft" | "leaderboard" | "dashboard" | "chat" | "masters" | "guide" | "admin";

const TABS: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
  { id: "home", label: "Home", icon: <VestIcon size={24} /> },
  { id: "draft", label: "Draft", icon: <Users size={18} /> },
  { id: "leaderboard", label: "Leaders", icon: <Award size={18} /> },
  { id: "dashboard", label: "Stats", icon: <BarChart3 size={18} /> },
  { id: "chat", label: "Chat", icon: <MessageCircle size={18} /> },
  { id: "masters", label: "Masters", icon: <Star size={18} /> },
  { id: "guide", label: "Guide", icon: <HelpCircle size={18} /> },
];

// ========== AUGUSTA-STYLE SCOREBOARD ==========
function AugustaScoreboard({ title, rows, animated = false }: {
  title: string;
  rows: Array<{ name: string; score: string; highlight?: boolean }>;
  animated?: boolean;
}) {
  // Authentic Masters Augusta National scoreboard colors
  const scoreRed = "#8b1a2b";    // dark red for under par (like the real board)
  const scoreGreen = "#1a6b3c";  // dark green for over par
  const borderThick = "#222";    // thick black borders

  return (
    <div className="overflow-hidden" style={{
      border: `3px solid ${borderThick}`,
      borderRadius: "2px",
      boxShadow: "0 6px 24px rgba(0,0,0,0.3)",
      background: "#ffffff",
    }}>
      <style>{`
        @keyframes scoreboardSlideIn {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      {/* Title header */}
      <div style={{
        background: MASTERS_GREEN,
        padding: "10px 16px",
        borderBottom: `3px solid ${borderThick}`,
        textAlign: "center",
      }}>
        <h3 style={{
          fontFamily: "'Playfair Display', Georgia, serif",
          fontWeight: 900,
          fontSize: "18px",
          color: "#ffffff",
          letterSpacing: "0.12em",
          textTransform: "uppercase",
        }}>
          {title}
        </h3>
      </div>
      {/* Player rows */}
      <div>
        {rows.map((row, i) => (
          <div key={row.name}
            className="flex items-center"
            style={{
              background: "#ffffff",
              borderBottom: `2px solid ${borderThick}`,
              minHeight: "40px",
              ...(animated ? {
                animation: `scoreboardSlideIn 0.3s ease-out ${i * 0.04}s both`,
              } : {}),
            }}>
            {/* Position number in its own cell */}
            {animated && (
              <div style={{
                width: "32px",
                minWidth: "32px",
                textAlign: "center",
                borderRight: `2px solid ${borderThick}`,
                alignSelf: "stretch",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}>
                <span style={{
                  fontFamily: "'Courier New', monospace",
                  fontWeight: 800,
                  fontSize: "12px",
                  color: "#555",
                }}>{i + 1}</span>
              </div>
            )}
            {/* Player name */}
            <div style={{
              flex: 1,
              padding: "6px 12px",
              borderRight: `2px solid ${borderThick}`,
              alignSelf: "stretch",
              display: "flex",
              alignItems: "center",
            }}>
              <span style={{
                fontFamily: "'Playfair Display', Georgia, serif",
                fontWeight: 900,
                fontSize: "14px",
                color: "#1a1a1a",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}>
                {row.name}
              </span>
            </div>
            {/* Score — wooden flip-tile style */}
            <div style={{
              width: "58px",
              minWidth: "58px",
              alignSelf: "stretch",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "4px",
            }}>
              <div style={{
                width: "42px",
                height: "28px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "linear-gradient(180deg, #f5f0e4 0%, #e8dfc8 40%, #ddd4bc 100%)",
                border: "1.5px solid #a89878",
                borderRadius: "3px",
                boxShadow: "0 2px 3px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.6)",
              }}>
                <span style={{
                  fontFamily: "'Courier New', monospace",
                  fontWeight: 900,
                  fontSize: "15px",
                  color: row.score.startsWith("-") ? scoreRed
                    : row.score === "E" ? "#1a1a1a"
                    : row.score.startsWith("+") ? scoreGreen
                    : row.score === "--" ? "#999" : scoreGreen,
                  textShadow: "0 1px 0 rgba(255,255,255,0.4)",
                }}>
                  {row.score}
                </span>
              </div>
            </div>
          </div>
        ))}
        {rows.length === 0 && (
          <div className="text-center py-8" style={{ background: "#ffffff" }}>
            <p className="text-sm font-medium" style={{ color: "#999" }}>Awaiting live scores</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ========== DRAFT RANDOMIZER ==========
function DraftRandomizer({ patronNames, onComplete }: {
  patronNames: string[];
  onComplete: (order: string[]) => void;
}) {
  const [isRunning, setIsRunning] = useState(false);
  const [currentDisplay, setCurrentDisplay] = useState<string[]>([]);
  const [isComplete, setIsComplete] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const runRandomizer = useCallback(() => {
    setIsRunning(true);
    setIsComplete(false);
    setCurrentDisplay([]);
    let count = 0;
    const maxIterations = 30;
    intervalRef.current = setInterval(() => {
      count++;
      const shuffled = [...patronNames].sort(() => Math.random() - 0.5);
      setCurrentDisplay(shuffled);
      if (count >= maxIterations) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        setIsRunning(false);
        setIsComplete(true);
        onComplete(shuffled);
      }
    }, 100 + count * 20);
  }, [patronNames, onComplete]);

  return (
    <div className="rounded-xl p-6 text-center" style={{ backgroundColor: MASTERS_DARK_GREEN }}>
      <h3 className="text-lg font-bold mb-4" style={{ color: MASTERS_YELLOW, fontFamily: "'Playfair Display', serif" }}>
        Draft Order Randomizer
      </h3>
      {!isRunning && (
        <button
          onClick={runRandomizer}
          className="px-8 py-3 rounded-lg font-bold text-lg transition-all hover:scale-105 active:scale-95"
          style={{ backgroundColor: MASTERS_YELLOW, color: MASTERS_DARK_GREEN }}
        >
          <div className="flex items-center gap-2">
            <Shuffle size={20} />
            {isComplete ? "Re-Randomize Draft Order" : "Randomize Draft Order"}
          </div>
        </button>
      )}
      {isRunning && (
        <div className="space-y-2 mt-4">
          {currentDisplay.map((name, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-2 rounded-lg transition-all bg-green-900/30">
              <span className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                style={{ backgroundColor: MASTERS_YELLOW, color: MASTERS_DARK_GREEN }}>
                {i + 1}
              </span>
              <span className="text-white font-medium">{name}</span>
            </div>
          ))}
        </div>
      )}
      {isComplete && (
        <p className="mt-4 text-sm" style={{ color: MASTERS_YELLOW }}>
          Draft order has been saved!
        </p>
      )}
    </div>
  );
}

// ========== PATRON PHOTO (tap to enlarge) ==========
function PatronPhoto({ src, alt, size = "w-12 h-12" }: { src: string; alt: string; size?: string }) {
  const [enlarged, setEnlarged] = useState(false);
  return (
    <>
      <img src={src} alt={alt} loading="lazy" className={`${size} rounded-lg object-cover cursor-pointer`} onClick={() => setEnlarged(true)} />
      {enlarged && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setEnlarged(false)}>
          <div className="relative" onClick={e => e.stopPropagation()}>
            <img src={src} alt={alt} className="max-w-[80vw] max-h-[80vh] rounded-xl object-contain" />
            <button onClick={() => setEnlarged(false)} className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-lg">
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

// ========== NOTIFICATION PREFERENCES ==========
function NotificationPreferences({ patrons }: { patrons: Array<{ id: number; name: string }> }) {
  const queryClient = useQueryClient();
  const onMutationError = useMutationErrorHandler();
  const { showToast } = useToast();
  const [expanded, setExpanded] = useState(false);
  const [selectedPatron, setSelectedPatron] = useState("");

  const { data: prefsData } = useQuery({
    queryKey: ["notificationPrefs", selectedPatron],
    queryFn: () => call<typeof getNotificationPrefs>("getNotificationPrefs", { patronName: selectedPatron }),
    enabled: expanded && !!selectedPatron,
  });

  const savePrefsMutation = useMutation({
    mutationFn: (params: { patronName: string; leaderChanges?: boolean; scoreUpdates?: boolean; cutsAnnounced?: boolean; withdrawals?: boolean }) =>
      call<typeof saveNotificationPrefs>("saveNotificationPrefs", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notificationPrefs", selectedPatron] });
      showToast("Preferences saved!", "success");
    },
    onError: (error: Error) => onMutationError(error, "Couldn't save notification preferences"),
  });

  const prefs = prefsData?.prefs;
  const togglePref = (key: string, value: boolean) => {
    savePrefsMutation.mutate({ patronName: selectedPatron, [key]: value });
  };

  return (
    <div className="rounded-xl p-[2px]" style={{ background: MASTERS_GREEN }}>
    <div className="rounded-[10px] bg-card overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-4 bg-card hover:bg-muted transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: `${MASTERS_GREEN}15` }}>
            <Bell size={18} style={{ color: MASTERS_GREEN }} />
          </div>
          <span className="text-sm font-bold" style={{ color: MASTERS_GREEN }}>Notification Preferences</span>
        </div>
        <ChevronDown size={18} className={`text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>
      {expanded && (
        <div className="p-4 border-t border-border space-y-3">
          <select value={selectedPatron} onChange={e => setSelectedPatron(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm">
            <option value="">Pick your name...</option>
            {patrons.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
          </select>

          {selectedPatron && prefs && (
            <div className="space-y-2">
              {[
                { key: "leaderChanges", label: "Leader Changes", desc: "When someone takes the lead" },
                { key: "scoreUpdates", label: "Score Updates", desc: "When scores are refreshed" },
                { key: "withdrawals", label: "Withdrawal Alerts", desc: "When a golfer withdraws" },
              ].map(item => (
                <div key={item.key} className="flex items-center justify-between py-1.5">
                  <div>
                    <p className="text-sm">{item.label}</p>
                    <p className="text-[10px] text-muted-foreground">{item.desc}</p>
                  </div>
                  <button
                    onClick={() => togglePref(item.key, !(prefs as any)[item.key])}
                    className="w-10 h-5 rounded-full relative transition-colors"
                    style={{ backgroundColor: (prefs as any)[item.key] ? MASTERS_GREEN : "#ccc" }}>
                    <div className="w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all"
                      style={{ left: (prefs as any)[item.key] ? "calc(100% - 18px)" : "2px" }} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
    </div>
  );
}

// ========== RULINGS ARCHIVE ==========
function RulingsArchive({ rulings }: { rulings: Array<{ id: number; patronName: string; request: string; ruling: string | null; status: string; createdAt: string }> }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "ruled" | "pending">("all");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const filtered = rulings.filter(r => {
    const matchesStatus = statusFilter === "all" || r.status === statusFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q
      || r.patronName.toLowerCase().includes(q)
      || r.request.toLowerCase().includes(q)
      || (r.ruling && r.ruling.toLowerCase().includes(q));
    return matchesStatus && matchesSearch;
  });

  const ruledCount = rulings.filter(r => r.status === "ruled").length;
  const pendingCount = rulings.filter(r => r.status === "pending").length;

  if (rulings.length === 0) return null;

  return (
    <div className="rounded-xl border border-border overflow-hidden">
      <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
        <Gavel size={16} style={{ color: MASTERS_YELLOW }} />
        <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Rulings Archive</h3>
        <span className="text-[10px] px-1.5 py-0.5 rounded-full ml-auto font-medium" style={{ backgroundColor: "rgba(255,244,79,0.2)", color: MASTERS_YELLOW }}>
          {rulings.length} ruling{rulings.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Search & Filter */}
      <div className="px-4 py-3 border-b border-border space-y-2 bg-muted/30">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search rulings by patron, request, or ruling text..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-background text-sm"
          />
        </div>
        <div className="flex gap-2">
          {([
            { value: "all" as const, label: "All", count: rulings.length },
            { value: "ruled" as const, label: "Ruled", count: ruledCount },
            { value: "pending" as const, label: "Pending", count: pendingCount },
          ]).map(f => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={`text-xs px-3 py-1 rounded-full font-medium transition-colors ${
                statusFilter === f.value
                  ? "text-white"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
              style={statusFilter === f.value ? { backgroundColor: MASTERS_GREEN } : undefined}
            >
              {f.label} ({f.count})
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {filtered.length > 0 ? (
        <div className="divide-y divide-border">
          {filtered.map(r => (
            <button
              key={r.id}
              onClick={() => setExpandedId(expandedId === r.id ? null : r.id)}
              className="w-full text-left px-4 py-3 hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold" style={{ color: MASTERS_GREEN }}>{r.patronName}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                  r.status === "ruled" ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400"
                    : "bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-400"
                }`}>{r.status}</span>
                <ChevronDown size={12} className={`ml-auto text-muted-foreground transition-transform ${expandedId === r.id ? "rotate-180" : ""}`} />
              </div>
              <p className={`text-sm ${expandedId === r.id ? "" : "line-clamp-2"}`}>{r.request}</p>
              {expandedId === r.id && r.ruling && (
                <div className="mt-2 p-3 rounded-lg bg-muted/50 border-l-2" style={{ borderColor: MASTERS_GREEN }}>
                  <p className="text-[10px] uppercase tracking-wide font-bold mb-1" style={{ color: MASTERS_GREEN }}>Commissioner's Ruling</p>
                  <p className="text-sm">{r.ruling}</p>
                </div>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="px-4 py-6 text-center text-muted-foreground">
          <Search size={20} className="mx-auto mb-1 opacity-30" />
          <p className="text-xs">No rulings match your search</p>
        </div>
      )}
    </div>
  );
}

// ========== HOME TAB ==========
function HomeTab() {
  const queryClient = useQueryClient();
  const onMutationError = useMutationErrorHandler();
  const { showToast } = useToast();
  const [expandedPatron, setExpandedPatron] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);
  const [confirmMsg, setConfirmMsg] = useState({ title: "", message: "", label: "" });
  const cutGolferMutation = useMutation({
    mutationFn: (params: { pickId: number; isCut: boolean }) =>
      call<typeof cutGolfer>("cutGolfer", params),
    onSuccess: (result: { success: boolean; error?: string } | undefined, variables) => {
      if (result && !result.success) {
        showToast(result.error ?? "Couldn't update cut status", "error");
        return;
      }
      queryClient.invalidateQueries({ queryKey: ["draft"] });
      queryClient.invalidateQueries({ queryKey: ["teamStandings"] });
      showToast(variables.isCut ? "Golfer cut!" : "Cut undone!", "success");
    },
    onError: (error: Error) => onMutationError(error, "Couldn't update cut status"),
  });
  const { data: patronData } = useQuery({
    queryKey: ["patrons"],
    queryFn: () => call<typeof getPatrons>("getPatrons", {}),
  });
  const { data: histData } = useQuery({
    queryKey: ["history"],
    queryFn: () => call<typeof getHistory>("getHistory", {}),
  });
  const { data: vestData } = useQuery({
    queryKey: ["setting", "vest_photo"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "vest_photo" }),
  });
  const { data: championPhotoData } = useQuery({
    queryKey: ["setting", "champion_photo"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "champion_photo" }),
  });
  const { data: tournamentYearData } = useQuery({
    queryKey: ["setting", "tournament_year"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "tournament_year" }),
  });
  const { data: tournamentDatesData } = useQuery({
    queryKey: ["setting", "tournament_dates"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "tournament_dates" }),
  });
  const tournamentYear = tournamentYearData?.value || FALLBACK_YEAR;
  const tournamentDates = tournamentDatesData?.value || "April 9–12";
  const { data: teamData } = useQuery({
    queryKey: ["teamStandings"],
    queryFn: () => call<typeof getTeamStandings>("getTeamStandings", {}),
    refetchInterval: 60000,
    staleTime: 55000,
    refetchIntervalInBackground: false,
  });
  const { data: draftData } = useQuery({
    queryKey: ["draft"],
    queryFn: () => call<typeof getDraft>("getDraft", {}),
  });
  const { data: menuData } = useQuery({
    queryKey: ["setting", "champion_menu"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "champion_menu" }),
  });
  const [showDinner, setShowDinner] = useState(false);
  const { data: champData } = useQuery({
    queryKey: ["championshipStandings"],
    queryFn: () => call<typeof getChampionshipStandings>("getChampionshipStandings", {}),
    refetchInterval: 60000,
    staleTime: 55000,
    refetchIntervalInBackground: false,
  });
  const { data: rulesData } = useQuery({
    queryKey: ["rules"],
    queryFn: () => call<typeof getRules>("getRules", {}),
    enabled: showRules,
  });
  const { data: rulingsData } = useQuery({
    queryKey: ["rulings"],
    queryFn: () => call<typeof getRulings>("getRulings", {}),
    enabled: showRules,
  });
  const [showNotifPrefs, setShowNotifPrefs] = useState(false);
  const [notifPatron, setNotifPatron] = useState("");
  const currentChampion = histData?.history
    ?.filter(h => h.awardType === "champion")
    .sort((a, b) => b.year - a.year)[0];

  // Build golfer headshot lookup
  const golferImageMap = new Map<string, string>();
  for (const pick of draftData?.picks ?? []) {
    if (pick.golferImageUrl) {
      golferImageMap.set(pick.golferName.toLowerCase(), pick.golferImageUrl);
    }
  }

  const fmtPar = (v: number | null) => v === null ? "--" : v > 0 ? `+${v}` : v === 0 ? "E" : `${v}`;

  // Compute win counts per patron
  const winCounts = new Map<string, { champ: number; team: number; text: number }>();
  for (const h of histData?.history ?? []) {
    if (h.awardType === "champion" || h.awardType === "team_champion" || h.awardType === "text_of_tournament") {
      const entry = winCounts.get(h.winnerName) ?? { champ: 0, team: 0, text: 0 };
      if (h.awardType === "champion") entry.champ++;
      else if (h.awardType === "team_champion") entry.team++;
      else entry.text++;
      winCounts.set(h.winnerName, entry);
    }
  }

  // Rules page view (read-only)
  if (showRules) {
    return (
      <div className="space-y-4">
        <div className="relative flex items-center justify-center">
          <button onClick={() => setShowRules(false)} className="absolute left-0 p-1.5 rounded-lg hover:bg-muted transition-colors">
            <ChevronRight size={20} className="rotate-180 text-muted-foreground" />
          </button>
          <h2 className="text-xl font-bold" style={{ color: MASTERS_GREEN, fontFamily: "'Playfair Display', serif" }}>
            Tournament Rules
          </h2>
        </div>

        {(rulesData?.rules ?? []).length > 0 ? (
          <div className="rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
              <Shield size={16} style={{ color: MASTERS_YELLOW }} />
              <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Rules</h3>
            </div>
            <div className="divide-y divide-border">
              {(rulesData?.rules ?? []).sort((a, b) => a.ruleNumber - b.ruleNumber).map(r => (
                <div key={r.id} className="px-4 py-3">
                  <span className="text-sm">
                    <span className="font-bold" style={{ color: MASTERS_GREEN }}>Rule {r.ruleNumber}:</span>{" "}
                    {r.ruleText}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <Shield size={32} className="mx-auto mb-2 opacity-30" />
            <p className="text-sm">No rules have been added yet</p>
          </div>
        )}

        {/* Rulings Archive */}
        <RulingsArchive rulings={rulingsData?.rulings ?? []} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="text-center pt-2 pb-1">
        <div className="flex justify-center mb-0">
          <img src="static/masters-wordmark.jpg" alt="Masters" style={{ height: "68px", width: "auto", mixBlendMode: "multiply" }} />
        </div>
        <p className="font-semibold tracking-widest uppercase mb-0" style={{ color: MASTERS_DARK_GREEN, fontFamily: "'Playfair Display', serif", letterSpacing: "0.35em", fontSize: "20px", marginTop: "-24px" }}>
          {tournamentYear}
        </p>
        <div className="flex justify-center" style={{ marginTop: "-8px", marginBottom: "-8px" }}>
          <img src="static/leuty-family-crest.jpg" alt="Leuty Family Masters Crest" style={{ width: "85vw", maxWidth: "360px", height: "auto", WebkitMaskImage: "radial-gradient(ellipse 58% 54% at 48% 50%, black 80%, transparent 100%)", maskImage: "radial-gradient(ellipse 58% 54% at 48% 50%, black 80%, transparent 100%)" }} />
        </div>
        <div className="flex items-center justify-center gap-3" style={{ marginTop: "0px" }}>
          <div style={{ width: "70px", height: "2.5px", background: "linear-gradient(to right, transparent 0%, #E8568F 100%)", borderRadius: "2px" }} />
          <p className="font-bold" style={{ color: MASTERS_DARK_GREEN, fontFamily: "'Dancing Script', cursive", fontSize: "16px" }}>
            {tournamentDates}
          </p>
          <div style={{ width: "70px", height: "2.5px", background: "linear-gradient(to left, transparent 0%, #E8568F 100%)", borderRadius: "2px" }} />
        </div>
      </div>

      {/* Notifications */}
      <NotificationBanner />

      {/* Cut Deadline Reminder */}
      {draftData?.draft?.cutsEnabled !== false && (draftData?.picks ?? []).length > 0 && (() => {
        const picks = draftData?.picks ?? [];
        const cutCount = draftData?.draft?.cutCount ?? 3;
        // Group picks by patron, check if any patron still needs to make cuts
        const patronPicks = new Map<string, { total: number; cutMade: number }>();
        for (const p of picks) {
          const entry = patronPicks.get(p.patronName) ?? { total: 0, cutMade: 0 };
          entry.total++;
          if (p.isCut) entry.cutMade++;
          patronPicks.set(p.patronName, entry);
        }
        const patronsNeedingCuts = Array.from(patronPicks.values()).filter(e => e.total > 0 && e.cutMade < cutCount);
        if (patronsNeedingCuts.length === 0) return null;
        return (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm"
            style={{ backgroundColor: "rgba(196,30,58,0.08)", border: `1px solid rgba(196,30,58,0.2)` }}>
            <AlertTriangle size={14} style={{ color: MASTERS_RED, flexShrink: 0 }} />
            <span className="flex-1 text-xs">
              <strong style={{ color: MASTERS_RED }}>Cuts are open!</strong> {patronsNeedingCuts.length} patron{patronsNeedingCuts.length > 1 ? "s" : ""} still need to make cuts. Tap a patron card and select golfers to cut.
            </span>
          </div>
        );
      })()}

      {/* Reigning Champion */}
      {currentChampion && (
        <div className="rounded-xl p-[2px]" style={{
          background: MASTERS_YELLOW,
        }}>
          <div className="rounded-[10px] overflow-hidden" style={{
            background: `linear-gradient(160deg, #1a1a2e 0%, ${MASTERS_DARK_GREEN} 50%, #1a1a2e 100%)`,
          }}>
            <div className="px-7 py-8 flex items-center gap-5">
              <img src="static/champion-photo.jpeg" alt="Champion" loading="lazy" className="w-14 h-14 rounded-lg object-cover flex-shrink-0" style={{ filter: "drop-shadow(0 0 6px rgba(255,244,79,0.4))" }} onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
              <div className="flex-1">
                <p className="text-[11px] uppercase tracking-[0.2em] mb-2" style={{ color: MASTERS_YELLOW }}>Reigning Champion</p>
                <p className="text-2xl font-bold text-white" style={{ fontFamily: "'Playfair Display', serif" }}>{currentChampion.winnerName}</p>
              </div>
              {championPhotoData?.value && (
                <img src={championPhotoData.value} alt="Reigning Champion" loading="lazy" className="w-28 h-28 rounded-lg object-cover flex-shrink-0" style={{ filter: "drop-shadow(0 0 8px rgba(255,244,79,0.4))" }} />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Vest Photo */}
      {vestData?.value && (
        <div className="rounded-xl overflow-hidden shadow-lg">
          <img src={vestData.value} alt="The Green Vest" loading="lazy" className="w-full h-48 object-cover" />
          <div className="p-3 text-center text-sm font-medium" style={{ backgroundColor: MASTERS_GREEN, color: MASTERS_YELLOW }}>
            The Green Vest
          </div>
        </div>
      )}

      {/* Green Vest Leader */}
      {(() => {
        const leader = champData?.standings?.[0];
        if (!leader || leader.bestGolferScore === null) return null;
        const fmtLeaderScore = leader.bestGolferScore > 0 ? `+${leader.bestGolferScore}` : leader.bestGolferScore === 0 ? "E" : `${leader.bestGolferScore}`;
        const leaderPatron = patronData?.patrons.find(p => p.name === leader.patronName);
        return (
          <div className="rounded-xl overflow-hidden" style={{ border: `2px solid ${MASTERS_GREEN}` }}>
            <div className="px-4 py-2.5 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
              <Award size={16} style={{ color: MASTERS_YELLOW }} />
              <span className="text-sm font-bold uppercase tracking-wider" style={{ color: MASTERS_YELLOW, fontFamily: "'Playfair Display', serif" }}>
                Quest for the Vest
              </span>
            </div>
            <div className="px-4 py-4 bg-card flex items-center gap-4">
              {leaderPatron?.photoUrl ? (
                <PatronPhoto src={leaderPatron.photoUrl} alt={leader.patronName} />
              ) : (
                <div className="w-12 h-12 rounded-lg flex items-center justify-center text-sm font-bold text-white" style={{ backgroundColor: MASTERS_GREEN }}>
                  {leader.patronName[0]}
                </div>
              )}
              <div className="flex-1">
                <p className="text-lg font-bold" style={{ color: MASTERS_GREEN, fontFamily: "'Playfair Display', serif" }}>
                  {leader.patronName}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  via <span className="font-medium">{leader.bestGolfer}</span> ({fmtLeaderScore})
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold font-mono" style={{ color: MASTERS_GREEN }}>
                  {fmtLeaderScore}
                </div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Leader</p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Patrons List */}
      <div>
        <h2 className="text-lg font-bold mb-3 flex items-center gap-2" style={{ color: MASTERS_GREEN, fontFamily: "'Playfair Display', serif" }}>
          <Users size={20} /> The Patrons
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {patronData?.patrons.filter(p => p.isActive !== false).map(p => {
            const isExpanded = expandedPatron === p.name;
            const patronTeam = (teamData?.standings ?? []).find(s => s.patronName === p.name);
            return (
              <div key={p.id} className="rounded-xl bg-card border overflow-hidden transition-shadow hover:shadow-md" style={{ borderColor: MASTERS_GREEN }}>
                <div className="flex items-center gap-2 p-2">
                  {p.photoUrl ? (
                    <PatronPhoto src={p.photoUrl} alt={p.name} />
                  ) : (
                    <div className="w-12 h-12 rounded-lg flex items-center justify-center text-sm font-bold text-white" style={{ backgroundColor: MASTERS_GREEN }}>
                      {p.name[0]}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <button
                      onClick={() => setExpandedPatron(isExpanded ? null : p.name)}
                      className="text-sm font-medium text-left hover:underline flex items-center gap-1"
                      style={{ color: MASTERS_GREEN, cursor: "pointer", background: "none", border: "none", padding: 0 }}
                    >
                      {p.name}
                      <ChevronDown size={12} className={`transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                    </button>
                    {p.title && <p className="text-[10px] text-muted-foreground">{p.title}</p>}
                    {(() => {
                      const wins = winCounts.get(p.name);
                      if (!wins || (wins.champ === 0 && wins.team === 0 && wins.text === 0)) return null;
                      return (
                        <div className="flex items-center gap-2 mt-0.5">
                          {wins.champ > 0 && <span className="flex items-center gap-0.5 text-[10px]" style={{ color: MASTERS_GOLD }}><Crown size={10} />{wins.champ}</span>}
                          {wins.team > 0 && <span className="flex items-center gap-0.5 text-[10px]" style={{ color: MASTERS_GOLD }}><Trophy size={10} />{wins.team}</span>}
                          {wins.text > 0 && <span className="flex items-center gap-0.5 text-[10px]" style={{ color: MASTERS_GOLD }}><Star size={10} />{wins.text}</span>}
                        </div>
                      );
                    })()}
                  </div>
                </div>
                {isExpanded && (
                  <div className="px-2 pb-2 border-t" style={{ borderColor: `${MASTERS_GREEN}30` }}>
                    {patronTeam && patronTeam.golfers.length > 0 ? (
                      <div className="pt-2 space-y-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Team</span>
                          <span className="text-[10px] font-bold font-mono" style={{ color: MASTERS_GREEN }}>
                            {fmtPar(patronTeam.teamScore)}
                          </span>
                        </div>
                        {patronTeam.golfers
                          .sort((a, b) => (a.toPar ?? 999) - (b.toPar ?? 999))
                          .map((g, i) => {
                            const imgUrl = golferImageMap.get(g.golferName.toLowerCase());
                            const pick = (draftData?.picks ?? []).find(pk => pk.patronName === p.name && pk.golferName.toLowerCase() === g.golferName.toLowerCase());
                            const cutsEnabled = draftData?.draft?.cutsEnabled !== false;
                            return (
                              <div key={i} className={`flex items-center justify-between text-xs ${g.isCut ? "opacity-40" : ""}`}>
                                <div className="flex items-center gap-1.5">
                                  {imgUrl ? (
                                    <img src={imgUrl} alt={g.golferName} loading="lazy" className="w-4 h-4 rounded-full object-cover" />
                                  ) : (
                                    <div className="w-4 h-4 rounded-full flex items-center justify-center text-[7px] font-bold text-white" style={{ backgroundColor: MASTERS_GOLD }}>
                                      {g.golferName.split(" ").map(n => n[0]).join("")}
                                    </div>
                                  )}
                                  <span className={g.isCut ? "line-through" : ""}>{g.golferName}</span>
                                  {patronTeam.bestThree.includes(g.golferName) && (
                                    <span className="text-[8px] px-1 rounded-full bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400">top 3</span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono font-bold" style={{ color: g.isCut ? undefined : MASTERS_GREEN }}>{fmtPar(g.toPar)}</span>
                                  {cutsEnabled && pick && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (g.isCut) {
                                          cutGolferMutation.mutate({ pickId: pick.id, isCut: false });
                                        } else {
                                          setConfirmMsg({ title: "Cut Golfer", message: `Mark ${g.golferName} as cut?`, label: "Cut" });
                                          setConfirmAction(() => () => cutGolferMutation.mutate({ pickId: pick.id, isCut: true }));
                                        }
                                      }}
                                      className="text-[8px] px-1.5 py-0.5 rounded-full font-medium"
                                      style={g.isCut
                                        ? { backgroundColor: "rgba(150,150,150,0.15)", color: "#999" }
                                        : { backgroundColor: `${MASTERS_RED}20`, color: MASTERS_RED }
                                      }
                                    >
                                      {g.isCut ? "Undo" : "Cut"}
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    ) : (
                      <div className="text-center py-6 text-muted-foreground">
                        <Users size={28} className="mx-auto mb-2 opacity-30" />
                        <p className="text-sm font-medium">No team data yet</p>
                        <p className="text-xs mt-1">Teams will appear here once the draft is complete and scores are entered.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Rules Button */}
      <div className="rounded-xl p-[2px]" style={{ background: MASTERS_GREEN }}>
        <button
          onClick={() => setShowRules(true)}
          className="w-full flex items-center justify-between p-4 rounded-[10px] bg-card hover:bg-muted transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: `${MASTERS_GREEN}15` }}>
              <Shield size={18} style={{ color: MASTERS_GREEN }} />
            </div>
            <span className="text-sm font-bold" style={{ color: MASTERS_GREEN }}>Tournament Rules</span>
          </div>
          <ChevronRight size={18} className="text-muted-foreground" />
        </button>
      </div>

      {/* Requests & Rulings */}
      <RequestsRulingsSection />

      {/* Champions Dinner */}
      <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: MASTERS_GOLD }}>
        <button
          onClick={() => setShowDinner(!showDinner)}
          className="w-full px-4 py-3 flex items-center justify-between bg-card hover:bg-muted/50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: `${MASTERS_GOLD}20` }}>
              <Crown size={16} style={{ color: MASTERS_GOLD }} />
            </div>
            <span className="text-sm font-bold" style={{ color: MASTERS_GOLD }}>Champions Dinner</span>
          </div>
          {showDinner ? <ChevronUp size={18} className="text-muted-foreground" /> : <ChevronDown size={18} className="text-muted-foreground" />}
        </button>
        {showDinner && (
          <div className="border-t border-border">
            {/* Menu Image */}
            {menuData?.value ? (
              <div className="bg-card">
                <img src={menuData.value} alt="Champion's Dinner Menu" loading="lazy" className="w-full object-contain" />
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Crown size={28} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">No menu uploaded yet</p>
                <p className="text-xs mt-1">The Champion uploads the menu in Admin</p>
              </div>
            )}

            {/* Dish Duty */}
            {(() => {
              const standings = teamData?.standings ?? [];
              const hasScores = standings.length >= 3 && standings.some(s => s.teamScore !== null);
              const dishDutyPatrons = hasScores ? standings.slice(-3) : [];
              const fmtPar = (v: number | null) => v === null ? "--" : v > 0 ? `+${v}` : v === 0 ? "E" : `${v}`;
              return (
                <div className="border-t" style={{ borderColor: MASTERS_RED }}>
                  <div className="px-4 py-2.5 text-center" style={{ background: `linear-gradient(135deg, #1a1a2e, ${MASTERS_DARK_GREEN}, #1a1a2e)` }}>
                    <p className="text-xs uppercase tracking-widest font-bold" style={{ color: MASTERS_RED }}>
                      Dish Duty
                    </p>
                    <p className="text-[10px] text-green-200/60 mt-0.5">
                      Bottom 3 in Team Competition do the dishes — 4th of July at the cabin
                    </p>
                  </div>
                  {dishDutyPatrons.length > 0 ? (
                    <div className="divide-y divide-border">
                      {dishDutyPatrons.map((s, i) => (
                        <div key={s.patronName} className="flex items-center justify-between px-4 py-2" style={{ backgroundColor: "rgba(196,30,58,0.04)" }}>
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white" style={{ backgroundColor: MASTERS_RED }}>
                              {standings.length - 2 + i}
                            </span>
                            <span className="text-sm font-medium">{s.patronName}</span>
                          </div>
                          <span className="font-mono font-bold text-sm" style={{ color: MASTERS_RED }}>
                            {fmtPar(s.teamScore)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="px-4 py-3 text-center text-sm text-muted-foreground">
                      Names appear automatically once team scores are in
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </div>
      {confirmAction && (
        <ConfirmDialog
          title={confirmMsg.title}
          message={confirmMsg.message}
          confirmLabel={confirmMsg.label}
          destructive
          onConfirm={() => { confirmAction(); setConfirmAction(null); }}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </div>
  );
}

// ========== REQUESTS & RULINGS (Home Page) ==========
function RequestsRulingsSection() {
  const queryClient = useQueryClient();
  const onMutationError = useMutationErrorHandler();
  const { showToast } = useToast();
  const [expanded, setExpanded] = useState(false);
  const [requestForm, setRequestForm] = useState({ patronName: "", request: "" });
  const [rulingForm, setRulingForm] = useState({ rulingId: 0, ruling: "" });

  const { data: patronData } = useQuery({
    queryKey: ["patrons"],
    queryFn: () => call<typeof getPatrons>("getPatrons", {}),
  });
  const { data: rulingsData } = useQuery({
    queryKey: ["rulings"],
    queryFn: () => call<typeof getRulings>("getRulings", {}),
    enabled: expanded,
  });

  const addRequestMutation = useMutation({
    mutationFn: (params: { patronName: string; request: string }) =>
      call<typeof addRequest>("addRequest", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rulings"] });
      setRequestForm({ patronName: "", request: "" });
      showToast("Request submitted!", "success");
    },
    onError: (error: Error) => onMutationError(error, "Couldn't submit request"),
  });

  const addRulingMutation = useMutation({
    mutationFn: (params: { rulingId: number; ruling: string }) =>
      call<typeof addRuling>("addRuling", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rulings"] });
      setRulingForm({ rulingId: 0, ruling: "" });
      showToast("Ruling submitted!", "success");
    },
    onError: (error: Error) => onMutationError(error, "Couldn't submit ruling"),
  });

  const rulings = rulingsData?.rulings ?? [];
  const pendingCount = rulings.filter(r => r.status === "pending").length;
  const patronNames = (patronData?.patrons ?? []).filter(p => p.isActive !== false).map(p => p.name);

  return (
    <div className="rounded-xl overflow-hidden" style={{ border: `2px solid ${MASTERS_RED}` }}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-4 bg-card hover:bg-muted transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: `${MASTERS_RED}15` }}>
            <Gavel size={18} style={{ color: MASTERS_RED }} />
          </div>
          <div className="text-left">
            <span className="text-sm font-bold" style={{ color: MASTERS_RED }}>Request For A Ruling</span>
            {pendingCount > 0 && expanded && (
              <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-full bg-yellow-100 dark:bg-yellow-950 text-yellow-700 dark:text-yellow-400 font-bold">
                {pendingCount} pending
              </span>
            )}
          </div>
        </div>
        <ChevronDown size={18} className={`text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded && (
        <div className="border-t border-border bg-card">
          {/* Submit a Request */}
          <div className="p-4 space-y-2">
            <p className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">Submit a Request to the Commissioner</p>
            <select value={requestForm.patronName}
              onChange={e => setRequestForm({ ...requestForm, patronName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm">
              <option value="">Select your name...</option>
              {patronNames.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <textarea value={requestForm.request} placeholder="Describe your request..."
              onChange={e => setRequestForm({ ...requestForm, request: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm" rows={2} />
            {requestForm.request.trim() && requestForm.request.trim().length < 5 && (
              <p className="text-xs text-destructive">Please describe your request in more detail</p>
            )}
            <button onClick={() => {
              if (requestForm.patronName && requestForm.request.trim()) {
                addRequestMutation.mutate({ patronName: requestForm.patronName, request: requestForm.request.trim() });
              }
            }} disabled={!requestForm.patronName || !requestForm.request.trim() || requestForm.request.trim().length < 5 || addRequestMutation.isPending}
              className="w-full py-2 rounded-lg font-medium text-sm text-white disabled:opacity-50"
              style={{ backgroundColor: MASTERS_RED }}>
              Submit Request
            </button>
          </div>

          {/* Rulings List */}
          <div className="divide-y divide-border">
            {rulings.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground">
                <Gavel size={24} className="mx-auto mb-2 opacity-30" />
                <p className="text-xs">No requests or rulings yet</p>
              </div>
            ) : (
              rulings
                .sort((a, b) => dayjs(b.createdAt).tz(getUserTimeZone()).valueOf() - dayjs(a.createdAt).tz(getUserTimeZone()).valueOf())
                .map(r => (
                  <div key={r.id} className="px-4 py-3">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold" style={{ color: MASTERS_RED }}>{r.patronName}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {dayjs(r.createdAt).tz(getUserTimeZone()).format("MMM D, YYYY")}
                        </span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                        r.status === "ruled"
                          ? "bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400"
                          : "bg-yellow-100 dark:bg-yellow-950 text-yellow-700 dark:text-yellow-400"
                      }`}>{r.status}</span>
                    </div>
                    <p className="text-sm">{r.request}</p>

                    {/* Show existing ruling */}
                    {r.ruling && (
                      <div className="mt-2 p-3 rounded-lg bg-muted/50 border-l-2" style={{ borderColor: MASTERS_RED }}>
                        <p className="text-[10px] uppercase tracking-wide font-bold mb-1" style={{ color: MASTERS_RED }}>Commissioner's Ruling</p>
                        <p className="text-sm">{r.ruling}</p>
                      </div>
                    )}

                    {/* Commissioner can respond to pending requests */}
                    {!r.ruling && (
                      <div className="mt-2 flex gap-2">
                        <input type="text" placeholder="Enter ruling..."
                          value={rulingForm.rulingId === r.id ? rulingForm.ruling : ""}
                          onFocus={() => setRulingForm({ rulingId: r.id, ruling: "" })}
                          onChange={e => setRulingForm({ rulingId: r.id, ruling: e.target.value })}
                          className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm" />
                        <button onClick={() => {
                          if (rulingForm.rulingId === r.id && rulingForm.ruling.trim()) {
                            addRulingMutation.mutate({ rulingId: rulingForm.rulingId, ruling: rulingForm.ruling.trim() });
                          }
                        }}
                          disabled={rulingForm.rulingId !== r.id || !rulingForm.ruling.trim() || addRulingMutation.isPending}
                          className="px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50"
                          style={{ backgroundColor: MASTERS_RED }}>
                          Rule
                        </button>
                      </div>
                    )}
                  </div>
                ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ========== DRAFT TAB ==========
function DraftTab() {
  const queryClient = useQueryClient();
  const onMutationError = useMutationErrorHandler();
  const { showToast } = useToast();
  const [showRandomizer, setShowRandomizer] = useState(false);
  const [showField, setShowField] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [compareA, setCompareA] = useState("");
  const [compareB, setCompareB] = useState("");
  const [compareC, setCompareC] = useState("");
  const [isFetchingHistories, setIsFetchingHistories] = useState(false);
  const [inlinePickPatron, setInlinePickPatron] = useState<Record<number, string>>({});
  const [inlinePickGolfer, setInlinePickGolfer] = useState<Record<number, string>>({});
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);
  const [confirmMsg, setConfirmMsg] = useState({ title: "", message: "", label: "" });

  const { data: tournamentYearData } = useQuery({
    queryKey: ["setting", "tournament_year"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "tournament_year" }),
  });
  const tournamentYear = tournamentYearData?.value || FALLBACK_YEAR;
  const { data: draftData, isLoading, isError, refetch } = useQuery({
    queryKey: ["draft"],
    queryFn: () => call<typeof getDraft>("getDraft", {}),
  });
  const { data: patronData } = useQuery({
    queryKey: ["patrons"],
    queryFn: () => call<typeof getPatrons>("getPatrons", {}),
  });
  const { data: fieldData, isLoading: fieldLoading } = useQuery({
    queryKey: ["mastersField"],
    queryFn: () => call<typeof getMastersField>("getMastersField", {}),
  });
  const [isRefreshingField, setIsRefreshingField] = useState(false);
  const refreshFieldMutation = useMutation({
    mutationFn: () => call<typeof getMastersField>("getMastersField", { forceRefresh: true }),
    onMutate: () => setIsRefreshingField(true),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mastersField"] });
      showToast("Masters field refreshed from masters.com");
      setIsRefreshingField(false);
    },
    onError: (error: Error) => {
      onMutationError(error, "Couldn't refresh field");
      setIsRefreshingField(false);
    },
  });
  const { data: statsData } = useQuery({
    queryKey: ["golferStats"],
    queryFn: () => call<typeof getGolferStats>("getGolferStats", {}),
    enabled: showCompare,
  });
  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ["golferHistories"],
    queryFn: () => call<typeof getGolferHistoricalStats>("getGolferHistoricalStats", {}),
    enabled: showCompare,
    refetchInterval: isFetchingHistories ? 3000 : false,
  });
  const fetchHistoriesMutation = useMutation({
    mutationFn: (golferNames: string[]) =>
      call<typeof fetchMissingGolferHistories>("fetchMissingGolferHistories", { golferNames }),
  });
  const clearHistoryCacheMutation = useMutation({
    mutationFn: () => call<typeof clearGolferHistoryCache>("clearGolferHistoryCache", {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["golferHistories"] });
      fetchTriggeredRef.current = false;
    },
  });
  const { data: appLinksData } = useQuery({
    queryKey: ["appLinks"],
    queryFn: () => call<typeof getAppLinks>("getAppLinks", {}),
  });
  const { data: commissionerData } = useQuery({
    queryKey: ["isCommissioner"],
    queryFn: () => call<typeof checkIsCommissioner>("checkIsCommissioner", {}),
  });
  const isCommissioner = commissionerData?.isCommissioner ?? false;
  const getLink = (key: string) => appLinksData?.links[key] || DEFAULT_LINKS[key]?.url || "";

  const saveDraftMutation = useMutation({
    mutationFn: (params: { year: number; draftOrder?: string[]; draftDate?: string; draftTime?: string }) =>
      call<typeof saveDraft>("saveDraft", params),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["draft"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't save draft settings"),
  });

  const addPickMutation = useMutation({
    mutationFn: (params: { year: number; round: number; pickNumber: number; patronName: string; golferName: string }) =>
      call<typeof addDraftPick>("addDraftPick", params),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["draft"] });
      setInlinePickPatron(prev => ({ ...prev, [variables.round]: "" }));
      setInlinePickGolfer(prev => ({ ...prev, [variables.round]: "" }));
      showToast("Pick added!", "success");
    },
    onError: (error: Error) => onMutationError(error, "Couldn't add draft pick"),
  });

  const removePickMutation = useMutation({
    mutationFn: (pickId: number) => call<typeof removeDraftPick>("removeDraftPick", { pickId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["draft"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't remove draft pick"),
  });

  const patronNames = (patronData?.patrons ?? []).filter(p => p.isActive !== false).map(p => p.name);
  const picks = draftData?.picks ?? [];
  const draftOrder = draftData?.draft?.draftOrder ?? [];

  // Group picks by round
  const picksByRound = new Map<number, typeof picks>();
  for (const pick of picks) {
    if (!picksByRound.has(pick.round)) picksByRound.set(pick.round, []);
    picksByRound.get(pick.round)!.push(pick);
  }

  // Trigger fetching golfer histories when compare is opened
  const fetchTriggeredRef = useRef(false);
  useEffect(() => {
    if (showCompare && fieldData?.field && !fetchTriggeredRef.current) {
      fetchTriggeredRef.current = true;
      setIsFetchingHistories(true);
      const names = fieldData.field.map((g: any) => g.name as string);
      fetchHistoriesMutation.mutate(names);
    }
  }, [showCompare, fieldData]);

  // Stop polling once we have data for all golfers in the field
  useEffect(() => {
    if (isFetchingHistories && historyData?.histories && fieldData?.field) {
      if (historyData.histories.length >= fieldData.field.length) {
        console.log("All golfer histories loaded, stopping polling");
        setIsFetchingHistories(false);
      }
    }
  }, [isFetchingHistories, historyData, fieldData]);

  // Safety timeout: stop polling after 3 minutes even if not all data arrived
  useEffect(() => {
    if (isFetchingHistories) {
      const timeout = setTimeout(() => {
        console.log("Polling timeout reached, stopping history polling");
        setIsFetchingHistories(false);
      }, 180000);
      return () => clearTimeout(timeout);
    }
  }, [isFetchingHistories]);

  // All golfers already drafted this year
  const draftedGolfers = new Set(picks.map(p => p.golferName.toLowerCase()));
  // Available golfers from the Masters field (not yet drafted)
  const availableGolfers = (fieldData?.field ?? [])
    .filter((g: any) => !draftedGolfers.has(g.name.toLowerCase()))
    .map((g: any) => g.name)
    .sort();

  if (isLoading) return <SkeletonPage cards={4} cardHeight={56} />;
  if (isError) return <QueryError message="Couldn't load draft data." onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-xl font-bold" style={{ color: MASTERS_GREEN, fontFamily: "'Playfair Display', serif" }}>
          {tournamentYear} Draft
        </h2>
      </div>

      {/* Draft Info */}
      {draftData?.draft && (
        <div className="rounded-xl p-[2px]" style={{ background: MASTERS_GREEN }}>
          <div className="p-4 rounded-[10px] bg-card">
            <div className="flex items-center gap-2 mb-2">
              <Clock size={16} className="text-muted-foreground" />
              <span className="text-sm font-medium">Draft Date & Time</span>
            </div>
            <p className="text-lg font-bold" style={{ color: MASTERS_GREEN }}>
              {draftData.draft.draftDate
                ? dayjs(draftData.draft.draftDate).tz(getUserTimeZone()).format("MMMM D, YYYY")
                : "TBD"}
              {draftData.draft.draftTime
                ? (() => {
                    const [h, m] = draftData.draft.draftTime.split(":");
                    const hour = parseInt(h ?? "0", 10);
                    const minute = m ?? "00";
                    const ampm = hour >= 12 ? "PM" : "AM";
                    const display = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
                    return ` at ${display}:${minute} ${ampm} CT`;
                  })()
                : ""}
            </p>
            <div className="flex flex-wrap gap-3 mt-2 text-xs text-muted-foreground">
              <span>{draftData.draft.golfersPerPatron ?? 6} golfers per patron</span>
            </div>
          </div>
        </div>
      )}

      {/* Draft Order */}
      {draftOrder.length > 0 && (
        <div className="rounded-xl overflow-hidden" style={{ backgroundColor: MASTERS_DARK_GREEN }}>
          <div className="px-4 py-2" style={{ backgroundColor: MASTERS_GREEN }}>
            <h3 className="font-bold text-sm uppercase tracking-wider" style={{ color: MASTERS_YELLOW }}>{tournamentYear} Draft Order</h3>
          </div>
          <div className="p-3 space-y-1">
            {draftOrder.map((name, i) => (
              <div key={i} className="flex items-center gap-3 px-3 py-1.5 rounded-lg bg-green-800/30">
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                  style={{ backgroundColor: MASTERS_YELLOW, color: MASTERS_DARK_GREEN }}>
                  {i + 1}
                </span>
                <span className="text-white text-sm">{name}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Randomizer */}
      <div className="rounded-xl p-[2px]" style={{ background: MASTERS_YELLOW }}>
        <button
          onClick={() => setShowRandomizer(!showRandomizer)}
          className="w-full px-4 py-3 rounded-[10px] font-medium text-sm flex items-center justify-center gap-2 transition-colors"
          style={{ backgroundColor: MASTERS_GREEN, color: MASTERS_YELLOW }}
        >
          <Shuffle size={16} />
          {showRandomizer ? "Hide Randomizer" : "Open Draft Randomizer"}
        </button>
      </div>

      {showRandomizer && patronNames.length > 0 && (
        <DraftRandomizer
          patronNames={patronNames}
          onComplete={(order) => {
            saveDraftMutation.mutate({ year: Number(tournamentYear), draftOrder: order });
          }}
        />
      )}

      {/* Draft Picks by Round */}
      {Array.from({ length: draftData?.draft?.golfersPerPatron ?? 6 }, (_, i) => i + 1).map(round => {
        const roundPicks = picksByRound.get(round) ?? [];
        if (roundPicks.length === 0 && picks.length === 0 && round > 1) return null;
        const isSnakeReversed = round % 2 === 0;
        const nextPickNumber = roundPicks.length > 0 ? Math.max(...roundPicks.map(p => p.pickNumber)) + 1 : 1;
        const roundFull = roundPicks.length >= draftOrder.length;
        return (
          <div key={round} className="rounded-xl p-[2px]" style={{ background: `linear-gradient(to bottom, ${MASTERS_YELLOW} 0px, ${MASTERS_YELLOW} 38px, ${MASTERS_GREEN} 38px)` }}>
          <div className="rounded-[10px] overflow-hidden">
            <div className="px-4 py-2 flex items-center justify-between" style={{ backgroundColor: MASTERS_GREEN }}>
              <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>
                Round {round} {isSnakeReversed ? "(Reversed)" : ""}
              </h3>
              <span className="text-xs text-green-200">{roundPicks.length}{draftOrder.length > 0 ? `/${draftOrder.length}` : ""} picks</span>
            </div>
            <div className="divide-y divide-border" style={{ backgroundColor: "var(--card)" }}>
              {roundPicks.sort((a, b) => a.pickNumber - b.pickNumber).map(pick => (
                <div key={pick.id} className="flex items-center justify-between px-4 py-2">
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-6">#{pick.pickNumber}</span>
                    <div>
                      <p className="text-sm font-medium">{pick.patronName}</p>
                      <p className="text-xs text-muted-foreground">{pick.golferName}</p>
                    </div>
                  </div>
                  {isCommissioner && (
                    <button
                      onClick={() => {
                        setConfirmMsg({ title: "Remove Pick", message: `Remove ${pick.patronName}'s pick of ${pick.golferName}?`, label: "Remove" });
                        setConfirmAction(() => () => removePickMutation.mutate(pick.id));
                      }}
                      className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              ))}
              {roundPicks.length === 0 && !isCommissioner && (
                <div className="text-center py-6 text-muted-foreground">
                  <p className="text-sm">No picks yet</p>
                </div>
              )}
              {/* Inline Add Pick — commissioner only, round not full */}
              {isCommissioner && !roundFull && (
                <div className="flex items-center gap-2 px-4 py-2 bg-muted/30">
                  <span className="text-xs text-muted-foreground w-6">#{nextPickNumber}</span>
                  <select
                    value={inlinePickPatron[round] ?? ""}
                    onChange={e => setInlinePickPatron(prev => ({ ...prev, [round]: e.target.value }))}
                    className="flex-1 px-2 py-1.5 rounded-lg border border-border bg-background text-xs"
                  >
                    <option value="">Patron...</option>
                    {patronNames.map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <select
                    value={inlinePickGolfer[round] ?? ""}
                    onChange={e => setInlinePickGolfer(prev => ({ ...prev, [round]: e.target.value }))}
                    className="flex-1 px-2 py-1.5 rounded-lg border border-border bg-background text-xs"
                  >
                    <option value="">Golfer...</option>
                    {availableGolfers.map((n: string) => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <button
                    disabled={!inlinePickPatron[round] || !inlinePickGolfer[round] || addPickMutation.isPending}
                    onClick={() => {
                      const patron = inlinePickPatron[round];
                      const golfer = inlinePickGolfer[round];
                      if (patron && golfer) {
                        addPickMutation.mutate({
                          year: dayjs().tz(getUserTimeZone()).year(),
                          round,
                          pickNumber: nextPickNumber,
                          patronName: patron,
                          golferName: golfer,
                        });
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-white disabled:opacity-40 transition-colors"
                    style={{ backgroundColor: MASTERS_GREEN }}
                  >
                    Add
                  </button>
                </div>
              )}
            </div>
          </div>
          </div>
        );
      })}

      {/* Draft Recap */}
      {picks.length > 0 && (
        <div className="rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
            <BookOpen size={16} style={{ color: MASTERS_YELLOW }} />
            <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Draft Recap</h3>
          </div>
          <div className="divide-y divide-border">
            {(patronData?.patrons ?? []).filter(p => p.isActive !== false).map(patron => {
              const patronPicks = picks.filter(p => p.patronName === patron.name).sort((a, b) => a.round - b.round);
              if (patronPicks.length === 0) return null;
              return (
                <div key={patron.id} className="px-4 py-3">
                  <div className="flex items-center gap-2 mb-2">
                    {patron.photoUrl ? (
                      <PatronPhoto src={patron.photoUrl} alt={patron.name} />
                    ) : (
                      <div className="w-12 h-12 rounded-lg flex items-center justify-center text-sm font-bold text-white" style={{ backgroundColor: MASTERS_GREEN }}>
                        {patron.name[0]}
                      </div>
                    )}
                    <div>
                      <span className="text-sm font-bold">{patron.name}</span>
                      {patron.teamName && <span className="text-xs text-muted-foreground ml-1">({patron.teamName})</span>}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {patronPicks.map(pick => (
                      <div key={pick.id} className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs ${pick.isCut ? "opacity-40 bg-red-50 dark:bg-red-950/20" : "bg-muted"}`}>
                        <span className="w-4 text-center font-bold text-muted-foreground flex-shrink-0">R{pick.round}</span>
                        {pick.golferImageUrl ? (
                          <img src={pick.golferImageUrl} alt={pick.golferName} loading="lazy" className="w-6 h-6 rounded-full object-cover flex-shrink-0" />
                        ) : (
                          <div className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white flex-shrink-0" style={{ backgroundColor: MASTERS_GOLD }}>
                            {pick.golferName.split(" ").map(n => n[0]).join("")}
                          </div>
                        )}
                        <span className={`font-medium truncate ${pick.isCut ? "line-through" : ""}`}>{pick.golferName}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Masters Field */}
      <div className="rounded-xl p-[2px]" style={{ background: MASTERS_GREEN }}>
      <div className="rounded-[10px] overflow-hidden">
        <button
          onClick={() => setShowField(!showField)}
          className="w-full px-4 py-3 flex items-center justify-between bg-card hover:bg-muted transition-colors"
        >
          <div className="flex items-center gap-2">
            <Users size={16} style={{ color: MASTERS_GREEN }} />
            <span className="font-medium text-sm" style={{ color: MASTERS_GREEN }}>{tournamentYear} Masters Field</span>
            {fieldData?.field?.length ? (
              <span className="text-xs text-muted-foreground">({fieldData.field.length} golfers)</span>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {isCommissioner && (
              <button
                onClick={(e) => { e.stopPropagation(); refreshFieldMutation.mutate(); }}
                disabled={isRefreshingField}
                className="p-1 rounded hover:bg-muted-foreground/20 transition-colors"
                title="Refresh field from masters.com"
              >
                <RefreshCw size={14} className={`text-muted-foreground ${isRefreshingField ? "animate-spin" : ""}`} />
              </button>
            )}
            {showField ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
        </button>
        {showField && (
          <div className="border-t border-border">
            {fieldLoading || isRefreshingField ? (
              <div className="p-4 flex justify-center"><LoadingIcon /></div>
            ) : (
              <div className="max-h-96 overflow-y-auto divide-y divide-white/10" style={{ backgroundColor: MASTERS_DARK_GREEN }}>
                {(fieldData?.field ?? []).map((g: any, i: number) => (
                  <div key={i} className="flex justify-between px-4 py-2">
                    <span className="text-sm text-white">{g.name}</span>
                    <span className="text-xs text-white/70">{g.country}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      </div>

      {/* World Golf Rankings Link */}
      <div className="rounded-xl p-[2px]" style={{ background: MASTERS_GREEN }}>
        <a href={getLink("link_owgr")} target="_blank" rel="noopener noreferrer"
          className="block rounded-[10px] p-4 bg-card hover:bg-muted transition-colors">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award size={16} style={{ color: MASTERS_GREEN }} />
              <span className="font-medium text-sm" style={{ color: MASTERS_GREEN }}>Official World Golf Rankings</span>
            </div>
            <ExternalLink size={14} className="text-muted-foreground" />
          </div>
        </a>
      </div>

      {/* Compare Golfers */}
      <div className="rounded-xl p-[2px]" style={{ background: MASTERS_GREEN }}>
      <div className="rounded-[10px] overflow-hidden">
        <button
          onClick={() => setShowCompare(!showCompare)}
          className="w-full px-4 py-3 bg-card text-left flex items-center justify-between hover:bg-muted transition-colors"
        >
          <div className="flex items-center gap-2">
            <GitCompare size={16} style={{ color: MASTERS_GREEN }} />
            <span className="font-medium text-sm" style={{ color: MASTERS_GREEN }}>Compare Golfers</span>
          </div>
          <ChevronDown size={14} className={`text-muted-foreground transition-transform ${showCompare ? "rotate-180" : ""}`} />
        </button>
      {showCompare && (
        <div className="border-t border-border bg-card p-4 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Compare up to 3 golfers using their Masters history</p>
            <button
              onClick={() => {
                setIsFetchingHistories(true);
                clearHistoryCacheMutation.mutate(undefined, {
                  onSuccess: () => {
                    queryClient.invalidateQueries({ queryKey: ["golferHistories"] });
                    if (fieldData?.field) {
                      const names = fieldData.field.map((g: any) => g.name as string);
                      fetchHistoriesMutation.mutate(names);
                    }
                  },
                });
              }}
              disabled={isFetchingHistories || clearHistoryCacheMutation.isPending}
              className="text-[10px] px-2 py-1 rounded border border-border text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
            >
              {isFetchingHistories ? "Fetching data..." : "Refresh Data"}
            </button>
          </div>
          {(() => {
            const golferNames: string[] = (fieldData?.field ?? []).map((g: any) => g.name as string).sort();
            const histories = historyData?.histories ?? [];
            const getHistory = (name: string) => histories.find(h => h.golferName.toLowerCase() === name.toLowerCase());
            return (
              <>
                <div className="grid grid-cols-3 gap-2">
                  <select value={compareA} onChange={e => setCompareA(e.target.value)}
                    className="px-2 py-2 rounded-lg border border-border bg-background text-xs">
                    <option value="">Golfer 1...</option>
                    {golferNames.map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <select value={compareB} onChange={e => setCompareB(e.target.value)}
                    className="px-2 py-2 rounded-lg border border-border bg-background text-xs">
                    <option value="">Golfer 2...</option>
                    {golferNames.map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <select value={compareC} onChange={e => setCompareC(e.target.value)}
                    className="px-2 py-2 rounded-lg border border-border bg-background text-xs">
                    <option value="">Golfer 3...</option>
                    {golferNames.map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                {isFetchingHistories && (
                  <div className="text-center py-2">
                    <p className="text-xs text-muted-foreground">
                      Fetching golfer histories... ({historyData?.histories?.length ?? 0} of {fieldData?.field?.length ?? "?"} loaded)
                    </p>
                  </div>
                )}
                {(() => {
                  const selectedNames = [compareA, compareB, compareC].filter(Boolean);
                  if (selectedNames.length < 2) return (
                    <div className="text-center py-8 text-muted-foreground">
                      <GitCompare size={32} className="mx-auto mb-2 opacity-30" />
                      <p className="text-sm">Select 2 or 3 golfers to compare</p>
                    </div>
                  );
                  type HistoryData = { golferName: string; historyData: { pastFinishes: Array<{ year: number; position: string; toPar: number }>; mastersAppearances: number; mastersCuts: number; bestFinish: string; avgScore: number | null; mastersWins: number } };
                  const selected = selectedNames.map(name => {
                    const h = getHistory(name);
                    return h ? { golferName: name, historyData: h.historyData as HistoryData["historyData"] } : null;
                  });
                  const withData = selected.filter(Boolean) as HistoryData[];
                  if (withData.length < 2) return (
                    <div className="text-center py-8 text-muted-foreground">
                      <GitCompare size={32} className="mx-auto mb-2 opacity-30" />
                      <p className="text-sm font-medium">{selectedNames.join(" vs ")}</p>
                      <p className="text-xs mt-1">{historyLoading || isFetchingHistories ? "Loading history data... this may take a moment" : "History data not yet available for these golfers. Try clicking Refresh Data."}</p>
                    </div>
                  );
                  const cutPct = (g: HistoryData) => g.historyData.mastersAppearances > 0
                    ? `${Math.round((g.historyData.mastersCuts / g.historyData.mastersAppearances) * 100)}%`
                    : "--";
                  return (
                    <>
                      {/* Masters History Comparison */}
                      <div className="rounded-xl overflow-hidden" style={{ backgroundColor: MASTERS_DARK_GREEN, border: `1px solid rgba(200,169,81,0.3)` }}>
                        <div className="px-4 py-2.5 text-center" style={{ background: `linear-gradient(180deg, ${MASTERS_DARK_GREEN} 0%, #003325 100%)`, borderBottom: "2px solid rgba(200,169,81,0.4)" }}>
                          <h3 className="font-bold text-xs uppercase tracking-widest" style={{ color: MASTERS_YELLOW, fontFamily: "'Playfair Display', serif" }}>
                            Masters History
                          </h3>
                        </div>
                        {/* Header */}
                        <div className="grid border-t border-green-800/40" style={{ gridTemplateColumns: `1fr repeat(${withData.length}, 1fr)` }}>
                          <div className="px-3 py-2 text-xs text-green-200/60">Stat</div>
                          {withData.map(g => (
                            <div key={g.golferName} className="px-2 py-2 text-xs font-bold text-center truncate" style={{ color: MASTERS_YELLOW }}>
                              {g.golferName.split(" ").pop()}
                            </div>
                          ))}
                        </div>
                        {[
                          { label: "Masters Won", vals: withData.map(g => g.historyData.mastersWins > 0 ? g.historyData.mastersWins.toString() : "0") },
                          { label: "Best Finish", vals: withData.map(g => g.historyData.bestFinish || "--") },
                          { label: "Appearances", vals: withData.map(g => g.historyData.mastersAppearances.toString()) },
                          { label: "Cuts Made", vals: withData.map(g => g.historyData.mastersCuts.toString()) },
                          { label: "Cut %", vals: withData.map(g => cutPct(g)) },
                          { label: "Avg Score", vals: withData.map(g => g.historyData.avgScore?.toFixed(1) ?? "--") },
                        ].map((row, i) => (
                          <div key={i} className="grid border-t border-green-800/40" style={{ gridTemplateColumns: `1fr repeat(${withData.length}, 1fr)` }}>
                            <span className="px-3 py-2 text-xs text-green-200/60">{row.label}</span>
                            {row.vals.map((v, j) => (
                              <span key={j} className="px-2 py-2 text-xs font-mono font-bold text-center text-white">{v}</span>
                            ))}
                          </div>
                        ))}
                      </div>

                      {/* Recent Finishes */}
                      <div className="rounded-xl overflow-hidden border border-border">
                        <div className="px-4 py-2" style={{ backgroundColor: MASTERS_GREEN }}>
                          <h3 className="font-bold text-xs text-center" style={{ color: MASTERS_YELLOW }}>Recent Masters Finishes</h3>
                        </div>
                        <div className="divide-y divide-border">
                          {(() => {
                            const allYears = new Set<number>();
                            withData.forEach(g => g.historyData.pastFinishes.forEach(f => allYears.add(f.year)));
                            const sortedYears = Array.from(allYears).sort((a, b) => b - a).slice(0, 5);
                            if (sortedYears.length === 0) return (
                              <div className="text-center py-4 text-muted-foreground text-xs">No past finish data available</div>
                            );
                            return (
                              <>
                                <div className="grid bg-muted" style={{ gridTemplateColumns: `1fr repeat(${withData.length}, 1fr)` }}>
                                  <div className="px-3 py-1.5 text-xs text-muted-foreground font-medium">Year</div>
                                  {withData.map(g => (
                                    <div key={g.golferName} className="px-2 py-1.5 text-xs font-bold text-center truncate" style={{ color: MASTERS_GREEN }}>
                                      {g.golferName.split(" ").pop()}
                                    </div>
                                  ))}
                                </div>
                                {sortedYears.map(year => {
                                  const fmtPar = (v: number) => v > 0 ? `+${v}` : v === 0 ? "E" : `${v}`;
                                  return (
                                    <div key={year} className="grid" style={{ gridTemplateColumns: `1fr repeat(${withData.length}, 1fr)` }}>
                                      <span className="px-3 py-1.5 text-xs text-muted-foreground font-medium">{year}</span>
                                      {withData.map(g => {
                                        const finish = g.historyData.pastFinishes.find(f => f.year === year);
                                        return (
                                          <span key={g.golferName} className="px-2 py-1.5 text-xs font-mono text-center">
                                            {finish ? (
                                              <span className="font-bold">{finish.position} <span className={`text-[10px] ${finish.toPar < 0 ? "text-red-500" : finish.toPar === 0 ? "text-muted-foreground" : "text-muted-foreground"}`}>({fmtPar(finish.toPar)})</span></span>
                                            ) : (
                                              <span className="text-muted-foreground">--</span>
                                            )}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  );
                                })}
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </>
            );
          })()}
        </div>
      )}
      </div>
      </div>
      {confirmAction && (
        <ConfirmDialog
          title={confirmMsg.title}
          message={confirmMsg.message}
          confirmLabel={confirmMsg.label}
          destructive
          onConfirm={() => { confirmAction(); setConfirmAction(null); }}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </div>
  );
}

// ========== HEAD-TO-HEAD MATCHUP ==========
function HeadToHeadMatchup({ standings }: {
  standings: Array<{
    patronName: string;
    teamName: string | null;
    golfers: Array<{ golferName: string; toPar: number | null; isCut: boolean; position: string | null }>;
    teamScore: number | null;
    bestThree: string[];
  }>;
}) {
  const [patronA, setPatronA] = useState("");
  const [patronB, setPatronB] = useState("");
  const patronNames = standings.map(s => s.patronName);
  const teamA = standings.find(s => s.patronName === patronA);
  const teamB = standings.find(s => s.patronName === patronB);
  const fmtPar = (v: number | null) => v === null ? "--" : v > 0 ? `+${v}` : v === 0 ? "E" : `${v}`;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <select value={patronA} onChange={e => setPatronA(e.target.value)}
          className="px-3 py-2 rounded-lg border border-border bg-background text-sm">
          <option value="">Select patron...</option>
          {patronNames.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
        <select value={patronB} onChange={e => setPatronB(e.target.value)}
          className="px-3 py-2 rounded-lg border border-border bg-background text-sm">
          <option value="">Select patron...</option>
          {patronNames.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>

      {teamA && teamB ? (
        <div className="rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-2 text-center" style={{ backgroundColor: MASTERS_GREEN }}>
            <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>
              {teamA.patronName} vs {teamB.patronName}
            </h3>
          </div>
          {/* Team score comparison */}
          <div className="grid grid-cols-3 px-4 py-3 border-b border-border">
            <div className="text-center">
              <p className="text-lg font-bold font-mono" style={{ color: MASTERS_GREEN }}>{fmtPar(teamA.teamScore)}</p>
              <p className="text-xs text-muted-foreground">{teamA.teamName || teamA.patronName}</p>
            </div>
            <div className="flex items-center justify-center">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Team Score</span>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold font-mono" style={{ color: MASTERS_GREEN }}>{fmtPar(teamB.teamScore)}</p>
              <p className="text-xs text-muted-foreground">{teamB.teamName || teamB.patronName}</p>
            </div>
          </div>
          {/* Golfer-by-golfer */}
          <div className="divide-y divide-border">
            {Array.from({ length: Math.max(teamA.golfers.length, teamB.golfers.length) }, (_, i) => {
              const gA = teamA.golfers.sort((a, b) => (a.toPar ?? 999) - (b.toPar ?? 999))[i];
              const gB = teamB.golfers.sort((a, b) => (a.toPar ?? 999) - (b.toPar ?? 999))[i];
              return (
                <div key={i} className="grid grid-cols-3 px-4 py-2 text-xs">
                  <div className={`text-left ${gA?.isCut ? "opacity-40 line-through" : ""}`}>
                    <span className="font-medium">{gA?.golferName ?? "--"}</span>
                    <span className="text-muted-foreground ml-1">{gA ? fmtPar(gA.toPar) : ""}</span>
                    {gA && teamA.bestThree.includes(gA.golferName) && <span className="ml-1 text-[9px] px-1 rounded-full bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400">top 3</span>}
                  </div>
                  <div className="text-center text-muted-foreground font-bold">vs</div>
                  <div className={`text-right ${gB?.isCut ? "opacity-40 line-through" : ""}`}>
                    {gB && teamB.bestThree.includes(gB.golferName) && <span className="mr-1 text-[9px] px-1 rounded-full bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400">top 3</span>}
                    <span className="text-muted-foreground mr-1">{gB ? fmtPar(gB.toPar) : ""}</span>
                    <span className="font-medium">{gB?.golferName ?? "--"}</span>
                  </div>
                </div>
              );
            })}
          </div>
          {/* Winner indicator */}
          {teamA.teamScore !== null && teamB.teamScore !== null && (
            <div className="px-4 py-2 text-center text-xs font-bold" style={{
              backgroundColor: teamA.teamScore < teamB.teamScore ? "rgba(0,103,71,0.1)" : teamA.teamScore > teamB.teamScore ? "rgba(0,103,71,0.1)" : "rgba(255,244,79,0.1)",
              color: MASTERS_GREEN,
            }}>
              {teamA.teamScore < teamB.teamScore ? `${teamA.patronName} leads by ${teamB.teamScore - teamA.teamScore}` :
               teamA.teamScore > teamB.teamScore ? `${teamB.patronName} leads by ${teamA.teamScore - teamB.teamScore}` :
               "Tied!"}
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-8 text-muted-foreground">
          <Users size={32} className="mx-auto mb-2 opacity-30" />
          <p className="text-sm">Select two patrons to compare their teams</p>
        </div>
      )}
    </div>
  );
}

// ========== WIN PROBABILITY ==========
function WinProbability({ champStandings, teamStandings }: {
  champStandings: Array<{ patronName: string; bestGolfer: string | null; bestGolferScore: number | null }>;
  teamStandings: Array<{ patronName: string; teamScore: number | null }>;
}) {
  // Simple probability estimation based on current scores and positional gaps
  const champWithScores = champStandings.filter(s => s.bestGolferScore !== null);
  const teamWithScores = teamStandings.filter(s => s.teamScore !== null);

  const calcProbabilities = (entries: Array<{ name: string; score: number }>) => {
    if (entries.length === 0) return [];
    const minScore = Math.min(...entries.map(e => e.score));
    const maxScore = Math.max(...entries.map(e => e.score));
    const range = maxScore - minScore || 1;

    // Weight inversely by distance from lead, with exponential decay
    const rawWeights = entries.map(e => {
      const gap = e.score - minScore;
      return { name: e.name, score: e.score, weight: Math.exp(-gap * 0.5) };
    });
    const totalWeight = rawWeights.reduce((sum, w) => sum + w.weight, 0);
    return rawWeights.map(w => ({
      name: w.name,
      score: w.score,
      probability: Math.round((w.weight / totalWeight) * 100),
    })).sort((a, b) => b.probability - a.probability);
  };

  const champProbs = calcProbabilities(champWithScores.map(s => ({ name: s.patronName, score: s.bestGolferScore! })));
  const teamProbs = calcProbabilities(teamWithScores.map(s => ({ name: s.patronName, score: s.teamScore! })));
  const fmtPar = (v: number) => v > 0 ? `+${v}` : v === 0 ? "E" : `${v}`;

  if (champProbs.length === 0 && teamProbs.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <TrendingUp size={32} className="mx-auto mb-2 opacity-30" />
        <p className="text-sm">Win probabilities appear once scores are in</p>
        <p className="text-xs mt-1">Check back during the tournament!</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {champProbs.length > 0 && (
        <div className="rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-2" style={{ backgroundColor: MASTERS_DARK_GREEN }}>
            <h4 className="font-bold text-xs uppercase tracking-wider" style={{ color: MASTERS_YELLOW }}>
              Quest for the Vest - Win Probability
            </h4>
          </div>
          <div className="p-3 space-y-2">
            {champProbs.map(p => (
              <div key={p.name} className="flex items-center gap-2">
                <span className="text-xs font-medium w-16 truncate">{p.name}</span>
                <div className="flex-1 h-5 rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full flex items-center px-2 transition-all duration-700 ease-out"
                    style={{
                      width: `${Math.max(p.probability, 8)}%`,
                      backgroundColor: p.probability > 30 ? MASTERS_GREEN : p.probability > 15 ? MASTERS_GOLD : "rgba(0,103,71,0.4)",
                    }}>
                    <span className="text-[10px] font-bold text-white whitespace-nowrap">{p.probability}%</span>
                  </div>
                </div>
                <span className="text-xs font-mono text-muted-foreground w-8 text-right">{fmtPar(p.score)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {teamProbs.length > 0 && (
        <div className="rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-2" style={{ backgroundColor: MASTERS_DARK_GREEN }}>
            <h4 className="font-bold text-xs uppercase tracking-wider" style={{ color: MASTERS_YELLOW }}>
              Team Competition - Win Probability
            </h4>
          </div>
          <div className="p-3 space-y-2">
            {teamProbs.map(p => (
              <div key={p.name} className="flex items-center gap-2">
                <span className="text-xs font-medium w-16 truncate">{p.name}</span>
                <div className="flex-1 h-5 rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full flex items-center px-2 transition-all duration-700 ease-out"
                    style={{
                      width: `${Math.max(p.probability, 8)}%`,
                      backgroundColor: p.probability > 30 ? MASTERS_GREEN : p.probability > 15 ? MASTERS_GOLD : "rgba(0,103,71,0.4)",
                    }}>
                    <span className="text-[10px] font-bold text-white whitespace-nowrap">{p.probability}%</span>
                  </div>
                </div>
                <span className="text-xs font-mono text-muted-foreground w-8 text-right">{fmtPar(p.score)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <p className="text-[10px] text-muted-foreground text-center italic">
        Probabilities are estimates based on current score gaps and update as scores change
      </p>
    </div>
  );
}

// ========== BETS VIEW ==========
function BetsView() {
  const queryClient = useQueryClient();
  const onMutationError = useMutationErrorHandler();
  const { showToast } = useToast();
  const [betsName, setBetsName] = useState(() => {
    try { return localStorage.getItem("amenCornerBetsName") || sessionStorage.getItem("amenCornerBetsName") || localStorage.getItem("amenCornerChatName") || sessionStorage.getItem("amenCornerChatName") || ""; } catch { return ""; }
  });
  const updateBetsName = (name: string) => {
    setBetsName(name);
    try { localStorage.setItem("amenCornerBetsName", name); sessionStorage.setItem("amenCornerBetsName", name); } catch { /* ignore */ }
  };
  const [betTargets, setBetTargets] = useState<string[]>([]);
  const [betDesc, setBetDesc] = useState("");
  const [betStakes, setBetStakes] = useState(1);
  const [betBallType, setBetBallType] = useState("Any");
  const [showPropose, setShowPropose] = useState(false);
  const [settlingBetId, setSettlingBetId] = useState<number | null>(null);

  const { data: patronData } = useQuery({
    queryKey: ["patrons"],
    queryFn: () => call<typeof getPatrons>("getPatrons", {}),
  });
  const { data: betsData, isLoading, isError: betsError, refetch: refetchBets } = useQuery({
    queryKey: ["bets"],
    queryFn: () => call<typeof getBets>("getBets", {}),
    refetchInterval: 10000,
    staleTime: 8000,
    refetchIntervalInBackground: false,
  });

  const createMutation = useMutation({
    mutationFn: (params: { proposerName: string; targetNames: string[]; description: string; stakes: number; ballType: string }) =>
      call<typeof createBet>("createBet", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bets"] });
      setBetDesc("");
      setBetTargets([]);
      setBetStakes(1);
      setBetBallType("Any");
      setShowPropose(false);
      showToast("Wager sent!", "success");
    },
    onError: (error: Error) => onMutationError(error, "Couldn't create wager"),
  });
  const respondMutation = useMutation({
    mutationFn: (params: { betId: number; response: "accepted" | "declined"; patronName: string }) =>
      call<typeof respondToBet>("respondToBet", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bets"] });
      showToast("Response recorded!", "success");
    },
    onError: (error: Error) => onMutationError(error, "Couldn't respond to wager"),
  });
  const cancelMutation = useMutation({
    mutationFn: (params: { betId: number; patronName: string }) =>
      call<typeof cancelBet>("cancelBet", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bets"] });
      showToast("Wager cancelled", "success");
    },
    onError: (error: Error) => onMutationError(error, "Couldn't cancel wager"),
  });
  const settleMutation = useMutation({
    mutationFn: (params: { betId: number; winnerName: string; settledBy: string }) =>
      call<typeof settleBet>("settleBet", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bets"] });
      setSettlingBetId(null);
      showToast("Bet settled!", "success");
    },
    onError: (error: Error) => onMutationError(error, "Couldn't settle wager"),
  });

  const patronNames = (patronData?.patrons ?? []).filter(p => p.isActive !== false).map(p => p.name);
  const allBets = betsData?.bets ?? [];

  // Categorize bets relative to the current patron
  const pendingForMe = allBets.filter(b => b.status === "pending" && b.targetName === betsName);
  const pendingByMe = allBets.filter(b => b.status === "pending" && b.proposerName === betsName);
  const activeBets = allBets.filter(b => b.status === "accepted");
  const settledBets = allBets.filter(b => b.status === "settled");
  const declinedBets = allBets.filter(b => b.status === "declined");
  const cancelledBets = allBets.filter(b => b.status === "cancelled");
  const otherPending = allBets.filter(b => b.status === "pending" && b.targetName !== betsName && b.proposerName !== betsName);

  const patronColors = ["#006747", "#c41e3a", "#1a5c9e", "#8b5e3c", "#6b2fa0", "#c77700", "#2a7a4b", "#b91c63", "#0b6e99", "#5c6d00", "#9b3200"];
  const getColor = (name: string) => patronColors[patronNames.indexOf(name) % patronColors.length] ?? MASTERS_GREEN;

  const formatTime = (date: Date | string) => dayjs(date).tz(getUserTimeZone()).format("MMM D, h:mm A");

  const BetCard = ({ bet, showActions }: { bet: typeof allBets[0]; showActions: boolean }) => (
    <div className="rounded-xl border border-border overflow-hidden bg-card">
      <div className="px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0"
            style={{ backgroundColor: getColor(bet.proposerName) }}>
            {bet.proposerName[0]}
          </div>
          <span className="text-sm font-bold">{bet.proposerName}</span>
          <ChevronRight size={12} className="text-muted-foreground" />
          <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0"
            style={{ backgroundColor: getColor(bet.targetName) }}>
            {bet.targetName[0]}
          </div>
          <span className="text-sm font-bold">{bet.targetName}</span>
        </div>
        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
          bet.status === "pending" ? "text-yellow-700 dark:text-yellow-400 bg-yellow-100 dark:bg-yellow-950" :
          bet.status === "accepted" ? "text-green-700 dark:text-green-400 bg-green-100 dark:bg-green-950" :
          bet.status === "settled" ? "text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950" :
          "text-muted-foreground bg-muted"
        }`}>
          {bet.status}
        </span>
      </div>
      <div className="px-4 py-3 border-t border-border">
        <p className="text-sm">{bet.description}</p>
        <div className="flex items-center gap-2 mt-1.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: `${MASTERS_GREEN}15`, color: MASTERS_GREEN }}>
            {bet.stakes ?? 1} {(bet.stakes ?? 1) === 1 ? "ball" : "balls"} {bet.ballType && bet.ballType !== "Any" ? `(${bet.ballType})` : ""}
          </span>
          <span className="text-[10px] text-muted-foreground">{formatTime(bet.createdAt)}</span>
        </div>
      </div>
      {/* Action: Accept/Decline for pending bets addressed to me */}
      {showActions && bet.status === "pending" && bet.targetName === betsName && (
        <div className="px-4 py-2 border-t border-border flex gap-2">
          <button
            onClick={() => respondMutation.mutate({ betId: bet.id, response: "accepted", patronName: betsName })}
            disabled={respondMutation.isPending}
            className="flex-1 py-1.5 rounded-lg text-xs font-bold text-white" style={{ backgroundColor: MASTERS_GREEN }}>
            Accept
          </button>
          <button
            onClick={() => respondMutation.mutate({ betId: bet.id, response: "declined", patronName: betsName })}
            disabled={respondMutation.isPending}
            className="flex-1 py-1.5 rounded-lg text-xs font-bold border border-border text-muted-foreground hover:bg-muted transition-colors">
            Decline
          </button>
        </div>
      )}
      {/* Action: Cancel for pending bets I proposed */}
      {bet.status === "pending" && bet.proposerName === betsName && (
        <div className="px-4 py-2 border-t border-border">
          <button
            onClick={() => cancelMutation.mutate({ betId: bet.id, patronName: betsName })}
            disabled={cancelMutation.isPending}
            className="w-full py-1.5 rounded-lg text-xs font-bold border border-border text-muted-foreground hover:bg-muted transition-colors">
            Cancel Wager
          </button>
        </div>
      )}
      {/* Action: Settle for accepted bets involving me */}
      {showActions && bet.status === "accepted" && (bet.proposerName === betsName || bet.targetName === betsName) && (
        <div className="px-4 py-2 border-t border-border">
          {settlingBetId === bet.id ? (
            <div className="flex gap-2">
              <button
                onClick={() => settleMutation.mutate({ betId: bet.id, winnerName: bet.proposerName, settledBy: betsName })}
                disabled={settleMutation.isPending}
                className="flex-1 py-1.5 rounded-lg text-xs font-bold border-2 transition-colors" style={{ borderColor: getColor(bet.proposerName), color: getColor(bet.proposerName) }}>
                {bet.proposerName} won
              </button>
              <button
                onClick={() => settleMutation.mutate({ betId: bet.id, winnerName: bet.targetName, settledBy: betsName })}
                disabled={settleMutation.isPending}
                className="flex-1 py-1.5 rounded-lg text-xs font-bold border-2 transition-colors" style={{ borderColor: getColor(bet.targetName), color: getColor(bet.targetName) }}>
                {bet.targetName} won
              </button>
              <button onClick={() => setSettlingBetId(null)} className="px-2 py-1.5 rounded-lg text-xs text-muted-foreground hover:bg-muted">
                <X size={14} />
              </button>
            </div>
          ) : (
            <button onClick={() => setSettlingBetId(bet.id)}
              className="w-full py-1.5 rounded-lg text-xs font-medium border border-dashed transition-colors hover:bg-muted" style={{ borderColor: MASTERS_GOLD, color: MASTERS_GOLD }}>
              Settle this bet
            </button>
          )}
        </div>
      )}
      {/* Settled result */}
      {bet.status === "settled" && bet.winnerName && (
        <div className="px-4 py-2 border-t border-border flex items-center gap-2" style={{ backgroundColor: "rgba(200,169,81,0.08)" }}>
          <Trophy size={14} style={{ color: MASTERS_GOLD }} />
          <span className="text-xs font-bold" style={{ color: MASTERS_GOLD }}>
            {bet.winnerName} wins!
          </span>
          {bet.settledBy && (
            <span className="text-[10px] text-muted-foreground ml-auto">settled by {bet.settledBy}</span>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Patron picker */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">I am:</span>
        <select value={betsName} onChange={e => updateBetsName(e.target.value)}
          className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm">
          <option value="">Pick your name...</option>
          {patronNames.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>

      {!betsName && (
        <p className="text-xs text-muted-foreground text-center py-1">Select your name above to view and make wagers</p>
      )}

      {betsName && (
        <>
          {/* Propose a bet button */}
          <button onClick={() => setShowPropose(!showPropose)}
            className="w-full px-4 py-3 rounded-lg font-medium text-sm flex items-center justify-center gap-2 transition-colors"
            style={{ backgroundColor: MASTERS_GREEN, color: MASTERS_YELLOW }}>
            <Zap size={16} />
            {showPropose ? "Cancel" : "Propose a Wager"}
          </button>

          {/* Propose form */}
          {showPropose && (
            <div className="rounded-xl border border-border p-4 space-y-3 bg-card">
              <div>
                <label className="text-xs text-muted-foreground">Challenge (select one or more):</label>
                <div className="mt-1 rounded-lg border border-border bg-background p-2 max-h-40 overflow-y-auto space-y-1">
                  {patronNames.filter(n => n !== betsName).map(n => (
                    <label key={n} className="flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer hover:bg-muted transition-colors">
                      <input type="checkbox" checked={betTargets.includes(n)}
                        onChange={e => {
                          if (e.target.checked) setBetTargets(prev => [...prev, n]);
                          else setBetTargets(prev => prev.filter(t => t !== n));
                        }}
                        className="rounded border-border accent-[#006747]" />
                      <span className="text-sm">{n}</span>
                    </label>
                  ))}
                </div>
                {betTargets.length > 0 && (
                  <p className="text-[10px] text-muted-foreground mt-1">{betTargets.length} patron{betTargets.length !== 1 ? "s" : ""} selected</p>
                )}
              </div>
              <div>
                <label className="text-xs text-muted-foreground">The wager:</label>
                <textarea value={betDesc} onChange={e => setBetDesc(e.target.value)}
                  placeholder="e.g. My guy finishes higher than yours this round..."
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm" rows={2} />
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground">Golf balls:</label>
                  <div className="flex items-center gap-2 mt-1">
                    <button onClick={() => setBetStakes(Math.max(1, betStakes - 1))}
                      className="w-8 h-8 rounded-lg border border-border bg-background text-sm font-bold flex items-center justify-center hover:bg-muted transition-colors">-</button>
                    <span className="text-lg font-bold min-w-[2rem] text-center">{betStakes}</span>
                    <button onClick={() => setBetStakes(Math.min(12, betStakes + 1))}
                      className="w-8 h-8 rounded-lg border border-border bg-background text-sm font-bold flex items-center justify-center hover:bg-muted transition-colors">+</button>
                  </div>
                </div>
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground">Ball type:</label>
                  <select value={betBallType} onChange={e => setBetBallType(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm">
                    <option value="Any">Any</option>
                    <option value="Pro V1">Titleist Pro V1</option>
                    <option value="Pro V1x">Titleist Pro V1x</option>
                    <option value="TP5">TaylorMade TP5</option>
                    <option value="TP5x">TaylorMade TP5x</option>
                    <option value="Chrome Soft">Callaway Chrome Soft</option>
                    <option value="Chrome Soft X">Callaway Chrome Soft X</option>
                    <option value="Z-Star">Srixon Z-Star</option>
                    <option value="Z-Star XV">Srixon Z-Star XV</option>
                    <option value="Tour B X">Bridgestone Tour B X</option>
                    <option value="Tour B XS">Bridgestone Tour B XS</option>
                    <option value="AVX">Titleist AVX</option>
                    <option value="Velocity">Titleist Velocity</option>
                    <option value="Tour Response">TaylorMade Tour Response</option>
                    <option value="Kirkland Signature">Kirkland Signature</option>
                  </select>
                </div>
              </div>
              {betTargets.length > 0 && betDesc.trim().length > 0 && betDesc.trim().length < 10 && (
                <p className="text-xs text-destructive">Wager description should be at least 10 characters</p>
              )}
              <button
                onClick={() => {
                  if (betsName && betTargets.length > 0 && betDesc.trim()) {
                    createMutation.mutate({ proposerName: betsName, targetNames: betTargets, description: betDesc.trim(), stakes: betStakes, ballType: betBallType });
                  }
                }}
                disabled={betTargets.length === 0 || !betDesc.trim() || betDesc.trim().length < 10 || createMutation.isPending}
                className="w-full py-2 rounded-lg font-medium text-sm text-white disabled:opacity-50 transition-colors"
                style={{ backgroundColor: MASTERS_GREEN }}>
                Send Challenge{betTargets.length > 1 ? ` to ${betTargets.length} patrons` : ""}
              </button>
            </div>
          )}

        </>
      )}

      {isLoading && <div className="flex justify-center p-4"><LoadingIcon /></div>}
      {betsError && <QueryError message="Couldn't load wagers." onRetry={() => refetchBets()} />}

      {/* Pending bets for me */}
      {pendingForMe.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: MASTERS_RED }}>
            Challenges for you ({pendingForMe.length})
          </h4>
          {pendingForMe.map(b => <BetCard key={b.id} bet={b} showActions={true} />)}
        </div>
      )}

      {/* My pending bets (waiting for response) */}
      {pendingByMe.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Waiting for response ({pendingByMe.length})
          </h4>
          {pendingByMe.map(b => <BetCard key={b.id} bet={b} showActions={false} />)}
        </div>
      )}

      {/* Active bets */}
      {activeBets.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: MASTERS_GREEN }}>
            Active Bets ({activeBets.length})
          </h4>
          {activeBets.map(b => <BetCard key={b.id} bet={b} showActions={true} />)}
        </div>
      )}

      {/* Other pending (not involving me) */}
      {otherPending.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Other Pending Bets ({otherPending.length})
          </h4>
          {otherPending.map(b => <BetCard key={b.id} bet={b} showActions={false} />)}
        </div>
      )}

      {/* Settled bets */}
      {settledBets.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: MASTERS_GOLD }}>
            Settled ({settledBets.length})
          </h4>
          {settledBets.map(b => <BetCard key={b.id} bet={b} showActions={false} />)}
        </div>
      )}

      {/* Declined */}
      {declinedBets.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground opacity-50">
            Declined ({declinedBets.length})
          </h4>
          {declinedBets.map(b => <BetCard key={b.id} bet={b} showActions={false} />)}
        </div>
      )}

      {/* Cancelled */}
      {cancelledBets.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground opacity-50">
            Cancelled ({cancelledBets.length})
          </h4>
          {cancelledBets.map(b => <BetCard key={b.id} bet={b} showActions={false} />)}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !betsError && allBets.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <Zap size={32} className="mx-auto mb-2 opacity-30" />
          <p className="text-sm">No wagers yet this year</p>
          <p className="text-xs mt-1">Pick your name above and challenge someone!</p>
        </div>
      )}
    </div>
  );
}

// ========== LEADERBOARD TAB ==========
function LeaderboardTab() {
  const queryClient = useQueryClient();
  const [showHoleScores, setShowHoleScores] = useState(false);
  const [selectedGolfer, setSelectedGolfer] = useState("");
  const [showH2H, setShowH2H] = useState(false);
  const [showWinProb, setShowWinProb] = useState(false);
  const [golferSearch, setGolferSearch] = useState("");
  const { data: tournamentYearData } = useQuery({
    queryKey: ["setting", "tournament_year"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "tournament_year" }),
  });
  const { data: tournamentDatesData } = useQuery({
    queryKey: ["setting", "tournament_dates"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "tournament_dates" }),
  });
  const tournamentYear = tournamentYearData?.value || FALLBACK_YEAR;
  const tournamentDates = tournamentDatesData?.value || "April 9–12";
  const { data: champData, isLoading: champLoading, isError: champError, refetch: refetchChamp } = useQuery({
    queryKey: ["championshipStandings"],
    queryFn: () => call<typeof getChampionshipStandings>("getChampionshipStandings", {}),
    refetchInterval: 60000,
    staleTime: 55000,
    refetchIntervalInBackground: false,
  });
  const { data: teamData, isLoading: teamLoading, isError: teamError, refetch: refetchTeam } = useQuery({
    queryKey: ["teamStandings"],
    queryFn: () => call<typeof getTeamStandings>("getTeamStandings", {}),
    refetchInterval: 60000,
    staleTime: 55000,
    refetchIntervalInBackground: false,
  });
  const { data: scoresData } = useQuery({
    queryKey: ["scores"],
    queryFn: () => call<typeof getScores>("getScores", {}),
    refetchInterval: 60000,
    staleTime: 55000,
    refetchIntervalInBackground: false,
  });
  const { data: holeData } = useQuery({
    queryKey: ["holeScores", selectedGolfer],
    queryFn: () => call<typeof getHoleScores>("getHoleScores", { golferName: selectedGolfer || undefined }),
    enabled: showHoleScores,
    refetchInterval: 60000,
    staleTime: 55000,
    refetchIntervalInBackground: false,
  });
  const { data: patronData } = useQuery({
    queryKey: ["patrons"],
    queryFn: () => call<typeof getPatrons>("getPatrons", {}),
  });
  const { data: draftData } = useQuery({
    queryKey: ["draft"],
    queryFn: () => call<typeof getDraft>("getDraft", {}),
  });
  if (champLoading || teamLoading) return <SkeletonPage cards={5} cardHeight={60} />;
  if (champError || teamError) return <QueryError message="Couldn't load leaderboard data." onRetry={() => { refetchChamp(); refetchTeam(); }} />;

  const champStandings = champData?.standings ?? [];
  const teamStandings = teamData?.standings ?? [];
  const allScores = scoresData?.scores ?? [];
  const holeScores = holeData?.holeScores ?? [];
  const fmtScore = (s: number | null) => s === null ? "--" : s > 0 ? `+${s}` : s === 0 ? "E" : `${s}`;
  const roundScores = [1, 2, 3, 4].map(r => ({
    round: r,
    holes: holeScores.filter(h => h.roundNumber === r).sort((a, b) => a.holeNumber - b.holeNumber),
  })).filter(r => r.holes.length > 0);

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-xl font-bold" style={{ color: MASTERS_GREEN, fontFamily: "'Playfair Display', serif" }}>
          Leaderboards
        </h2>
      </div>

      {/* View Toggle Buttons */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[
          { id: "boards", label: "Boards", active: !showHoleScores && !showH2H && !showWinProb },
          { id: "h2h", label: "Head-to-Head", active: showH2H },
          { id: "winprob", label: "Win Prob", active: showWinProb },
          { id: "holes", label: "Hole-by-Hole", active: showHoleScores },
        ].map(btn => (
          <button key={btn.id}
            onClick={() => {
              setShowHoleScores(btn.id === "holes");
              setShowH2H(btn.id === "h2h");
              setShowWinProb(btn.id === "winprob");
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
              btn.active ? "text-white" : "bg-muted text-muted-foreground"
            }`}
            style={btn.active ? { backgroundColor: MASTERS_GREEN } : undefined}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Who Has This Golfer? Search - only on default Boards view */}
      {!showHoleScores && !showH2H && !showWinProb && <div className="relative">
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-card">
          <Search size={14} className="text-muted-foreground flex-shrink-0" />
          <input
            type="text"
            value={golferSearch}
            onChange={e => setGolferSearch(e.target.value)}
            placeholder="Who has this golfer?"
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {golferSearch && (
            <button onClick={() => setGolferSearch("")} className="text-muted-foreground hover:text-foreground">
              <X size={14} />
            </button>
          )}
        </div>
        {golferSearch.trim().length >= 2 && (() => {
          const picks = draftData?.picks ?? [];
          const q = golferSearch.trim().toLowerCase();
          const matches = picks.filter(p => p.golferName.toLowerCase().includes(q));
          return matches.length > 0 ? (
            <div className="mt-1 rounded-lg border border-border bg-card overflow-hidden divide-y divide-border">
              {matches.map(m => (
                <div key={m.id} className="px-3 py-2 flex items-center justify-between">
                  <span className="text-sm font-medium">{m.golferName}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: `${MASTERS_GREEN}15`, color: MASTERS_GREEN }}>
                    {m.patronName} {m.isCut ? "(cut)" : ""}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-1 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
              No golfer found matching "{golferSearch.trim()}"
            </div>
          );
        })()}
      </div>}

      {/* Head-to-Head View */}
      {showH2H && (
        <HeadToHeadMatchup standings={teamStandings} />
      )}

      {/* Win Probability View */}
      {showWinProb && (
        <WinProbability champStandings={champStandings} teamStandings={teamStandings} />
      )}

      {/* WD/DQ Alerts */}
      {!showHoleScores && !showH2H && !showWinProb && allScores.filter(s => s.status === "WD" || s.status === "DQ").length > 0 && (
        <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: MASTERS_RED }}>
          <div className="px-4 py-2 flex items-center gap-2" style={{ backgroundColor: "rgba(196,30,58,0.08)" }}>
            <AlertTriangle size={14} style={{ color: MASTERS_RED }} />
            <h4 className="font-bold text-xs uppercase tracking-wider" style={{ color: MASTERS_RED }}>Withdrawal / DQ Alerts</h4>
          </div>
          <div className="divide-y divide-border">
            {allScores.filter(s => s.status === "WD" || s.status === "DQ").map(s => (
              <div key={s.golferName} className="px-4 py-2 flex items-center justify-between">
                <span className="text-sm font-medium">{s.golferName}</span>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: "rgba(196,30,58,0.1)", color: MASTERS_RED }}>
                  {s.status} — Score frozen at {fmtScore(s.toPar)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!showHoleScores && !showH2H && !showWinProb ? (
        <>
          {champStandings.length > 0 ? (
            <AugustaScoreboard
              title="Quest for the Vest"
              animated
              rows={champStandings.map((s, i) => ({
                name: `${s.patronName}${s.bestGolfer ? ` (${s.bestGolfer})` : ""}`,
                score: fmtScore(s.bestGolferScore),
                highlight: i === 0 && s.bestGolferScore !== null,
              }))}
            />
          ) : (
            <AugustaScoreboard title="Quest for the Vest" rows={[]} />
          )}

          {teamStandings.length > 0 ? (
            <AugustaScoreboard
              title="Team Competition"
              animated
              rows={teamStandings.map((s, i) => ({
                name: `${s.patronName}${s.teamName ? ` (${s.teamName})` : ""}`,
                score: fmtScore(s.teamScore),
                highlight: i === 0 && s.teamScore !== null,
              }))}
            />
          ) : (
            <AugustaScoreboard title="Team Competition" rows={[]} />
          )}

          {allScores.length > 0 ? (
            <AugustaScoreboard
              title="Masters Tournament Leaderboard"
              animated
              rows={allScores
                .sort((a, b) => (a.toPar ?? 999) - (b.toPar ?? 999))
                .slice(0, 20)
                .map((s, i) => ({
                  name: s.golferName,
                  score: fmtScore(s.toPar),
                  highlight: i === 0,
                }))}
            />
          ) : (
            <AugustaScoreboard title="Masters Tournament Leaderboard" rows={[]} />
          )}

          {champStandings.length === 0 && (
            <div className="text-center py-4 text-muted-foreground">
              <p className="text-sm">Live scores begin {tournamentDates}, {tournamentYear}</p>
            </div>
          )}
        </>
      ) : showHoleScores ? (
        <>
          <select
            value={selectedGolfer}
            onChange={e => setSelectedGolfer(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-border bg-card text-sm"
          >
            <option value="">All Golfers</option>
            {allScores.sort((a, b) => (a.toPar ?? 999) - (b.toPar ?? 999)).map(s => (
              <option key={s.golferName} value={s.golferName}>{s.golferName} ({fmtScore(s.toPar)})</option>
            ))}
          </select>

          {roundScores.length > 0 ? roundScores.map(({ round, holes }) => (
            <div key={round} className="rounded-xl border border-border overflow-hidden">
              <div className="px-4 py-2" style={{ backgroundColor: MASTERS_DARK_GREEN }}>
                <h4 className="font-bold text-xs uppercase tracking-wider" style={{ color: MASTERS_YELLOW }}>Round {round}</h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-muted/50">
                      <th className="px-2 py-1 text-left font-medium">Hole</th>
                      {holes.map(h => (
                        <th key={h.holeNumber} className="px-1.5 py-1 text-center font-medium w-7">{h.holeNumber}</th>
                      ))}
                    </tr>
                    <tr className="bg-muted/30">
                      <td className="px-2 py-0.5 text-muted-foreground font-medium">Par</td>
                      {holes.map(h => (
                        <td key={h.holeNumber} className="px-1.5 py-0.5 text-center text-muted-foreground">{h.par}</td>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="px-2 py-1 font-medium">Score</td>
                      {holes.map(h => {
                        const diff = h.score - h.par;
                        return (
                          <td key={h.holeNumber} className="px-1.5 py-1 text-center">
                            <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold ${
                              diff <= -2 ? "bg-yellow-400 text-yellow-900" :
                              diff === -1 ? "bg-red-500 text-white" :
                              diff === 0 ? "" :
                              diff === 1 ? "bg-blue-500 text-white" :
                              "bg-blue-800 text-white"
                            }`}>
                              {h.score}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )) : (
            <div className="text-center py-6 text-muted-foreground">
              <Flag size={28} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm font-medium">No hole-by-hole scores recorded yet</p>
              <p className="text-xs mt-1">Detailed scoring by hole will show up here during tournament rounds.</p>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}

// ========== MASTERS TAB ==========
function MastersTab() {
  const { data: tournamentYearData } = useQuery({
    queryKey: ["setting", "tournament_year"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "tournament_year" }),
  });
  const { data: tournamentDatesData } = useQuery({
    queryKey: ["setting", "tournament_dates"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "tournament_dates" }),
  });
  const tournamentYear = tournamentYearData?.value || FALLBACK_YEAR;
  const tournamentDates = tournamentDatesData?.value || "April 9–12";
  const { data: tvData, isLoading: tvLoading, isError: tvError, refetch: refetchTv } = useQuery({
    queryKey: ["tvSchedule"],
    queryFn: () => call<typeof getTvSchedule>("getTvSchedule", {}),
  });
  const { data: newsData, isLoading: newsLoading, isError: newsError, refetch: refetchNews } = useQuery({
    queryKey: ["news"],
    queryFn: () => call<typeof getNews>("getNews", {}),
  });
  const { data: weatherData } = useQuery({
    queryKey: ["weather"],
    queryFn: () => call<typeof getWeather>("getWeather", {}),
  });

  const { data: appLinksData } = useQuery({
    queryKey: ["appLinks"],
    queryFn: () => call<typeof getAppLinks>("getAppLinks", {}),
  });
  const getLink = (key: string) => appLinksData?.links[key] || DEFAULT_LINKS[key]?.url || "";

  const tvSchedule = tvData?.schedule;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-center" style={{ color: MASTERS_GREEN, fontFamily: "'Playfair Display', serif" }}>
        Masters Tournament Particulars
      </h2>

      {/* Tournament Info */}
      <div className="rounded-xl p-[2px]" style={{ background: MASTERS_YELLOW }}>
        <div className="rounded-[10px] p-4" style={{ background: `linear-gradient(135deg, ${MASTERS_GREEN}, ${MASTERS_DARK_GREEN})` }}>
          <div className="text-center">
            <h3 className="text-lg font-bold" style={{ color: MASTERS_YELLOW, fontFamily: "'Playfair Display', serif" }}>
              The Masters Tournament {tournamentYear}
            </h3>
            <p className="text-green-100 text-sm mt-1">{tournamentDates} at Augusta National Golf Club</p>
            <p className="text-green-200 text-xs mt-1">Augusta, Georgia</p>
          </div>
        </div>
      </div>

      {/* Masters Quote */}
      <div className="relative rounded-xl p-5 text-center overflow-hidden" style={{ backgroundColor: "rgba(0,103,71,0.05)", borderLeft: `3px solid ${MASTERS_GREEN}` }}>
        <span className="absolute top-1 left-3 select-none pointer-events-none" style={{
          fontSize: "80px", lineHeight: "1", color: "rgba(0,103,71,0.07)",
          fontFamily: "'Playfair Display', serif", fontWeight: 700,
        }}>&ldquo;</span>
        <span className="absolute bottom-[-20px] right-3 select-none pointer-events-none" style={{
          fontSize: "80px", lineHeight: "1", color: "rgba(0,103,71,0.07)",
          fontFamily: "'Playfair Display', serif", fontWeight: 700,
        }}>&rdquo;</span>
        <p className="relative text-sm italic leading-relaxed" style={{ fontFamily: "'Playfair Display', serif", color: MASTERS_DARK_GREEN }}>
          "I've never been to heaven and thinking back on my life, I probably won't get the chance to go. I guess winning The Masters is as close as I'm going to get."
        </p>
        <p className="relative text-xs mt-2 font-medium" style={{ color: MASTERS_DARK_GREEN }}>
          🌸 — Fuzzy Zoeller 🌸
        </p>
      </div>

      {/* Live Streams */}
      <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: MASTERS_GOLD }}>
        <div className="px-4 py-3 flex items-center gap-2" style={{ background: `linear-gradient(135deg, ${MASTERS_GREEN}, ${MASTERS_DARK_GREEN})` }}>
          <Tv size={16} style={{ color: MASTERS_YELLOW }} />
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Live Masters Streams</h3>
        </div>
        <div className="p-3 space-y-2" style={{ backgroundColor: "var(--card)" }}>
          {[
            { name: "Amen Corner Live", desc: "Holes 11, 12 & 13", url: getLink("link_amen_corner"), highlight: true },
            { name: "Featured Groups", desc: "Follow the top pairings", url: getLink("link_featured_groups"), highlight: false },
            { name: "Holes 4, 5 & 6", desc: "Par-3 4th, Magnolia 5th, Juniper 6th", url: getLink("link_holes_4_5_6"), highlight: false },
            { name: "Holes 15 & 16", desc: "Firethorn & Redbud", url: getLink("link_holes_15_16"), highlight: false },
            { name: "Main Broadcast", desc: "Full tournament coverage", url: getLink("link_main_broadcast"), highlight: false },
          ].map(stream => (
            <a key={stream.name} href={stream.url} target="_blank" rel="noopener noreferrer"
              className={`flex items-center justify-between px-3 py-2.5 rounded-lg border transition-colors hover:bg-muted ${
                stream.highlight ? "border-2" : "border-border"
              }`}
              style={stream.highlight ? { borderColor: MASTERS_GOLD, backgroundColor: "rgba(255,244,79,0.05)" } : undefined}
            >
              <div className="flex items-center gap-2">
                {stream.highlight && <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: "#ef4444" }} />}
                <div>
                  <p className="text-sm font-medium">{stream.name}</p>
                  <p className="text-xs text-muted-foreground">{stream.desc}</p>
                </div>
              </div>
              <ExternalLink size={12} className="text-muted-foreground flex-shrink-0" />
            </a>
          ))}
          <p className="text-[10px] text-muted-foreground text-center mt-1">
            Streams available during tournament week ({tournamentDates})
          </p>
        </div>
      </div>

      {/* TV Schedule */}
      <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: MASTERS_GOLD }}>
        <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
          <Tv size={16} style={{ color: MASTERS_YELLOW }} />
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>TV & Streaming Schedule</h3>
        </div>
        {tvLoading ? (
          <div className="p-4 flex justify-center" style={{ backgroundColor: "var(--card)" }}><LoadingIcon /></div>
        ) : tvError ? (
          <QueryError message="Couldn't load TV schedule." onRetry={() => refetchTv()} />
        ) : tvSchedule ? (
          <div className="divide-y divide-border" style={{ backgroundColor: "var(--card)" }}>
            {(tvSchedule.schedule ?? []).map((s: any, i: number) => (
              <div key={i} className="px-4 py-2.5 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{s.day}</p>
                  <p className="text-xs text-muted-foreground">{s.date} - {s.timeRange}</p>
                </div>
                <span className="text-xs font-medium px-2 py-1 rounded-full bg-muted">{s.channel}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 text-center text-sm text-muted-foreground" style={{ backgroundColor: "var(--card)" }}>Schedule will be loaded shortly</div>
        )}
      </div>

      {/* Weather */}
      {weatherData?.weather && (
        <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: MASTERS_GOLD }}>
          <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
            <Cloud size={16} style={{ color: MASTERS_YELLOW }} />
            <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Augusta Weather</h3>
          </div>
          <div className="p-4" style={{ backgroundColor: "var(--card)" }}>
          <div className="flex items-center justify-between mb-3">
            <div>
              <span className="text-2xl font-bold" style={{ fontFamily: "'Courier New', monospace" }}>
                {Math.round(weatherData.weather.current.tempF)}°F
              </span>
              <p className="text-sm text-muted-foreground">{weatherData.weather.current.condition}</p>
            </div>
            <div className="text-right text-xs text-muted-foreground space-y-0.5">
              <p>Feels like {Math.round(weatherData.weather.current.feelsLikeF)}°F</p>
              <p>Humidity: {weatherData.weather.current.humidity}%</p>
              <p>Wind: {weatherData.weather.current.windMph} mph</p>
              <p>UV Index: {weatherData.weather.current.uv}</p>
            </div>
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {weatherData.weather.forecast.map((day: { date: string; maxTempF: number; minTempF: number; condition: string; chanceOfRain: number; iconUrl: string }, i: number) => (
              <div key={i} className="flex-shrink-0 text-center p-2 rounded-lg bg-muted text-xs min-w-[68px]">
                <p className="font-medium">{day.date.slice(5)}</p>
                {day.iconUrl && <img src={day.iconUrl} alt="" loading="lazy" className="w-8 h-8 mx-auto" />}
                <p className="font-bold">{Math.round(day.maxTempF)}°/{Math.round(day.minTempF)}°</p>
                {day.chanceOfRain > 0 && <p className="text-blue-500">{day.chanceOfRain}%</p>}
              </div>
            ))}
          </div>
          </div>
        </div>
      )}

      {/* News */}
      <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: MASTERS_GOLD }}>
        <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
          <Newspaper size={16} style={{ color: MASTERS_YELLOW }} />
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>News & Highlights</h3>
        </div>
        {newsLoading ? (
          <div className="p-4 flex justify-center"><LoadingIcon /></div>
        ) : newsError ? (
          <QueryError message="Couldn't load news." onRetry={() => refetchNews()} />
        ) : (
          <div className="divide-y divide-border" style={{ backgroundColor: "var(--card)" }}>
            {(newsData?.articles ?? []).map((a: { title: string; url: string; description: string; imageUrl: string; source: string; pubDate: string }, i: number) => (
              <a key={i} href={a.url} target="_blank" rel="noopener noreferrer"
                className="block px-4 py-3 hover:bg-muted transition-colors">
                <div className="flex gap-3">
                  {a.imageUrl && (
                    <img src={a.imageUrl} alt={a.title} loading="lazy" className="w-16 h-16 rounded-lg object-cover flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium line-clamp-2">{a.title}</p>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{a.source}</p>
                  </div>
                </div>
              </a>
            ))}
            {(newsData?.articles ?? []).length === 0 && (
              <div className="p-4 text-center text-sm text-muted-foreground">
                No news articles available right now
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ========== ADMIN TAB ==========
function AdminTab({ onBack }: { onBack?: () => void }) {
  const queryClient = useQueryClient();
  const onMutationError = useMutationErrorHandler();
  const [editingPatron, setEditingPatron] = useState<number | null>(null);
  const [patronForm, setPatronForm] = useState({ email: "", teamName: "" });
  const [showAddPatron, setShowAddPatron] = useState(false);
  const [newPatronForm, setNewPatronForm] = useState({ name: "", email: "", title: "" });
  const [ruleForm, setRuleForm] = useState({ ruleNumber: 1, ruleText: "" });
  const [showAddRule, setShowAddRule] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);
  const [editRuleForm, setEditRuleForm] = useState({ ruleNumber: 1, ruleText: "" });
  const [totForm, setTotForm] = useState({ year: dayjs().tz(getUserTimeZone()).year(), winnerName: "", winningText: "" });
  const [historyForm, setHistoryForm] = useState({ year: dayjs().tz(getUserTimeZone()).year(), awardType: "champion", winnerName: "" });
  const [menuUrl, setMenuUrl] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [notesEditing, setNotesEditing] = useState(false);
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);
  const [confirmMsg, setConfirmMsg] = useState({ title: "", message: "", label: "" });

  const { data: adminNotesData } = useQuery({
    queryKey: ["setting", "admin_notes"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "admin_notes" }),
  });
  const saveNotesMutation = useMutation({
    mutationFn: (value: string) => call<typeof setSetting>("setSetting", { key: "admin_notes", value }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["setting", "admin_notes"] });
      setNotesEditing(false);
    },
    onError: (error: Error) => onMutationError(error, "Couldn't save notes"),
  });

  const { data: patronData } = useQuery({
    queryKey: ["patrons"],
    queryFn: () => call<typeof getPatrons>("getPatrons", {}),
  });
  const { data: rulesData } = useQuery({
    queryKey: ["rules"],
    queryFn: () => call<typeof getRules>("getRules", {}),
  });
  const { data: draftData } = useQuery({
    queryKey: ["draft"],
    queryFn: () => call<typeof getDraft>("getDraft", {}),
  });
  const { data: menuData } = useQuery({
    queryKey: ["setting", "champion_menu"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "champion_menu" }),
  });
  const { data: championPhotoData } = useQuery({
    queryKey: ["setting", "champion_photo"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "champion_photo" }),
  });
  const { data: tournamentYearData } = useQuery({
    queryKey: ["setting", "tournament_year"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "tournament_year" }),
  });
  const { data: tournamentDatesData } = useQuery({
    queryKey: ["setting", "tournament_dates"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "tournament_dates" }),
  });
  const [editYear, setEditYear] = useState("");
  const [editDates, setEditDates] = useState("");

  const saveYearMutation = useMutation({
    mutationFn: (value: string) => call<typeof setSetting>("setSetting", { key: "tournament_year", value }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["setting", "tournament_year"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't save tournament year"),
  });
  const saveDatesMutation = useMutation({
    mutationFn: (value: string) => call<typeof setSetting>("setSetting", { key: "tournament_dates", value }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["setting", "tournament_dates"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't save tournament dates"),
  });

  const updatePatronMutation = useMutation({
    mutationFn: (params: { patronId: number; email?: string; teamName?: string }) =>
      call<typeof updatePatron>("updatePatron", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patrons"] });
      setEditingPatron(null);
    },
    onError: (error: Error) => onMutationError(error, "Couldn't update patron"),
  });

  const addRuleMutation = useMutation({
    mutationFn: (params: { ruleNumber: number; ruleText: string }) =>
      call<typeof addRule>("addRule", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rules"] });
      setRuleForm({ ruleNumber: ruleForm.ruleNumber + 1, ruleText: "" });
      setShowAddRule(false);
    },
    onError: (error: Error) => onMutationError(error, "Couldn't add rule"),
  });

  const deleteRuleMutation = useMutation({
    mutationFn: (ruleId: number) => call<typeof deleteRule>("deleteRule", { ruleId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["rules"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't delete rule"),
  });

  const updateRuleMutation = useMutation({
    mutationFn: (params: { ruleId: number; ruleNumber?: number; ruleText?: string }) =>
      call<typeof updateRule>("updateRule", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rules"] });
      setEditingRuleId(null);
    },
    onError: (error: Error) => onMutationError(error, "Couldn't update rule"),
  });

  const renumberRulesMutation = useMutation({
    mutationFn: () => call<typeof renumberRules>("renumberRules", {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["rules"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't renumber rules"),
  });

  const [uploadStatus, setUploadStatus] = useState<{ patronId: number; message: string; isError: boolean } | null>(null);
  const uploadPhotoMutation = useMutation({
    mutationFn: async ({ patronId, file }: { patronId: number; file: File }) => {
      setUploadStatus({ patronId, message: "Uploading photo...", isError: false });
      const compressed = await compressImage(file);
      console.log("uploadPhotoMutation: starting upload for patron", patronId, "file:", file.name, "size:", file.size, "compressed:", compressed.size);
      const { downloadUrl } = await uploadFile(compressed);
      console.log("uploadPhotoMutation: got downloadUrl", downloadUrl);
      const result = await call<typeof uploadPatronPhoto>("uploadPatronPhoto", {
        patronId, fileUrl: downloadUrl, fileName: file.name,
      });
      console.log("uploadPhotoMutation: server result", JSON.stringify(result));
      return result;
    },
    onSuccess: (data, variables) => {
      console.log("uploadPhotoMutation: success for patron", variables.patronId);
      setUploadStatus({ patronId: variables.patronId, message: "Photo updated!", isError: false });
      queryClient.invalidateQueries({ queryKey: ["patrons"] });
      setTimeout(() => setUploadStatus(null), 3000);
    },
    onError: (error, variables) => {
      console.error("uploadPhotoMutation: error for patron", variables.patronId, error);
      setUploadStatus({ patronId: variables.patronId, message: `Upload failed: ${error instanceof Error ? error.message : "Unknown error"}`, isError: true });
      setTimeout(() => setUploadStatus(null), 5000);
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (params: { patronId: number; isActive: boolean }) =>
      call<typeof updatePatron>("updatePatron", params),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["patrons"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't toggle patron status"),
  });

  const addPatronMutation = useMutation({
    mutationFn: (params: { name: string; email?: string; title?: string }) =>
      call<typeof addPatron>("addPatron", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patrons"] });
      setNewPatronForm({ name: "", email: "", title: "" });
      setShowAddPatron(false);
    },
    onError: (error: Error) => onMutationError(error, "Couldn't add patron"),
  });

  const deletePatronMutation = useMutation({
    mutationFn: (patronId: number) =>
      call<typeof deletePatron>("deletePatron", { patronId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["patrons"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't delete patron"),
  });

  const uploadVestMutation = useMutation({
    mutationFn: async (file: File) => {
      const compressed = await compressImage(file);
      const { downloadUrl } = await uploadFile(compressed);
      return call<typeof uploadSettingPhoto>("uploadSettingPhoto", {
        settingKey: "vest_photo", fileUrl: downloadUrl, fileName: file.name,
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["setting", "vest_photo"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't upload vest photo"),
  });

  const uploadTrophyMutation = useMutation({
    mutationFn: async (file: File) => {
      const compressed = await compressImage(file);
      const { downloadUrl } = await uploadFile(compressed);
      return call<typeof uploadSettingPhoto>("uploadSettingPhoto", {
        settingKey: "trophy_photo", fileUrl: downloadUrl, fileName: file.name,
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["setting", "trophy_photo"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't upload trophy photo"),
  });

  const { data: tournamentPhotoData } = useQuery({
    queryKey: ["tournamentPhotos"],
    queryFn: () => call<typeof getTournamentPhotos>("getTournamentPhotos", {}),
  });

  const uploadTournamentPhotoMutation = useMutation({
    mutationFn: async ({ file, caption }: { file: File; caption?: string }) => {
      const compressed = await compressImage(file);
      const { downloadUrl } = await uploadFile(compressed);
      return call<typeof uploadTournamentPhoto>("uploadTournamentPhoto", {
        fileUrl: downloadUrl, fileName: file.name, caption,
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tournamentPhotos"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't upload tournament photo"),
  });

  const deleteTournamentPhotoMutation = useMutation({
    mutationFn: (photoId: number) =>
      call<typeof deleteTournamentPhoto>("deleteTournamentPhoto", { photoId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tournamentPhotos"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't delete tournament photo"),
  });

  const saveTotMutation = useMutation({
    mutationFn: (params: { year: number; winnerName: string; winningText: string }) =>
      call<typeof saveTextOfTournament>("saveTextOfTournament", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["textOfTournament"] });
      queryClient.invalidateQueries({ queryKey: ["history"] });
    },
    onError: (error: Error) => onMutationError(error, "Couldn't save text of tournament"),
  });

  const uploadTotImageMutation = useMutation({
    mutationFn: async ({ year, file }: { year: number; file: File }) => {
      const compressed = await compressImage(file);
      const { downloadUrl } = await uploadFile(compressed);
      return call<typeof uploadTotImage>("uploadTotImage", {
        year, fileUrl: downloadUrl, fileName: file.name,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["textOfTournament"] });
      queryClient.invalidateQueries({ queryKey: ["history"] });
    },
    onError: (error: Error) => onMutationError(error, "Couldn't upload tournament image"),
  });

  const addHistoryMutation = useMutation({
    mutationFn: (params: { year: number; awardType: string; winnerName: string }) =>
      call<typeof addHistoryRecord>("addHistoryRecord", params),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["history"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't add history record"),
  });

  const newSeasonMutation = useMutation({
    mutationFn: (params: { newYear: string; newDates: string }) =>
      call<typeof startNewSeason>("startNewSeason", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["setting", "tournament_year"] });
      queryClient.invalidateQueries({ queryKey: ["setting", "tournament_dates"] });
      queryClient.invalidateQueries({ queryKey: ["draft"] });
      queryClient.invalidateQueries({ queryKey: ["mastersField"] });
    },
    onError: (error: Error) => onMutationError(error, "Couldn't start new season"),
  });

  const clearCacheMutation = useMutation({
    mutationFn: (cacheType: string) => call<typeof clearCache>("clearCache", { cacheType }),
    onSuccess: (_, cacheType) => {
      if (cacheType === "masters_field") queryClient.invalidateQueries({ queryKey: ["mastersField"] });
      else if (cacheType === "tv_schedule") queryClient.invalidateQueries({ queryKey: ["tvSchedule"] });
      else if (cacheType === "news") queryClient.invalidateQueries({ queryKey: ["news"] });
      else if (cacheType === "weather") queryClient.invalidateQueries({ queryKey: ["weather"] });
    },
    onError: (error: Error) => onMutationError(error, "Couldn't clear cache"),
  });

  const saveDraftInfoMutation = useMutation({
    mutationFn: (params: { year: number; draftDate?: string; draftTime?: string; golfersPerPatron?: number; cutsEnabled?: boolean; cutCount?: number; cutAfterRound?: number }) =>
      call<typeof saveDraft>("saveDraft", params),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["draft"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't save draft info"),
  });

  const cutGolferMutation = useMutation({
    mutationFn: (params: { pickId: number; isCut: boolean }) =>
      call<typeof cutGolfer>("cutGolfer", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["draft"] });
      queryClient.invalidateQueries({ queryKey: ["teamStandings"] });
    },
    onError: (error: Error) => onMutationError(error, "Couldn't update cut status"),
  });

  const uploadMenuMutation = useMutation({
    mutationFn: async (file: File) => {
      const compressed = await compressImage(file);
      const { downloadUrl } = await uploadFile(compressed);
      return call<typeof uploadSettingPhoto>("uploadSettingPhoto", {
        settingKey: "champion_menu", fileUrl: downloadUrl, fileName: file.name,
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["setting", "champion_menu"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't upload menu"),
  });

  const saveMenuUrlMutation = useMutation({
    mutationFn: (url: string) => call<typeof setSetting>("setSetting", { key: "champion_menu", value: url }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["setting", "champion_menu"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't save menu URL"),
  });

  const uploadChampionPhotoMutation = useMutation({
    mutationFn: async (file: File) => {
      const compressed = await compressImage(file);
      const { downloadUrl } = await uploadFile(compressed);
      return call<typeof uploadSettingPhoto>("uploadSettingPhoto", {
        settingKey: "champion_photo", fileUrl: downloadUrl, fileName: file.name,
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["setting", "champion_photo"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't upload champion photo"),
  });

  const fetchScoresMutation = useMutation({
    mutationFn: () => call<typeof fetchLiveScores>("fetchLiveScores", {}),
    onError: (error: Error) => onMutationError(error, "Couldn't fetch scores"),
  });

  const { data: challengesData } = useQuery({
    queryKey: ["challenges"],
    queryFn: () => call<typeof getChallenges>("getChallenges", {}),
  });
  const resolveChallengeMutation = useMutation({
    mutationFn: (params: { challengeId: number; status: string; resolution: string; resolvedBy: string }) =>
      call<typeof resolveChallenge>("resolveChallenge", params),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["challenges"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't resolve challenge"),
  });
  const fetchHeadshotsMutation = useMutation({
    mutationFn: () => call<typeof fetchGolferHeadshots>("fetchGolferHeadshots", {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["draft"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't fetch headshots"),
  });

  const { data: appLinksData } = useQuery({
    queryKey: ["appLinks"],
    queryFn: () => call<typeof getAppLinks>("getAppLinks", {}),
  });
  const [editingLink, setEditingLink] = useState<string | null>(null);
  const [editLinkUrl, setEditLinkUrl] = useState("");
  const saveLinkMutation = useMutation({
    mutationFn: ({ key, url }: { key: string; url: string }) =>
      call<typeof setSetting>("setSetting", { key, value: url }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["appLinks"] });
      setEditingLink(null);
      setEditLinkUrl("");
    },
    onError: (error: Error) => onMutationError(error, "Couldn't save link"),
  });
  const resetLinkMutation = useMutation({
    mutationFn: (key: string) =>
      call<typeof setSetting>("setSetting", { key, value: DEFAULT_LINKS[key]?.url || "" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["appLinks"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't reset link"),
  });

  const patronNames = patronData?.patrons.map(p => p.name) ?? [];
  const commissionerName = patronData?.patrons.find(p => p.title === "THE Commissioner")?.name ?? "Commissioner";

  return (
    <div className="space-y-6">
      <div className="rounded-xl p-4 text-center relative" style={{ backgroundColor: MASTERS_GREEN }}>
        {onBack && (
          <button onClick={onBack} className="absolute left-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg hover:bg-green-800/50 transition-colors">
            <ChevronRight size={18} style={{ color: MASTERS_YELLOW, transform: "rotate(180deg)" }} />
          </button>
        )}
        <h2 className="text-xl font-bold" style={{ color: MASTERS_YELLOW, fontFamily: "'Playfair Display', serif" }}>
          Commissioner's Dashboard
        </h2>
        <p className="text-green-200 text-xs mt-1">{(() => { const comm = patronData?.patrons.find(p => p.title === "THE Commissioner"); return comm ? `${comm.name} - THE Commissioner` : "Commissioner's Controls"; })()}</p>
      </div>

      {/* Tournament Year & Dates */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
          <Calendar size={16} style={{ color: MASTERS_YELLOW }} />
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Tournament Year & Dates</h3>
        </div>
        <div className="p-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            Set the tournament year and dates displayed throughout the app (e.g. "2026" and "April 9–12").
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder={tournamentYearData?.value || FALLBACK_YEAR}
              value={editYear}
              onChange={e => setEditYear(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm"
            />
            <button
              onClick={() => { if (editYear.trim()) { saveYearMutation.mutate(editYear.trim()); setEditYear(""); } }}
              disabled={!editYear.trim() || saveYearMutation.isPending}
              className="px-3 py-2 rounded-lg text-white text-xs font-medium disabled:opacity-50"
              style={{ backgroundColor: MASTERS_GREEN }}
            >
              Save Year
            </button>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder={tournamentDatesData?.value || "April 9–12"}
              value={editDates}
              onChange={e => setEditDates(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm"
            />
            <button
              onClick={() => { if (editDates.trim()) { saveDatesMutation.mutate(editDates.trim()); setEditDates(""); } }}
              disabled={!editDates.trim() || saveDatesMutation.isPending}
              className="px-3 py-2 rounded-lg text-white text-xs font-medium disabled:opacity-50"
              style={{ backgroundColor: MASTERS_GREEN }}
            >
              Save Dates
            </button>
          </div>
          <p className="text-[10px] text-muted-foreground">
            Current: <strong>{tournamentYearData?.value || FALLBACK_YEAR}</strong> · <strong>{tournamentDatesData?.value || "April 9–12"}</strong>
          </p>
        </div>
      </div>

      {/* Commissioner's Notes */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
          <Pencil size={16} style={{ color: MASTERS_YELLOW }} />
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Notes</h3>
        </div>
        <div className="p-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            Jot down reminders, to-dos, or anything you want to remember.
          </p>
          {notesEditing ? (
            <>
              <textarea
                value={adminNotes}
                onChange={e => setAdminNotes(e.target.value)}
                placeholder="Type your notes here..."
                rows={6}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm resize-y"
                style={{ minHeight: "100px" }}
              />
              <div className="flex gap-2">
                <button
                  onClick={() => saveNotesMutation.mutate(adminNotes)}
                  disabled={saveNotesMutation.isPending}
                  className="px-3 py-2 rounded-lg text-white text-xs font-medium disabled:opacity-50"
                  style={{ backgroundColor: MASTERS_GREEN }}
                >
                  {saveNotesMutation.isPending ? "Saving..." : "Save"}
                </button>
                <button
                  onClick={() => { setAdminNotes(adminNotesData?.value || ""); setNotesEditing(false); }}
                  className="px-3 py-2 rounded-lg text-xs font-medium border border-border"
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <div
              onClick={() => { setAdminNotes(adminNotesData?.value || ""); setNotesEditing(true); }}
              className="cursor-pointer rounded-lg border border-border p-3 min-h-[60px] hover:bg-muted/30 transition-colors"
            >
              {adminNotesData?.value ? (
                <p className="text-sm whitespace-pre-wrap">{adminNotesData.value}</p>
              ) : (
                <p className="text-sm text-muted-foreground italic">Tap to add notes...</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Export Season Data */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
          <ExternalLink size={16} style={{ color: MASTERS_YELLOW }} />
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Export Season Data</h3>
        </div>
        <div className="p-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            Download a complete snapshot of this season's data — picks, scores, bets, rulings, and more.
          </p>
          <button
            onClick={async () => {
              try {
                const data = await call<typeof exportSeasonData>("exportSeasonData", {});
                const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `quest-for-the-vest-${data.year}.json`;
                a.click();
                URL.revokeObjectURL(url);
              } catch (e) {
                console.error("Export failed:", e);
              }
            }}
            className="w-full py-2.5 rounded-lg text-white text-sm font-bold"
            style={{ backgroundColor: MASTERS_GREEN }}
          >
            Download Season Data
          </button>
        </div>
      </div>

      {/* Start New Season */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
          <RefreshCw size={16} style={{ color: MASTERS_YELLOW }} />
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Start New Season</h3>
        </div>
        <div className="p-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            Use this at the end of each tournament to set up a new year. This updates the year and dates across the app, creates a fresh draft, and clears the field cache. All previous year data (picks, scores, history) is preserved.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="New year (e.g. 2027)"
              value={editYear}
              onChange={e => setEditYear(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm"
            />
            <input
              type="text"
              placeholder="Dates (e.g. April 10–13)"
              value={editDates}
              onChange={e => setEditDates(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm"
            />
          </div>
          <button
            onClick={() => {
              const yearVal = editYear.trim();
              const datesVal = editDates.trim();
              if (!yearVal || !datesVal) return;
              if (!/^\d{4}$/.test(yearVal)) { alert("Please enter a valid 4-digit year (e.g. 2027)"); return; }
              setConfirmMsg({ title: "Start New Season", message: `Start new season for ${yearVal}? This will switch the entire app to the new year. Previous data is preserved.`, label: "Start Season" });
              setConfirmAction(() => () => {
                newSeasonMutation.mutate({ newYear: yearVal, newDates: datesVal });
                setEditYear("");
                setEditDates("");
              });
            }}
            disabled={!editYear.trim() || !editDates.trim() || newSeasonMutation.isPending}
            className="w-full py-2.5 rounded-lg text-white text-sm font-bold disabled:opacity-50"
            style={{ backgroundColor: MASTERS_GREEN }}
          >
            {newSeasonMutation.isPending ? "Starting New Season..." : "Start New Season"}
          </button>
          {newSeasonMutation.isSuccess && (
            <p className="text-xs text-center" style={{ color: MASTERS_GREEN }}>New season started successfully!</p>
          )}
        </div>
      </div>

      {/* Reigning Champion Photo */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
          <Trophy size={16} style={{ color: MASTERS_YELLOW }} />
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Reigning Champion Photo</h3>
        </div>
        <div className="p-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            Upload a photo of the reigning champion. This will display on the Home page in the Reigning Champion box.
          </p>
          <label className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-lg text-sm font-medium border-2 border-dashed transition-colors hover:bg-muted" style={{ borderColor: MASTERS_GREEN, color: MASTERS_GREEN, cursor: "pointer" }}>
            <Upload size={16} /> {championPhotoData?.value ? "Change photo" : "Upload photo"}
            <input type="file" accept="image/*" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) uploadChampionPhotoMutation.mutate(f); }} />
          </label>
          {uploadChampionPhotoMutation.isPending && (
            <p className="text-xs text-muted-foreground text-center">Uploading photo...</p>
          )}
          {championPhotoData?.value && (
            <div className="rounded-lg overflow-hidden border border-border">
              <img src={championPhotoData.value} alt="Reigning Champion" loading="lazy" className="w-full object-contain" style={{ maxHeight: 200 }} />
              <p className="text-[10px] text-muted-foreground text-center py-1">Current champion photo</p>
            </div>
          )}
        </div>
      </div>

      {/* Champion's 4th of July Dinner Menu */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
          <Crown size={16} style={{ color: MASTERS_YELLOW }} />
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Champion's 4th of July Dinner Menu</h3>
        </div>
        <div className="p-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            Upload the Champion's dinner menu as an image. Accepted formats: JPG, PNG, or GIF. You can upload a photo from your device or paste a direct link to an image.
          </p>

          {/* Upload from device */}
          <label className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-lg text-sm font-medium border-2 border-dashed transition-colors hover:bg-muted" style={{ borderColor: MASTERS_GREEN, color: MASTERS_GREEN, cursor: "default" }}>
            <Upload size={16} /> Upload menu image from device
            <input type="file" accept="image/jpeg,image/png,image/gif" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) uploadMenuMutation.mutate(f); }} />
          </label>

          {/* Or paste URL */}
          <div className="flex items-center gap-2">
            <div className="flex-1 h-px bg-border" />
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">or paste image URL</span>
            <div className="flex-1 h-px bg-border" />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={menuUrl}
              onChange={e => setMenuUrl(e.target.value)}
              placeholder="https://example.com/menu.jpeg"
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-border bg-background"
            />
            <button
              onClick={() => { if (menuUrl.trim()) saveMenuUrlMutation.mutate(menuUrl.trim()); }}
              disabled={!menuUrl.trim() || saveMenuUrlMutation.isPending}
              className="px-3 py-2 text-xs rounded-lg text-white font-medium disabled:opacity-50"
              style={{ backgroundColor: MASTERS_GREEN }}
            >
              Save
            </button>
          </div>
          {(uploadMenuMutation.isPending || saveMenuUrlMutation.isPending) && (
            <p className="text-xs text-muted-foreground text-center">Saving menu...</p>
          )}

          {/* Current menu preview */}
          {menuData?.value && (
            <div className="rounded-lg overflow-hidden border border-border">
              <img src={menuData.value} alt="Current menu" loading="lazy" className="w-full object-contain" style={{ maxHeight: 200 }} />
              <p className="text-[10px] text-muted-foreground text-center py-1">Current menu</p>
            </div>
          )}
        </div>
      </div>

      {/* Tournament Photos */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-3" style={{ backgroundColor: MASTERS_GREEN }}>
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Tournament Photos</h3>
        </div>
        <div className="p-3 space-y-3">
          <label className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-lg text-sm font-medium border-2 border-dashed transition-colors hover:bg-muted" style={{ borderColor: MASTERS_GREEN, color: MASTERS_GREEN, cursor: "default" }}>
            <Upload size={16} /> Upload photo
            <input type="file" accept="image/*" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) uploadTournamentPhotoMutation.mutate({ file: f }); }} />
          </label>
          {uploadTournamentPhotoMutation.isPending && (
            <p className="text-xs text-muted-foreground text-center">Uploading photo...</p>
          )}
          {(tournamentPhotoData?.photos ?? []).length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {(tournamentPhotoData?.photos ?? []).map(photo => (
                <div key={photo.id} className="relative group rounded-lg overflow-hidden border border-border">
                  <img src={photo.photoUrl} alt={photo.caption || "Tournament photo"} loading="lazy" className="w-full h-20 object-cover" />
                  <button
                    onClick={() => {
                      setConfirmMsg({ title: "Delete Photo", message: "Are you sure you want to delete this photo?", label: "Delete" });
                      setConfirmAction(() => () => deleteTournamentPhotoMutation.mutate(photo.id));
                    }}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X size={10} className="text-white" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Patron Management */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-3 flex items-center justify-between" style={{ backgroundColor: MASTERS_GREEN }}>
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Manage Patrons</h3>
          <button onClick={() => setShowAddPatron(!showAddPatron)}
            className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg"
            style={{ backgroundColor: "rgba(255,244,79,0.2)", color: MASTERS_YELLOW }}>
            <Plus size={12} /> Add
          </button>
        </div>
        {showAddPatron && (
          <div className="px-4 py-3 border-b border-border bg-muted/30 space-y-2">
            <input type="text" value={newPatronForm.name} placeholder="Name"
              onChange={e => setNewPatronForm({ ...newPatronForm, name: e.target.value })}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background" />
            <input type="email" value={newPatronForm.email} placeholder="Email (optional)"
              onChange={e => setNewPatronForm({ ...newPatronForm, email: e.target.value })}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background" />
            <input type="text" value={newPatronForm.title} placeholder="Title (optional)"
              onChange={e => setNewPatronForm({ ...newPatronForm, title: e.target.value })}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background" />
            {newPatronForm.name.trim() && newPatronForm.name.trim().length < 2 && (
              <p className="text-xs text-destructive">Name must be at least 2 characters</p>
            )}
            <div className="flex gap-2">
              <button onClick={() => { if (newPatronForm.name.trim()) addPatronMutation.mutate({ name: newPatronForm.name.trim(), email: newPatronForm.email.trim() || undefined, title: newPatronForm.title.trim() || undefined }); }}
                disabled={!newPatronForm.name.trim() || newPatronForm.name.trim().length < 2 || addPatronMutation.isPending}
                className="px-3 py-1.5 text-xs rounded-lg text-white disabled:opacity-50" style={{ backgroundColor: MASTERS_GREEN }}>
                Add Patron
              </button>
              <button onClick={() => setShowAddPatron(false)}
                className="px-3 py-1.5 text-xs rounded-lg border border-border">
                Cancel
              </button>
            </div>
          </div>
        )}
        <div className="divide-y divide-border">
          {(patronData?.patrons ?? []).map(p => (
            <div key={p.id} className={`px-4 py-3 ${p.isActive === false ? "opacity-50" : ""}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <label className="relative flex-shrink-0" style={{ cursor: "pointer" }}>
                    {p.photoUrl ? (
                      <img src={p.photoUrl} alt={p.name} loading="lazy" className="w-12 h-12 rounded-lg object-cover" />
                    ) : (
                      <div className="w-12 h-12 rounded-lg flex items-center justify-center text-sm font-bold text-white" style={{ backgroundColor: MASTERS_GREEN }}>
                        {p.name[0]}
                      </div>
                    )}
                    {uploadStatus?.patronId === p.id && !uploadStatus.isError && uploadStatus.message.includes("Uploading") ? (
                      <div className="absolute inset-0 rounded-lg flex items-center justify-center" style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
                        <RefreshCw size={16} className="text-white animate-spin" />
                      </div>
                    ) : (
                      <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center text-white" style={{ backgroundColor: MASTERS_GOLD, border: "2px solid var(--background)" }}>
                        <Upload size={9} />
                      </div>
                    )}
                    <input type="file" accept="image/*" className="hidden"
                      onChange={e => { const f = e.target.files?.[0]; if (f) uploadPhotoMutation.mutate({ patronId: p.id, file: f }); e.currentTarget.value = ""; }} />
                  </label>
                  <div>
                    <p className="text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-muted-foreground">{p.email || "No email"}</p>
                    {uploadStatus?.patronId === p.id && (
                      <p className={`text-xs mt-0.5 ${uploadStatus.isError ? "text-red-500" : "text-green-600"}`}>
                        {uploadStatus.message}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleActiveMutation.mutate({ patronId: p.id, isActive: !p.isActive })}
                    className="text-[10px] px-2 py-0.5 rounded-full font-medium"
                    style={p.isActive !== false
                      ? { backgroundColor: `${MASTERS_GREEN}20`, color: MASTERS_GREEN }
                      : { backgroundColor: "rgba(150,150,150,0.15)", color: "#999" }
                    }
                  >
                    {p.isActive !== false ? "Active" : "Inactive"}
                  </button>
                  <button onClick={() => {
                    setEditingPatron(editingPatron === p.id ? null : p.id);
                    setPatronForm({ email: p.email || "", teamName: p.teamName || "" });
                  }} className="p-1 rounded hover:bg-muted transition-colors">
                    <Settings size={12} className="text-muted-foreground" />
                  </button>
                  <button onClick={() => {
                      setConfirmMsg({ title: "Remove Patron", message: `Remove ${p.name} from the tournament?`, label: "Remove" });
                      setConfirmAction(() => () => deletePatronMutation.mutate(p.id));
                    }}
                    className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950 transition-colors">
                    <Trash2 size={12} className="text-red-400" />
                  </button>
                </div>
              </div>
              {editingPatron === p.id && (
                <div className="mt-2 space-y-2">
                  <input type="email" value={patronForm.email} placeholder="Email"
                    onChange={e => setPatronForm({ ...patronForm, email: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background" />
                  <input type="text" value={patronForm.teamName} placeholder="Team Name"
                    onChange={e => setPatronForm({ ...patronForm, teamName: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background" />
                  <button onClick={() => updatePatronMutation.mutate({
                    patronId: p.id, email: patronForm.email, teamName: patronForm.teamName,
                  })} className="px-3 py-1.5 text-xs rounded-lg text-white" style={{ backgroundColor: MASTERS_GREEN }}>
                    Save
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Draft Settings */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-3" style={{ backgroundColor: MASTERS_GREEN }}>
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Draft Settings</h3>
        </div>
        <div className="p-4 space-y-4">
          {/* Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Date</label>
              <input type="date"
                key={`draft-date-${draftData?.draft?.draftDate || "empty"}`}
                defaultValue={draftData?.draft?.draftDate || ""}
                onChange={e => {
                  console.log("Draft date onChange:", e.target.value);
                  saveDraftInfoMutation.mutate({ year: dayjs().tz(getUserTimeZone()).year(), draftDate: e.target.value });
                }}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Time (CT)</label>
              {(() => {
                const saved = draftData?.draft?.draftTime || "";
                const parts = saved.split(":");
                const savedH = parseInt(parts[0] ?? "0", 10);
                const savedM = parts[1] ?? "00";
                const savedHour12 = saved ? (savedH === 0 ? "12" : savedH > 12 ? String(savedH - 12) : String(savedH)) : "";
                const savedAmPm = saved ? (savedH >= 12 ? "PM" : "AM") : "";
                const savedMinute = saved ? savedM : "";
                const toTime24 = (h: string, m: string, ap: string) => {
                  if (!h || !m || !ap) return "";
                  let hour = parseInt(h, 10);
                  if (ap === "AM" && hour === 12) hour = 0;
                  if (ap === "PM" && hour !== 12) hour += 12;
                  return `${String(hour).padStart(2, "0")}:${m}`;
                };
                return (
                  <div className="flex gap-1 mt-1">
                    <select
                      id="draft-hour"
                      key={`draft-hour-${savedHour12}`}
                      defaultValue={savedHour12}
                      onChange={e => {
                        const h = e.target.value;
                        const m = (document.getElementById("draft-minute") as HTMLSelectElement)?.value || "00";
                        const ap = (document.getElementById("draft-ampm") as HTMLSelectElement)?.value || "AM";
                        const t = toTime24(h, m, ap);
                        console.log("Draft time save:", t);
                        if (t) saveDraftInfoMutation.mutate({ year: dayjs().tz(getUserTimeZone()).year(), draftTime: t });
                      }}
                      className="flex-1 px-2 py-2 rounded-lg border border-border bg-background text-sm"
                    >
                      <option value="">Hr</option>
                      {[1,2,3,4,5,6,7,8,9,10,11,12].map(h => (
                        <option key={h} value={String(h)}>{h}</option>
                      ))}
                    </select>
                    <select
                      id="draft-minute"
                      key={`draft-min-${savedMinute}`}
                      defaultValue={savedMinute}
                      onChange={e => {
                        const m = e.target.value;
                        const h = (document.getElementById("draft-hour") as HTMLSelectElement)?.value;
                        const ap = (document.getElementById("draft-ampm") as HTMLSelectElement)?.value || "AM";
                        if (h && m) {
                          const t = toTime24(h, m, ap);
                          console.log("Draft time save:", t);
                          if (t) saveDraftInfoMutation.mutate({ year: dayjs().tz(getUserTimeZone()).year(), draftTime: t });
                        }
                      }}
                      className="flex-1 px-2 py-2 rounded-lg border border-border bg-background text-sm"
                    >
                      <option value="">Min</option>
                      {["00","15","30","45"].map(m => (
                        <option key={m} value={m}>:{m}</option>
                      ))}
                    </select>
                    <select
                      id="draft-ampm"
                      key={`draft-ampm-${savedAmPm}`}
                      defaultValue={savedAmPm}
                      onChange={e => {
                        const ap = e.target.value;
                        const h = (document.getElementById("draft-hour") as HTMLSelectElement)?.value;
                        const m = (document.getElementById("draft-minute") as HTMLSelectElement)?.value || "00";
                        if (h && m) {
                          const t = toTime24(h, m, ap);
                          console.log("Draft time save:", t);
                          if (t) saveDraftInfoMutation.mutate({ year: dayjs().tz(getUserTimeZone()).year(), draftTime: t });
                        }
                      }}
                      className="flex-1 px-2 py-2 rounded-lg border border-border bg-background text-sm"
                    >
                      <option value="">--</option>
                      <option value="AM">AM</option>
                      <option value="PM">PM</option>
                    </select>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Golfers Per Patron */}
          <div>
            <label className="text-xs text-muted-foreground">Golfers Per Patron</label>
            <select
              value={draftData?.draft?.golfersPerPatron ?? 6}
              onChange={e => saveDraftInfoMutation.mutate({ year: dayjs().tz(getUserTimeZone()).year(), golfersPerPatron: parseInt(e.target.value) })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm"
            >
              {[3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                <option key={n} value={n}>{n} golfers</option>
              ))}
            </select>
          </div>

          {/* Cuts Toggle */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Enable Cuts</p>
              <p className="text-[10px] text-muted-foreground">Golfers can be marked as cut during the tournament</p>
            </div>
            <button
              onClick={() => saveDraftInfoMutation.mutate({ year: dayjs().tz(getUserTimeZone()).year(), cutsEnabled: !(draftData?.draft?.cutsEnabled !== false) })}
              className="text-xs px-3 py-1 rounded-full font-medium"
              style={draftData?.draft?.cutsEnabled !== false
                ? { backgroundColor: `${MASTERS_GREEN}20`, color: MASTERS_GREEN }
                : { backgroundColor: "rgba(150,150,150,0.15)", color: "#999" }
              }
            >
              {draftData?.draft?.cutsEnabled !== false ? "On" : "Off"}
            </button>
          </div>

          {/* Cut Details (only when cuts enabled) */}
          {draftData?.draft?.cutsEnabled !== false && (
            <div className="grid grid-cols-2 gap-3 pl-2 border-l-2" style={{ borderColor: MASTERS_GREEN }}>
              <div>
                <label className="text-xs text-muted-foreground">Golfers Cut Per Patron</label>
                <select
                  value={draftData?.draft?.cutCount ?? 2}
                  onChange={e => saveDraftInfoMutation.mutate({ year: dayjs().tz(getUserTimeZone()).year(), cutCount: parseInt(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm"
                >
                  {[1, 2, 3, 4, 5].map(n => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Cut After Round</label>
                <select
                  value={draftData?.draft?.cutAfterRound ?? 2}
                  onChange={e => saveDraftInfoMutation.mutate({ year: dayjs().tz(getUserTimeZone()).year(), cutAfterRound: parseInt(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm"
                >
                  {[1, 2, 3].map(n => (
                    <option key={n} value={n}>Round {n}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cut Golfers */}
      {draftData?.draft?.cutsEnabled !== false && (draftData?.picks ?? []).length > 0 && (
        <div className="rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-3" style={{ backgroundColor: MASTERS_GREEN }}>
            <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>
              Cut Golfers (After Round {draftData?.draft?.cutAfterRound ?? 2})
            </h3>
          </div>
          <div className="divide-y divide-border">
            {(draftData?.picks ?? []).map(pick => (
              <div key={pick.id} className="flex items-center justify-between px-4 py-2">
                <div>
                  <span className="text-sm font-medium">{pick.patronName}</span>
                  <span className="text-muted-foreground"> - </span>
                  <span className="text-sm">{pick.golferName}</span>
                </div>
                <button
                  onClick={() => {
                    if (pick.isCut) {
                      cutGolferMutation.mutate({ pickId: pick.id, isCut: false });
                    } else {
                      setConfirmMsg({ title: "Cut Golfer", message: `Mark ${pick.golferName} as cut?`, label: "Cut" });
                      setConfirmAction(() => () => cutGolferMutation.mutate({ pickId: pick.id, isCut: true }));
                    }
                  }}
                  className={`px-2 py-1 rounded text-xs font-medium ${
                    pick.isCut
                      ? "bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {pick.isCut ? "Cut" : "Active"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Rules Management */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-3 flex items-center justify-between" style={{ backgroundColor: MASTERS_GREEN }}>
          <div className="flex items-center gap-2">
            <Shield size={16} style={{ color: MASTERS_YELLOW }} />
            <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Rules</h3>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                setConfirmMsg({ title: "Renumber Rules", message: "Renumber all rules sequentially (1, 2, 3...)?", label: "Renumber" });
                setConfirmAction(() => () => renumberRulesMutation.mutate());
              }}
              disabled={renumberRulesMutation.isPending}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg"
              style={{ backgroundColor: "rgba(255,244,79,0.2)", color: MASTERS_YELLOW }}
              title="Renumber all rules sequentially"
            >
              <ListOrdered size={12} />
              {renumberRulesMutation.isPending ? "..." : "Renumber"}
            </button>
            <button
              onClick={() => {
                const existingRules = rulesData?.rules ?? [];
                const maxNum = existingRules.length > 0 ? Math.max(...existingRules.map(r => r.ruleNumber)) : 0;
                setRuleForm({ ruleNumber: maxNum + 1, ruleText: "" });
                setShowAddRule(!showAddRule);
              }}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg"
              style={{ backgroundColor: "rgba(255,244,79,0.2)", color: MASTERS_YELLOW }}
            >
              <Plus size={12} /> Add
            </button>
          </div>
        </div>
        {showAddRule && (
          <div className="p-3 border-b border-border space-y-2 bg-muted/30">
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-muted-foreground">Rule #</label>
              <input type="number" value={ruleForm.ruleNumber} placeholder="Rule #"
                onChange={e => setRuleForm({ ...ruleForm, ruleNumber: parseInt(e.target.value) || 1 })}
                className="w-20 px-3 py-1.5 text-xs rounded-lg border border-border bg-background" />
            </div>
            <textarea value={ruleForm.ruleText} placeholder="Rule text..."
              onChange={e => setRuleForm({ ...ruleForm, ruleText: e.target.value })}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background" rows={3} />
            <div className="flex gap-2">
              <button onClick={() => { if (ruleForm.ruleText) addRuleMutation.mutate(ruleForm); }}
                disabled={!ruleForm.ruleText || addRuleMutation.isPending}
                className="px-3 py-1.5 text-xs rounded-lg text-white disabled:opacity-50" style={{ backgroundColor: MASTERS_GREEN }}>
                {addRuleMutation.isPending ? "Saving..." : "Add Rule"}
              </button>
              <button onClick={() => setShowAddRule(false)}
                className="px-3 py-1.5 text-xs rounded-lg text-muted-foreground hover:bg-muted">
                Cancel
              </button>
            </div>
          </div>
        )}
        <div className="divide-y divide-border">
          {(rulesData?.rules ?? []).sort((a, b) => a.ruleNumber - b.ruleNumber).map(r => (
            <div key={r.id} className="px-4 py-2">
              {editingRuleId === r.id ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-muted-foreground">Rule #</label>
                    <input type="number" value={editRuleForm.ruleNumber}
                      onChange={e => setEditRuleForm({ ...editRuleForm, ruleNumber: parseInt(e.target.value) || 1 })}
                      className="w-20 px-2 py-1 text-xs rounded-lg border border-border bg-background" />
                  </div>
                  <textarea value={editRuleForm.ruleText}
                    onChange={e => setEditRuleForm({ ...editRuleForm, ruleText: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-background min-h-[60px] resize-y" />
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        if (editRuleForm.ruleText.trim()) {
                          updateRuleMutation.mutate({
                            ruleId: r.id,
                            ruleNumber: editRuleForm.ruleNumber,
                            ruleText: editRuleForm.ruleText.trim(),
                          });
                        }
                      }}
                      disabled={!editRuleForm.ruleText.trim() || updateRuleMutation.isPending}
                      className="px-3 py-1 text-xs rounded-lg font-medium text-white disabled:opacity-50"
                      style={{ backgroundColor: MASTERS_GREEN }}
                    >
                      {updateRuleMutation.isPending ? "Saving..." : "Save"}
                    </button>
                    <button onClick={() => setEditingRuleId(null)}
                      className="px-3 py-1 text-xs rounded-lg font-medium text-muted-foreground hover:bg-muted">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm flex-1">
                    <span className="font-bold" style={{ color: MASTERS_GREEN }}>#{r.ruleNumber}:</span> {r.ruleText}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => { setEditingRuleId(r.id); setEditRuleForm({ ruleNumber: r.ruleNumber, ruleText: r.ruleText }); }}
                      className="p-1 rounded hover:bg-muted transition-colors"
                      title="Edit rule"
                    >
                      <Pencil size={12} className="text-muted-foreground" />
                    </button>
                    <button
                      onClick={() => {
                        setConfirmMsg({ title: "Delete Rule", message: `Delete Rule ${r.ruleNumber}?`, label: "Delete" });
                        setConfirmAction(() => () => deleteRuleMutation.mutate(r.id));
                      }}
                      className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                      title="Delete rule"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Add History Record */}
      <div className="rounded-xl p-4 bg-card border border-border space-y-3">
        <h3 className="font-bold text-sm" style={{ color: MASTERS_GREEN }}>Add History Record</h3>
        <div className="grid grid-cols-3 gap-2">
          <input type="number" value={historyForm.year} placeholder="Year"
            onChange={e => setHistoryForm({ ...historyForm, year: parseInt(e.target.value) || parseInt(FALLBACK_YEAR) })}
            className="px-3 py-1.5 text-xs rounded-lg border border-border bg-background" />
          <select value={historyForm.awardType}
            onChange={e => setHistoryForm({ ...historyForm, awardType: e.target.value })}
            className="px-3 py-1.5 text-xs rounded-lg border border-border bg-background">
            <option value="champion">Champion</option>
            <option value="team_champion">Team Champion</option>
            <option value="text_of_tournament">Text of Tournament</option>
            <option value="dish_duty">Dish Duty</option>
          </select>
          <select value={historyForm.winnerName}
            onChange={e => setHistoryForm({ ...historyForm, winnerName: e.target.value })}
            className="px-3 py-1.5 text-xs rounded-lg border border-border bg-background">
            <option value="">Winner...</option>
            {patronNames.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <button onClick={() => {
          if (historyForm.winnerName) addHistoryMutation.mutate(historyForm);
        }} disabled={!historyForm.winnerName}
          className="px-3 py-1.5 text-xs rounded-lg text-white disabled:opacity-50" style={{ backgroundColor: MASTERS_GREEN }}>
          Add Record
        </button>
      </div>

      {/* Text of Tournament */}
      <div className="rounded-xl p-4 bg-card border border-border space-y-3">
        <h3 className="font-bold text-sm" style={{ color: MASTERS_GREEN }}>Text of the Tournament</h3>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" value={totForm.year} placeholder="Year"
            onChange={e => setTotForm({ ...totForm, year: parseInt(e.target.value) || parseInt(FALLBACK_YEAR) })}
            className="px-3 py-1.5 text-xs rounded-lg border border-border bg-background" />
          <select value={totForm.winnerName}
            onChange={e => setTotForm({ ...totForm, winnerName: e.target.value })}
            className="px-3 py-1.5 text-xs rounded-lg border border-border bg-background">
            <option value="">Winner...</option>
            {patronNames.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <textarea value={totForm.winningText} placeholder="The winning text (or description if image)..."
          onChange={e => setTotForm({ ...totForm, winningText: e.target.value })}
          className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background" rows={3} />
        <div className="flex gap-2 items-center">
          <button onClick={() => {
            if (totForm.winnerName && totForm.winningText) saveTotMutation.mutate(totForm);
          }} disabled={!totForm.winnerName || !totForm.winningText}
            className="px-3 py-1.5 text-xs rounded-lg text-white disabled:opacity-50" style={{ backgroundColor: MASTERS_GREEN }}>
            Save Text
          </button>
          <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-border bg-card" style={{ cursor: "default" }}>
            <Upload size={12} /> Upload Image
            <input type="file" accept="image/*" className="hidden"
              onChange={e => {
                const f = e.target.files?.[0];
                if (f && totForm.year) {
                  uploadTotImageMutation.mutate({ year: totForm.year, file: f });
                }
              }} />
          </label>
          {uploadTotImageMutation.isPending && <span className="text-xs text-muted-foreground">Uploading...</span>}
        </div>
      </div>

      {/* Score Management */}
      <div className="rounded-xl p-4 bg-card border border-border space-y-3">
        <h3 className="font-bold text-sm" style={{ color: MASTERS_GREEN }}>Score Management</h3>
        <button onClick={() => fetchScoresMutation.mutate()}
          disabled={fetchScoresMutation.isPending}
          className="w-full py-2 rounded-lg text-xs font-medium text-white" style={{ backgroundColor: MASTERS_GREEN }}>
          {fetchScoresMutation.isPending ? "Fetching..." : "Fetch Live Scores from ESPN"}
        </button>
        <p className="text-xs text-muted-foreground text-center">
          Live scores available during tournament week ({tournamentDatesData?.value || "April 9–12"})
        </p>
        <button onClick={() => fetchHeadshotsMutation.mutate()}
          disabled={fetchHeadshotsMutation.isPending}
          className="w-full py-2 rounded-lg text-xs font-medium text-white" style={{ backgroundColor: MASTERS_GOLD }}>
          {fetchHeadshotsMutation.isPending ? "Fetching headshots..." : "Fetch Golfer Headshots from ESPN"}
        </button>
      </div>

      {/* Cache Refresh */}
      <div className="rounded-xl p-4 bg-card border border-border space-y-3">
        <h3 className="font-bold text-sm" style={{ color: MASTERS_GREEN }}>Cache Refresh</h3>
        <p className="text-xs text-muted-foreground">Clear cached data to force a fresh fetch from external sources.</p>
        <div className="grid grid-cols-2 gap-2">
          {([
            { key: "masters_field", label: "Masters Field" },
            { key: "tv_schedule", label: "TV Schedule" },
            { key: "news", label: "News" },
            { key: "weather", label: "Weather" },
          ] as const).map(({ key, label }) => (
            <button key={key} onClick={() => {
                setConfirmMsg({ title: "Clear Cache", message: `Clear cached ${label} data and fetch fresh?`, label: "Refresh" });
                setConfirmAction(() => () => clearCacheMutation.mutate(key));
              }}
              disabled={clearCacheMutation.isPending}
              className="py-2 rounded-lg text-xs font-medium border border-border hover:bg-muted transition-colors">
              {clearCacheMutation.isPending ? "..." : `Refresh ${label}`}
            </button>
          ))}
        </div>
      </div>

      {/* App Links Manager */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
          <ExternalLink size={16} style={{ color: MASTERS_YELLOW }} />
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>App Links</h3>
        </div>
        <div className="p-3 space-y-2">
          <p className="text-xs text-muted-foreground">
            Update external links used throughout the app. If a website changes its address, you can fix it here.
          </p>
          {Object.entries(DEFAULT_LINKS).map(([key, { label, url: defaultUrl }]) => {
            const currentUrl = appLinksData?.links[key];
            const isEditing = editingLink === key;
            const isCustom = !!currentUrl && currentUrl !== defaultUrl;
            return (
              <div key={key} className="rounded-lg border border-border p-2.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">{label}</span>
                  <div className="flex gap-1">
                    {isCustom && !isEditing && (
                      <button
                        onClick={() => resetLinkMutation.mutate(key)}
                        className="text-[10px] px-2 py-0.5 rounded border border-border hover:bg-muted transition-colors text-muted-foreground"
                      >
                        Reset
                      </button>
                    )}
                    {!isEditing && (
                      <button
                        onClick={() => { setEditingLink(key); setEditLinkUrl(currentUrl || defaultUrl); }}
                        className="text-[10px] px-2 py-0.5 rounded border border-border hover:bg-muted transition-colors"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>
                {isEditing ? (
                  <div className="space-y-1.5">
                    <input
                      type="url"
                      value={editLinkUrl}
                      onChange={e => setEditLinkUrl(e.target.value)}
                      className="w-full px-2 py-1.5 rounded border border-border bg-background text-xs"
                      placeholder="https://..."
                    />
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => { if (editLinkUrl.trim()) saveLinkMutation.mutate({ key, url: editLinkUrl.trim() }); }}
                        disabled={!editLinkUrl.trim() || saveLinkMutation.isPending}
                        className="px-2.5 py-1 rounded text-white text-[10px] font-medium disabled:opacity-50"
                        style={{ backgroundColor: MASTERS_GREEN }}
                      >
                        Save
                      </button>
                      <button
                        onClick={() => { setEditingLink(null); setEditLinkUrl(""); }}
                        className="px-2.5 py-1 rounded text-[10px] border border-border"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[10px] text-muted-foreground truncate">
                    {isCustom ? (<><span className="text-green-600 font-medium">Custom: </span>{currentUrl}</>) : defaultUrl}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Challenge Resolution */}
      {(() => {
        const pendingChallenges = (challengesData?.challenges ?? []).filter(c => c.status === "pending" || c.status === "under_review");
        if (pendingChallenges.length === 0) return null;
        return (
          <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: MASTERS_RED }}>
            <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
              <AlertTriangle size={16} style={{ color: MASTERS_YELLOW }} />
              <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Pending Challenges ({pendingChallenges.length})</h3>
            </div>
            <div className="divide-y divide-border">
              {pendingChallenges.map(c => (
                <div key={c.id} className="px-4 py-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">{c.patronName}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400">
                      {c.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">{c.challengeType.replace("_", " ")}</p>
                  <p className="text-sm">{c.description}</p>
                  {c.golferName && <p className="text-xs text-muted-foreground">Golfer: {c.golferName}</p>}
                  <div className="flex gap-2">
                    <input type="text" placeholder="Enter resolution..."
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                      onKeyDown={e => {
                        if (e.key === "Enter" && (e.target as HTMLInputElement).value.trim()) {
                          resolveChallengeMutation.mutate({
                            challengeId: c.id, status: "resolved",
                            resolution: (e.target as HTMLInputElement).value.trim(), resolvedBy: commissionerName,
                          });
                        }
                      }} />
                    <button onClick={() => {
                      const input = document.querySelector(`[data-challenge-id="${c.id}"]`) as HTMLInputElement;
                      if (input?.value.trim()) {
                        resolveChallengeMutation.mutate({
                          challengeId: c.id, status: "resolved",
                          resolution: input.value.trim(), resolvedBy: commissionerName,
                        });
                      }
                    }}
                      className="px-3 py-1.5 text-xs rounded-lg text-white" style={{ backgroundColor: MASTERS_GREEN }}>
                      Resolve
                    </button>
                    <button onClick={() => {
                      resolveChallengeMutation.mutate({
                        challengeId: c.id, status: "dismissed",
                        resolution: "Dismissed by Commissioner", resolvedBy: commissionerName,
                      });
                    }}
                      className="px-3 py-1.5 text-xs rounded-lg border border-border text-muted-foreground">
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Guide Content Editor */}
      <GuideContentEditor />

      {/* Commissioner's Playbook */}
      <CommissionerPlaybook />

      {confirmAction && (
        <ConfirmDialog
          title={confirmMsg.title}
          message={confirmMsg.message}
          confirmLabel={confirmMsg.label}
          destructive
          onConfirm={() => { confirmAction(); setConfirmAction(null); }}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </div>
  );
}

// ========== COMMISSIONER'S PLAYBOOK ==========
function CommissionerPlaybook() {
  const [expanded, setExpanded] = useState(false);
  const [activeSection, setActiveSection] = useState<"summary" | "requests" | "bonus" | "principles">("summary");

  const sections = [
    { id: "summary" as const, label: "Request Summary" },
    { id: "requests" as const, label: "Request Playbook" },
    { id: "bonus" as const, label: "Bonus Requests" },
    { id: "principles" as const, label: "Key Principles" },
  ];

  return (
    <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: MASTERS_GOLD }}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-4 py-3 flex items-center justify-between" style={{ background: `linear-gradient(135deg, ${MASTERS_GREEN}, ${MASTERS_DARK_GREEN})` }}
      >
        <div className="flex items-center gap-2">
          <BookOpen size={16} style={{ color: MASTERS_YELLOW }} />
          <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>App Development Playbook</h3>
        </div>
        <ChevronDown size={16} className={`transition-transform ${expanded ? "rotate-180" : ""}`} style={{ color: MASTERS_YELLOW }} />
      </button>

      {expanded && (
        <div className="bg-card">
          {/* Section tabs */}
          <div className="flex gap-1 overflow-x-auto p-2 border-b border-border">
            {sections.map(s => (
              <button key={s.id} onClick={() => setActiveSection(s.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  activeSection === s.id ? "text-white" : "bg-muted text-muted-foreground"
                }`}
                style={activeSection === s.id ? { backgroundColor: MASTERS_GREEN } : undefined}>
                {s.label}
              </button>
            ))}
          </div>

          <div className="p-4 space-y-4 text-sm">

            {/* ===== SUMMARY ===== */}
            {activeSection === "summary" && (
              <div className="space-y-4">
                <p className="text-muted-foreground">These are the requests that built and hardened this app, reordered for maximum effectiveness. The idea: build first, then harden the back end, then polish the front end, then test as a real user.</p>

                <div className="rounded-lg border border-border overflow-hidden">
                  <div className="px-3 py-2 font-bold text-xs uppercase tracking-wider" style={{ backgroundColor: `${MASTERS_GREEN}10`, color: MASTERS_GREEN }}>1. The Build (Your PRD)</div>
                  <div className="px-3 py-2 text-xs text-muted-foreground">
                    <p><strong className="text-foreground">What you did:</strong> Provided a detailed, plain-English description of everything the app should do.</p>
                    <p className="mt-1"><strong className="text-foreground">Lesson:</strong> Front-load your vision. The PRD is the single most important input. The more detail you give up front, the less back-and-forth needed later.</p>
                  </div>
                </div>

                <div className="rounded-lg border border-border overflow-hidden">
                  <div className="px-3 py-2 font-bold text-xs uppercase tracking-wider" style={{ backgroundColor: `${MASTERS_GREEN}10`, color: MASTERS_GREEN }}>2. Logic Audit (Race Conditions)</div>
                  <div className="px-3 py-2 text-xs text-muted-foreground">
                    <p><strong className="text-foreground">What you asked:</strong> "Perform a logic audit. Look for race conditions or edge cases. What happens if two patrons click Submit at the exact same millisecond?"</p>
                    <p className="mt-1"><strong className="text-foreground">What it found:</strong> 7 race conditions including duplicate draft picks, double-bet responses, cut golfer minimums, and tie-breaking gaps.</p>
                    <p className="mt-1"><strong className="text-foreground">Why second:</strong> Logic bugs are invisible until they cause real problems. Fix them before anyone uses the app.</p>
                  </div>
                </div>

                <div className="rounded-lg border border-border overflow-hidden">
                  <div className="px-3 py-2 font-bold text-xs uppercase tracking-wider" style={{ backgroundColor: `${MASTERS_GREEN}10`, color: MASTERS_GREEN }}>3. Dead Code & Index Audit</div>
                  <div className="px-3 py-2 text-xs text-muted-foreground">
                    <p><strong className="text-foreground">What you asked:</strong> "Identify dead code or unused data fields. Verify all year-scoped queries are properly indexed."</p>
                    <p className="mt-1"><strong className="text-foreground">What it found:</strong> 2 dead database columns, 2 dead server functions, 1 dead constant, and 6 missing indexes.</p>
                    <p className="mt-1"><strong className="text-foreground">Why third:</strong> Cleaning dead weight and adding indexes keeps the app fast as data grows over the years.</p>
                  </div>
                </div>

                <div className="rounded-lg border border-border overflow-hidden">
                  <div className="px-3 py-2 font-bold text-xs uppercase tracking-wider" style={{ backgroundColor: `${MASTERS_GREEN}10`, color: MASTERS_GREEN }}>4. Security Audit</div>
                  <div className="px-3 py-2 text-xs text-muted-foreground">
                    <p><strong className="text-foreground">What you asked:</strong> "Ensure a regular Patron cannot access Commissioner endpoints by using browser developer tools. Confirm server-side validation is protecting the scoring overrides."</p>
                    <p className="mt-1"><strong className="text-foreground">What it found:</strong> 2 functions using a weaker permission check pattern were standardized to the stricter approach.</p>
                    <p className="mt-1"><strong className="text-foreground">Why fourth:</strong> Once logic is sound and code is clean, verify nobody can bypass your rules.</p>
                  </div>
                </div>

                <div className="rounded-lg border border-border overflow-hidden">
                  <div className="px-3 py-2 font-bold text-xs uppercase tracking-wider" style={{ backgroundColor: `${MASTERS_GREEN}10`, color: MASTERS_GREEN }}>5. Front-End Performance Audit</div>
                  <div className="px-3 py-2 text-xs text-muted-foreground">
                    <p><strong className="text-foreground">What you asked:</strong> "Check payload sizes. If a user has a weak cellular signal at the golf course, will the app time out?"</p>
                    <p className="mt-1"><strong className="text-foreground">What it found:</strong> 13 queries refetching too aggressively, no lazy loading on images, chat polling too fast.</p>
                    <p className="mt-1"><strong className="text-foreground">Why fifth:</strong> Performance matters most when real users are on real phones at the golf course.</p>
                  </div>
                </div>

                <div className="rounded-lg border border-border overflow-hidden">
                  <div className="px-3 py-2 font-bold text-xs uppercase tracking-wider" style={{ backgroundColor: `${MASTERS_GREEN}10`, color: MASTERS_GREEN }}>6. UX & Onboarding Audit</div>
                  <div className="px-3 py-2 text-xs text-muted-foreground">
                    <p><strong className="text-foreground">What you asked:</strong> "Pretend you are a family member using this app for the first time. Identify dead ends. Ensure every action provides a visual success confirmation."</p>
                    <p className="mt-1"><strong className="text-foreground">What it found:</strong> No success toasts, dead code, missing helper text, draft controls visible to non-commissioners.</p>
                    <p className="mt-1"><strong className="text-foreground">Why last:</strong> UX polish only matters once everything underneath is working, secure, and fast.</p>
                  </div>
                </div>

                <div className="rounded-lg border border-border overflow-hidden">
                  <div className="px-3 py-2 font-bold text-xs uppercase tracking-wider" style={{ backgroundColor: `${MASTERS_GOLD}20`, color: MASTERS_GOLD }}>7. "Implement all of them"</div>
                  <div className="px-3 py-2 text-xs text-muted-foreground">
                    <p><strong className="text-foreground">Lesson:</strong> Ask for the report first, review it, then say "implement." This gives you veto power over what actually changes.</p>
                  </div>
                </div>
              </div>
            )}

            {/* ===== REQUEST PLAYBOOK ===== */}
            {activeSection === "requests" && (
              <div className="space-y-4">
                <p className="text-muted-foreground">Step-by-step requests to use when building your next app. Use them in this order.</p>

                <div className="rounded-lg p-3 border-l-2" style={{ borderColor: MASTERS_GREEN, backgroundColor: `${MASTERS_GREEN}08` }}>
                  <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: MASTERS_GREEN }}>Phase 1: Planning & Foundation</p>

                  <div className="space-y-3">
                    <div>
                      <p className="text-xs font-bold text-foreground">1. Define Your App</p>
                      <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">Here is what I want to build: [paste your detailed plain-English description of the app, including all features, users, roles, data, and rules]</div>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">2. Review the Plan Before Building</p>
                      <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">Before you start building, show me your plan. What pages will exist? What data will be stored? What will the user see on each screen? Walk me through it step by step.</div>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">3. Build the Core Features</p>
                      <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">Build the app based on the plan we discussed. Start with the database and server functions, then build the front end. Push it when each major section is complete so I can see progress.</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg p-3 border-l-2" style={{ borderColor: MASTERS_GOLD, backgroundColor: `${MASTERS_GOLD}08` }}>
                  <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: MASTERS_GOLD }}>Phase 2: Visual & Content Polish</p>

                  <div className="space-y-3">
                    <div>
                      <p className="text-xs font-bold text-foreground">4. Apply the Theme</p>
                      <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">Apply the visual theme across the entire app. Use [your colors/style]. Make it look professional and consistent on every screen.</div>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">5. Review and Adjust Content</p>
                      <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">Walk me through every screen of the app and describe what I will see. I want to review the labels, titles, and wording before we continue.</div>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">6. Add/Modify Specific Features</p>
                      <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">On the [page name], I want to [add/change/remove] [specific thing]. [Describe exactly what you want.]</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg p-3 border-l-2" style={{ borderColor: MASTERS_RED, backgroundColor: `${MASTERS_RED}08` }}>
                  <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: MASTERS_RED }}>Phase 3: Hardening (The Audit Sequence)</p>

                  <div className="space-y-3">
                    <div>
                      <p className="text-xs font-bold text-foreground">7. Logic Audit</p>
                      <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">Perform a logic audit on the entire application. Specifically, look for race conditions or edge cases in the scoring and draft systems. For example: What happens if two patrons click Submit at the exact same millisecond? Provide a list of these potential failures and your proposed programmatic fixes.</div>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">8. Implement Logic Fixes</p>
                      <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">Implement all of them.</div>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">9. Dead Code & Index Audit</p>
                      <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">Review the database schema and all server-side functions. Identify any dead code or data fields created during development that are no longer being used. Additionally, verify that all frequently-queried fields are properly indexed to ensure the app does not slow down as data grows over time.</div>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">10. Security Audit</p>
                      <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">Act as a security auditor. Review the permissions for the admin controls. Ensure that a regular user cannot access admin endpoints by manually changing a URL or using browser developer tools. Confirm that server-side validation is protecting all admin actions, not just hidden buttons in the UI.</div>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">11. Front-End Performance Audit</p>
                      <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">Audit the front-end performance. Check the payload size of each page. Are we fetching more data than we are displaying? If a user has a weak cellular signal, will the app time out? Suggest specific optimizations to make the app feel instantaneous on mobile devices.</div>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">12. UX & Onboarding Audit</p>
                      <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">Pretend you are someone who is using this app for the first time and is not tech-savvy. Walk through every screen. Identify any Dead Ends — screens where there is no clear Back button or Next Step instruction. Ensure every action (like submitting a form) provides an immediate visual Success confirmation.</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg p-3 border-l-2" style={{ borderColor: MASTERS_GOLD, backgroundColor: `${MASTERS_GOLD}08` }}>
                  <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: MASTERS_GOLD }}>Phase 4: Documentation</p>
                  <div>
                    <p className="text-xs font-bold text-foreground">13. Create a Playbook</p>
                    <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">Create a detailed summary of the requests that I have made that were helpful and/or informative. Put them in the order that I should have made them to be most effective and efficient. Then create a detailed list of the key specific requests that I should use when working in this environment to design and build a professional app.</div>
                  </div>
                </div>
              </div>
            )}

            {/* ===== BONUS REQUESTS ===== */}
            {activeSection === "bonus" && (
              <div className="space-y-4">
                <p className="text-muted-foreground">Use these anytime during the build process.</p>

                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-bold text-foreground">Fix a Specific Bug</p>
                    <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">On the [page name], when I [do this action], [this problem happens]. Fix it.</div>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-foreground">Ask for an Explanation</p>
                    <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">Explain to me in plain English what [feature/concept] does and why it matters.</div>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-foreground">Request a Specific Change</p>
                    <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">On the [page name], there is a [element] that says [current text]. Change it to [new text].</div>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-foreground">Pre-Event Review</p>
                    <div className="mt-1 px-3 py-2 rounded-lg bg-muted text-xs font-mono">The tournament starts in [X days]. Do a final check of all live-updating features — scores, leaderboards, notifications, and weather. Make sure everything will work during the actual event.</div>
                  </div>
                </div>
              </div>
            )}

            {/* ===== PRINCIPLES ===== */}
            {activeSection === "principles" && (
              <div className="space-y-3">
                <p className="text-muted-foreground">The principles that made this build successful.</p>

                {[
                  { num: 1, title: "Report first, implement second", desc: "Always ask for the audit/analysis before saying \"implement.\" This gives you veto power over what actually changes." },
                  { num: 2, title: "One audit at a time", desc: "Each audit request was focused on one area (logic, security, performance, UX). This kept the changes manageable and reviewable." },
                  { num: 3, title: "Specific examples help", desc: "Your race condition request included \"What happens if two patrons click Submit at the exact same millisecond?\" That concrete example produced much better results than a vague \"check for bugs.\"" },
                  { num: 4, title: "Plain English works", desc: "You never needed to use technical terms. Describing what you wanted in everyday language produced a full-featured professional app." },
                  { num: 5, title: "The order matters", desc: "Build it, make it correct, make it secure, make it fast, make it friendly. In that order." },
                ].map(p => (
                  <div key={p.num} className="flex items-start gap-3 p-3 rounded-lg" style={{ backgroundColor: `${MASTERS_GREEN}08` }}>
                    <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0" style={{ backgroundColor: MASTERS_GREEN }}>{p.num}</span>
                    <div>
                      <p className="text-xs font-bold text-foreground">{p.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{p.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const GUIDE_SECTIONS = [
  { id: "overview", category: "Tee Box", title: "What is Amen Corner?" },
  { id: "people", category: "Tee Box", title: "The People" },
  { id: "timeline", category: "Tee Box", title: "Tournament Week Timeline" },
  { id: "home", category: "App Pages", title: "Home" },
  { id: "draft", category: "App Pages", title: "Draft" },
  { id: "boards", category: "App Pages", title: "Boards (Leaderboards)" },
  { id: "stats", category: "App Pages", title: "Stats & Dashboard" },
  { id: "chat", category: "App Pages", title: "Chat" },
  { id: "masters", category: "App Pages", title: "Masters Tournament Particulars" },
  { id: "admin", category: "App Pages", title: "Administration (Commissioner Only)" },
  { id: "howdraft", category: "How It Works", title: "How the Draft Works" },
  { id: "howscoring", category: "How It Works", title: "How Scoring Works" },
  { id: "howcuts", category: "How It Works", title: "How Cuts Work" },
  { id: "howwagers", category: "How It Works", title: "How Wagers Work" },
  { id: "howdishdinner", category: "How It Works", title: "Champion's Dinner & Dish Duty" },
  { id: "scoreboard-colors", category: "Tips & FAQ", title: "Reading the Scoreboards" },
  { id: "navigation", category: "Tips & FAQ", title: "Navigating the App" },
  { id: "faq", category: "Tips & FAQ", title: "Frequently Asked Questions" },
];

function GuideContentEditor() {
  const queryClient = useQueryClient();
  const onMutationError = useMutationErrorHandler();
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [showEditor, setShowEditor] = useState(false);

  const { data: guideData } = useQuery({
    queryKey: ["guideContent"],
    queryFn: () => call<typeof getGuideContent>("getGuideContent", {}),
    enabled: showEditor,
  });

  const saveMutation = useMutation({
    mutationFn: ({ sectionId, text }: { sectionId: string; text: string }) =>
      call<typeof setSetting>("setSetting", { key: `guide_${sectionId}`, value: text }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["guideContent"] });
      setExpandedSection(null);
    },
    onError: (error: Error) => onMutationError(error, "Couldn't save guide content"),
  });

  const clearMutation = useMutation({
    mutationFn: (sectionId: string) =>
      call<typeof setSetting>("setSetting", { key: `guide_${sectionId}`, value: "" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["guideContent"] });
      setExpandedSection(null);
    },
    onError: (error: Error) => onMutationError(error, "Couldn't clear guide content"),
  });

  const overrides = guideData?.content ?? {};
  const categories = [...new Set(GUIDE_SECTIONS.map(s => s.category))];

  return (
    <div className="rounded-xl border border-border overflow-hidden">
      <button
        onClick={() => setShowEditor(!showEditor)}
        className="w-full px-4 py-3 flex items-center justify-between bg-card hover:bg-muted transition-colors"
      >
        <div className="flex items-center gap-2">
          <BookOpen size={16} style={{ color: MASTERS_GREEN }} />
          <h3 className="font-bold text-sm" style={{ color: MASTERS_GREEN }}>Guide Content</h3>
        </div>
        <ChevronDown size={14} className={`text-muted-foreground transition-transform ${showEditor ? "rotate-180" : ""}`} />
      </button>

      {showEditor && (
        <div className="border-t border-border">
          <div className="px-4 py-2 bg-muted/30">
            <p className="text-xs text-muted-foreground">Edit the text in any Guide section. Changes appear immediately. Clear to restore the original text.</p>
          </div>
          {categories.map(cat => (
            <div key={cat}>
              <div className="px-4 py-2 bg-muted/50">
                <p className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground">{cat}</p>
              </div>
              {GUIDE_SECTIONS.filter(s => s.category === cat).map(section => {
                const hasOverride = !!(overrides[section.id]?.trim());
                const isExpanded = expandedSection === section.id;
                return (
                  <div key={section.id} className="border-t border-border">
                    <button
                      onClick={() => {
                        if (isExpanded) {
                          setExpandedSection(null);
                        } else {
                          setExpandedSection(section.id);
                          setEditText(overrides[section.id] || "");
                        }
                      }}
                      className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium">{section.title}</span>
                        {hasOverride && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold" style={{ backgroundColor: `${MASTERS_GREEN}15`, color: MASTERS_GREEN }}>
                            edited
                          </span>
                        )}
                      </div>
                      <Pencil size={12} className="text-muted-foreground" />
                    </button>
                    {isExpanded && (
                      <div className="px-4 py-3 space-y-2 bg-card border-t border-border">
                        <textarea
                          value={editText}
                          onChange={e => setEditText(e.target.value)}
                          rows={8}
                          placeholder="Enter new text for this section... Use blank lines to separate paragraphs."
                          className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm resize-y"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              if (editText.trim()) {
                                saveMutation.mutate({ sectionId: section.id, text: editText.trim() });
                              }
                            }}
                            disabled={!editText.trim() || saveMutation.isPending}
                            className="flex-1 py-2 rounded-lg font-medium text-xs text-white disabled:opacity-50"
                            style={{ backgroundColor: MASTERS_GREEN }}
                          >
                            {saveMutation.isPending ? "Saving..." : "Save"}
                          </button>
                          {hasOverride && (
                            <button
                              onClick={() => clearMutation.mutate(section.id)}
                              disabled={clearMutation.isPending}
                              className="px-4 py-2 rounded-lg text-xs font-medium border border-border text-muted-foreground hover:bg-muted disabled:opacity-50"
                            >
                              Restore Original
                            </button>
                          )}
                          <button
                            onClick={() => setExpandedSection(null)}
                            className="px-4 py-2 rounded-lg text-xs font-medium border border-border text-muted-foreground hover:bg-muted"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ========== DASHBOARD TAB (Patron Standings + Comparison + Stats + History + Course) ==========
function DashboardTab() {
  const [selectedTab, setSelectedTab] = useState<"patrons" | "history" | "course" | "photos" | "wagers">("patrons");
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);
  const [confirmMsg, setConfirmMsg] = useState({ title: "", message: "", label: "" });
  const { data: dashData, isLoading: dashLoading, isError: dashError, refetch: refetchDash } = useQuery({
    queryKey: ["patronDashboard"],
    queryFn: () => call<typeof getPatronDashboard>("getPatronDashboard", {}),
    refetchInterval: 60000,
    staleTime: 55000,
    refetchIntervalInBackground: false,
  });
  const { data: courseData } = useQuery({
    queryKey: ["courseData"],
    queryFn: () => call<typeof getCourseData>("getCourseData", {}),
    enabled: selectedTab === "course",
  });
  const { data: appLinksData } = useQuery({
    queryKey: ["appLinks"],
    queryFn: () => call<typeof getAppLinks>("getAppLinks", {}),
    enabled: selectedTab === "course",
  });
  const getLink = (key: string) => appLinksData?.links[key] || DEFAULT_LINKS[key]?.url || "";

  const { data: teamData } = useQuery({
    queryKey: ["teamStandings"],
    queryFn: () => call<typeof getTeamStandings>("getTeamStandings", {}),
    refetchInterval: 60000,
    staleTime: 55000,
    refetchIntervalInBackground: false,
  });
  const { data: draftData } = useQuery({
    queryKey: ["draft"],
    queryFn: () => call<typeof getDraft>("getDraft", {}),
  });
  const { data: histData } = useQuery({
    queryKey: ["history"],
    queryFn: () => call<typeof getHistory>("getHistory", {}),
  });
  const { data: totData } = useQuery({
    queryKey: ["textOfTournament"],
    queryFn: () => call<typeof getTextOfTournament>("getTextOfTournament", {}),
  });
  const queryClient = useQueryClient();
  const onMutationError = useMutationErrorHandler();

  // Fetch bets to show badge count on Wagers tab
  const currentPatronName = (() => {
    try { return localStorage.getItem("amenCornerBetsName") || localStorage.getItem("amenCornerChatName") || ""; } catch { return ""; }
  })();
  const { data: betsDataForBadge } = useQuery({
    queryKey: ["bets"],
    queryFn: () => call<typeof getBets>("getBets", {}),
    refetchInterval: 15000,
    staleTime: 12000,
    refetchIntervalInBackground: false,
  });
  const pendingWagerCount = currentPatronName
    ? (betsDataForBadge?.bets ?? []).filter(b => b.status === "pending" && b.targetName === currentPatronName).length
    : 0;

  const { data: tournamentPhotoData } = useQuery({
    queryKey: ["tournamentPhotos"],
    queryFn: () => call<typeof getTournamentPhotos>("getTournamentPhotos", {}),
    enabled: selectedTab === "photos",
  });
  const deleteTournamentPhotoMutation = useMutation({
    mutationFn: (photoId: number) =>
      call<typeof deleteTournamentPhoto>("deleteTournamentPhoto", { photoId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tournamentPhotos"] }),
    onError: (error: Error) => onMutationError(error, "Couldn't delete tournament photo"),
  });

  // Build golfer headshot lookup from draft picks
  const golferImageMap = new Map<string, string>();
  for (const pick of draftData?.picks ?? []) {
    if (pick.golferImageUrl) {
      golferImageMap.set(pick.golferName.toLowerCase(), pick.golferImageUrl);
    }
  }

  const subTabs = [
    { id: "patrons" as const, label: "Patrons" },
    { id: "history" as const, label: "History" },
    { id: "wagers" as const, label: "Wagers" },
    { id: "course" as const, label: "Course" },
    { id: "photos" as const, label: "Photos" },
  ];

  const champions = (histData?.history ?? []).filter(h => h.awardType === "champion").sort((a, b) => b.year - a.year);
  const teamChamps = (histData?.history ?? []).filter(h => h.awardType === "team_champion").sort((a, b) => b.year - a.year);
  const textWinners = (histData?.history ?? []).filter(h => h.awardType === "text_of_tournament").sort((a, b) => b.year - a.year);
  const dishDutyRecords = (histData?.history ?? []).filter(h => h.awardType === "dish_duty").sort((a, b) => b.year - a.year);
  // Group dish duty by year so multiple names show together
  const dishDutyByYear = new Map<number, string[]>();
  for (const d of dishDutyRecords) {
    const names = dishDutyByYear.get(d.year) ?? [];
    names.push(d.winnerName);
    dishDutyByYear.set(d.year, names);
  }
  const hofMembers = histData?.hallOfFame ?? [];

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-center" style={{ color: MASTERS_GREEN, fontFamily: "'Playfair Display', serif" }}>
        Stats & Dashboard
      </h2>

      {/* Sub-tabs */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {subTabs.map(t => (
          <button key={t.id} onClick={() => setSelectedTab(t.id)}
            className={`relative px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
              selectedTab === t.id ? "text-white" : "bg-muted text-muted-foreground"
            }`}
            style={selectedTab === t.id ? { backgroundColor: MASTERS_GREEN } : undefined}>
            {t.label}
            {t.id === "wagers" && pendingWagerCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white"
                style={{ backgroundColor: "#dc2626" }}>
                {pendingWagerCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Patron Standings Dashboard */}
      {selectedTab === "patrons" && (
        <div className="space-y-4">
          {/* Patron Cards */}
          {dashLoading ? <SkeletonPage cards={6} cardHeight={72} /> : dashError ? <QueryError message="Couldn't load dashboard data." onRetry={() => refetchDash()} /> : (
            <div className="space-y-3">
              {(dashData?.dashboard ?? []).map((p, i) => (
                <div key={p.patronName} className="rounded-xl overflow-hidden" style={{
                  border: `1px solid ${MASTERS_GREEN}`,
                  backgroundColor: "var(--card)",
                }}>
                  <div className="px-4 py-2.5 flex items-center justify-between" style={{
                    background: i === 0
                      ? `linear-gradient(135deg, ${MASTERS_GREEN} 0%, ${MASTERS_DARK_GREEN} 100%)`
                      : i < 3 ? "rgba(0,103,71,0.06)" : undefined,
                  }}>
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        {p.photoUrl ? (
                          <PatronPhoto src={p.photoUrl} alt={p.patronName} />
                        ) : (
                          <div className="w-12 h-12 rounded-lg flex items-center justify-center text-sm font-bold text-white" style={{
                            backgroundColor: MASTERS_GREEN,
                            border: i === 0 ? `2px solid ${MASTERS_GOLD}` : undefined,
                          }}>
                            {p.patronName[0]}
                          </div>
                        )}
                      </div>
                      <div>
                        <span className={`text-sm font-bold ${i === 0 ? "text-white" : ""}`}>{p.patronName}</span>
                        {p.teamName && <span className={`text-xs ml-1 ${i === 0 ? "text-green-200" : "text-muted-foreground"}`}>({p.teamName})</span>}
                      </div>
                    </div>
                    <span className={`font-mono font-bold text-sm ${i === 0 ? "text-white" : ""}`} style={i === 0 ? { color: MASTERS_YELLOW } : undefined}>
                      {p.teamScore !== null ? (p.teamScore > 0 ? `+${p.teamScore}` : p.teamScore === 0 ? "E" : p.teamScore) : "--"}
                    </span>
                  </div>
                  <div className="px-4 py-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{p.totalPicks} golfers ({p.cutGolfers} cut)</span>
                    <div className="flex gap-3">
                      {p.champWins > 0 && <span className="flex items-center gap-0.5"><Crown size={10} style={{ color: MASTERS_GOLD }} />{p.champWins}</span>}
                      {p.teamWins > 0 && <span className="flex items-center gap-0.5"><Trophy size={10} style={{ color: MASTERS_GOLD }} />{p.teamWins}</span>}
                      {p.textWins > 0 && <span className="flex items-center gap-0.5"><Star size={10} style={{ color: MASTERS_GOLD }} />{p.textWins}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Team Details */}
          {(teamData?.standings ?? []).map(team => (
            <div key={team.patronName} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${MASTERS_GREEN}`, backgroundColor: "var(--card)" }}>
              <div className="px-4 py-2 flex items-center justify-between" style={{ backgroundColor: MASTERS_GREEN }}>
                <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>
                  {team.patronName} {team.teamName ? `- ${team.teamName}` : ""}
                </h3>
                <span className="text-xs font-mono" style={{ color: MASTERS_YELLOW }}>
                  {team.teamScore !== null ? (team.teamScore > 0 ? `+${team.teamScore}` : team.teamScore === 0 ? "E" : team.teamScore) : "--"}
                </span>
              </div>
              <div className="divide-y divide-border">
                {team.golfers.map((g, gi) => (
                  <div key={gi} className={`flex items-center justify-between px-4 py-2 ${g.isCut ? "opacity-40 line-through" : ""} ${
                    team.bestThree.includes(g.golferName) ? "bg-green-50 dark:bg-green-950/20" : ""
                  }`}>
                    <div className="flex items-center gap-2">
                      {(() => {
                        const imgUrl = golferImageMap.get(g.golferName.toLowerCase());
                        return imgUrl ? (
                          <img src={imgUrl} alt={g.golferName} loading="lazy" className="w-6 h-6 rounded-full object-cover flex-shrink-0" />
                        ) : (
                          <div className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white flex-shrink-0" style={{ backgroundColor: MASTERS_GOLD }}>
                            {g.golferName.split(" ").map(n => n[0]).join("")}
                          </div>
                        );
                      })()}
                      <span className="text-sm">{g.golferName}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      {g.position && <span className="text-xs text-muted-foreground">{g.position}</span>}
                      <span className="font-mono font-bold">
                        {g.toPar !== null ? (g.toPar > 0 ? `+${g.toPar}` : g.toPar === 0 ? "E" : g.toPar) : "--"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Historical Masters Data */}
      {selectedTab === "history" && (
        <div className="space-y-4">
          {/* Leuty Family History */}
          <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: MASTERS_GOLD, backgroundColor: "var(--card)" }}>
            <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
              <Crown size={18} style={{ color: MASTERS_YELLOW }} />
              <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Tournament Champions (Green Vest)</h3>
            </div>
            <div className="divide-y divide-border">
              {champions.map(c => (
                <div key={c.id} className="flex justify-between px-4 py-2.5">
                  <span className="font-bold" style={{ fontFamily: "'Courier New', monospace" }}>{c.year}</span>
                  <span className="font-medium" style={{ color: MASTERS_GREEN }}>{c.winnerName}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: MASTERS_GOLD, backgroundColor: "var(--card)" }}>
            <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
              <Trophy size={18} style={{ color: MASTERS_YELLOW }} />
              <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Team Champions</h3>
            </div>
            <div className="divide-y divide-border">
              {teamChamps.map(c => (
                <div key={c.id} className="flex justify-between px-4 py-2.5">
                  <span className="font-bold" style={{ fontFamily: "'Courier New', monospace" }}>{c.year}</span>
                  <span className="font-medium">{c.winnerName}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: MASTERS_GOLD, backgroundColor: "var(--card)" }}>
            <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: MASTERS_GREEN }}>
              <Star size={18} style={{ color: MASTERS_YELLOW }} />
              <h3 className="font-bold text-sm" style={{ color: MASTERS_YELLOW }}>Text of the Tournament</h3>
            </div>
            <div className="divide-y divide-border">
              {textWinners.map(c => {
                const totEntry = totData?.entries?.find(e => e.year === c.year);
                return (
                  <div key={c.id} className="px-4 py-2.5">
                    <div className="flex justify-between">
                      <span className="font-bold" style={{ fontFamily: "'Courier New', monospace" }}>{c.year}</span>
                      <span className="font-medium">{c.winnerName}</span>
                    </div>
                    {totEntry?.winningImageUrl && (
                      <img src={totEntry.winningImageUrl} alt="Winning text" loading="lazy" className="mt-2 rounded-lg max-w-full" style={{ maxHeight: 200 }} />
                    )}
                    {totEntry?.winningText && !totEntry?.winningImageUrl && (
                      <p className="mt-1 text-sm text-muted-foreground italic">"{totEntry.winningText}"</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dish Duty History */}
          {dishDutyByYear.size > 0 && (
            <div className="rounded-xl border-2 overflow-hidden" style={{ borderColor: MASTERS_RED, backgroundColor: "var(--card)" }}>
              <div className="px-4 py-3 flex items-center gap-2" style={{ background: `linear-gradient(135deg, #1a1a2e, ${MASTERS_DARK_GREEN}, #1a1a2e)` }}>
                <span className="text-base">🍽️</span>
                <h3 className="font-bold text-sm" style={{ color: MASTERS_RED }}>Dish Duty — 4th of July</h3>
              </div>
              <div className="divide-y divide-border">
                {Array.from(dishDutyByYear.entries()).sort((a, b) => b[0] - a[0]).map(([year, names]) => (
                  <div key={year} className="px-4 py-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold" style={{ fontFamily: "'Courier New', monospace" }}>{year}</span>
                      <div className="flex flex-wrap gap-1 justify-end">
                        {names.map(name => (
                          <span key={name} className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: "rgba(196,30,58,0.1)", color: MASTERS_RED }}>
                            {name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {hofMembers.length > 0 && (
            <div className="rounded-xl p-4 border-2" style={{ borderColor: MASTERS_GOLD, backgroundColor: "var(--card)" }}>
              <h3 className="font-bold text-sm mb-3 flex items-center gap-2" style={{ color: MASTERS_GOLD }}>
                <Award size={18} /> Hall of Fame
              </h3>
              {hofMembers.map(m => (
                <div key={m.id} className="flex justify-between items-center">
                  <span className="font-medium">{m.patronName}</span>
                  <span className="text-sm text-muted-foreground">{m.award}</span>
                </div>
              ))}
            </div>
          )}

        </div>
      )}

      {/* Course Walkthrough */}
      {selectedTab === "course" && (
        <CourseWalkthrough courseData={courseData} courseTourUrl={getLink("link_course_tour")} />
      )}

      {selectedTab === "wagers" && (
        <BetsView />
      )}

      {selectedTab === "photos" && (
        <div className="space-y-4">
          {(tournamentPhotoData?.photos ?? []).length > 0 ? (
            <div className="space-y-3">
              {(tournamentPhotoData?.photos ?? []).map(photo => (
                <div key={photo.id} className="rounded-xl overflow-hidden border border-border bg-card">
                  <img src={photo.photoUrl} alt={photo.caption || "Tournament photo"} loading="lazy" className="w-full object-contain" />
                  <div className="px-3 py-2 flex items-center justify-between">
                    <div>
                      {photo.caption && <p className="text-sm">{photo.caption}</p>}
                      <p className="text-[10px] text-muted-foreground">{photo.year}</p>
                    </div>
                    <button
                      onClick={() => {
                        setConfirmMsg({ title: "Delete Photo", message: "Are you sure you want to delete this photo?", label: "Delete" });
                        setConfirmAction(() => () => deleteTournamentPhotoMutation.mutate(photo.id));
                      }}
                      className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
                    >
                      <Trash2 size={14} className="text-red-400" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Award size={28} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm font-medium">No photos yet</p>
              <p className="text-xs mt-1">The Commissioner can upload tournament photos from the Administration page.</p>
            </div>
          )}
        </div>
      )}
      {confirmAction && (
        <ConfirmDialog
          title={confirmMsg.title}
          message={confirmMsg.message}
          confirmLabel={confirmMsg.label}
          destructive
          onConfirm={() => { confirmAction(); setConfirmAction(null); }}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </div>
  );
}

// ========== COURSE WALKTHROUGH ==========
function CourseWalkthrough({ courseData, courseTourUrl }: {
  courseData: { holes: Array<{ hole: number; name: string; par: number; yards: number; difficulty: number; description: string; history: string; avgScore: number | null; avgToPar: number | null; birdieCount: number; bogeyPlusCount: number; totalScoresRecorded: number }>; totalPar: number; totalYards: number } | undefined;
  courseTourUrl: string;
}) {
  const [expandedHole, setExpandedHole] = useState<number | null>(null);
  const amenCornerHoles = [11, 12, 13];
  const allHoles = courseData?.holes ?? [];
  const frontNine = allHoles.filter(h => h.hole <= 9);
  const backNine = allHoles.filter(h => h.hole >= 10);

  const renderHoleCard = (h: NonNullable<typeof courseData>["holes"][number]) => {
    const isExpanded = expandedHole === h.hole;
    const isAmenCorner = amenCornerHoles.includes(h.hole);
    return (
      <div key={h.hole} className={`rounded-xl border overflow-hidden transition-all ${
        isAmenCorner ? "border-2" : "border-border"
      }`} style={isAmenCorner ? { borderColor: MASTERS_GREEN } : undefined}>
        <button
          onClick={() => setExpandedHole(isExpanded ? null : h.hole)}
          className="w-full px-4 py-3 flex items-center justify-between bg-card hover:bg-muted/50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0" style={{ backgroundColor: MASTERS_GREEN }}>
              {h.hole}
            </span>
            <div className="text-left">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold">{h.name}</span>
                {isAmenCorner && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wide" style={{ backgroundColor: `${MASTERS_GREEN}15`, color: MASTERS_GREEN }}>
                    Amen Corner
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>Par {h.par}</span>
                <span>{h.yards} yds</span>
                <span>Hcp {h.difficulty}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ChevronDown size={14} className={`text-muted-foreground transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
          </div>
        </button>

        {isExpanded && (
          <div className="border-t border-border">
            <div className="px-4 py-3 space-y-3">
              <p className="text-sm text-muted-foreground leading-relaxed">{h.description}</p>

              {h.history && (
                <div className="p-3 rounded-lg bg-muted/50 border-l-2" style={{ borderColor: MASTERS_GOLD }}>
                  <p className="text-[10px] uppercase tracking-wide font-bold mb-1 flex items-center gap-1" style={{ color: MASTERS_GOLD }}>
                    <History size={10} /> Historical Context
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">{h.history}</p>
                </div>
              )}

              {h.avgToPar !== null && (
                <div className="flex gap-3 flex-wrap">
                  <div className="px-3 py-2 rounded-lg bg-muted/50 text-center">
                    <p className="text-[10px] uppercase text-muted-foreground font-medium">Avg Score</p>
                    <p className="text-sm font-bold">{h.avgScore?.toFixed(1)}</p>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-muted/50 text-center">
                    <p className="text-[10px] uppercase text-muted-foreground font-medium">Avg to Par</p>
                    <p className={`text-sm font-bold ${h.avgToPar > 0 ? "text-blue-500" : "text-red-500"}`}>
                      {h.avgToPar > 0 ? `+${h.avgToPar}` : h.avgToPar}
                    </p>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-muted/50 text-center">
                    <p className="text-[10px] uppercase text-muted-foreground font-medium">Birdies</p>
                    <p className="text-sm font-bold text-red-500">{h.birdieCount}</p>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-muted/50 text-center">
                    <p className="text-[10px] uppercase text-muted-foreground font-medium">Bogey+</p>
                    <p className="text-sm font-bold text-blue-500">{h.bogeyPlusCount}</p>
                  </div>
                </div>
              )}

              <a
                href={`https://www.masters.com/en_US/course/hole${h.hole}.html`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-muted transition-colors"
              >
                Detailed Hole Information <ExternalLink size={10} />
              </a>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl p-[2px]" style={{ background: MASTERS_GREEN }}>
        <div className="rounded-[10px] p-4 bg-card">
        <h3 className="font-bold text-sm mb-2 flex items-center gap-2" style={{ color: MASTERS_GREEN }}>
          <Landmark size={16} /> Augusta National Golf Club
        </h3>
        <div className="flex gap-4 text-sm text-muted-foreground mb-3">
          <span>Par {courseData?.totalPar ?? 72}</span>
          <span>{courseData?.totalYards ?? 7545} yards</span>
          <span>18 holes</span>
        </div>
        <div className="flex gap-2">
          <a href={courseTourUrl} target="_blank" rel="noopener noreferrer"
            className="text-xs px-3 py-1.5 rounded-lg border border-border flex items-center gap-1 hover:bg-muted transition-colors">
            <Video size={12} /> Hole-By-Hole Flyovers <ExternalLink size={10} />
          </a>
        </div>
        </div>
      </div>

      <div className="space-y-2">
        {frontNine.map(renderHoleCard)}
        {backNine.map(renderHoleCard)}
      </div>
    </div>
  );
}

// ========== CHAT TAB ==========
function ChatTab() {
  const queryClient = useQueryClient();
  const onMutationError = useMutationErrorHandler();
  const [chatName, setChatName] = useState(() => {
    try { return localStorage.getItem("amenCornerChatName") || sessionStorage.getItem("amenCornerChatName") || ""; } catch { return ""; }
  });
  const [chatMsg, setChatMsg] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const [chatHeight, setChatHeight] = useState(400);

  useEffect(() => {
    const el = chatContainerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(entries => {
      const entry = entries[0];
      if (entry) setChatHeight(entry.contentRect.height);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const updateChatName = (name: string) => {
    setChatName(name);
    try { localStorage.setItem("amenCornerChatName", name); sessionStorage.setItem("amenCornerChatName", name); } catch { /* ignore */ }
  };

  const { data: patronData } = useQuery({
    queryKey: ["patrons"],
    queryFn: () => call<typeof getPatrons>("getPatrons", {}),
  });
  const [olderMessages, setOlderMessages] = useState<Array<{ id: number; owner: string; patronName: string; message: string; createdAt: Date | string }>>([]);
  const [hasMore, setHasMore] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const { data: commentData, isLoading, isError: commentError, refetch: refetchComments } = useQuery({
    queryKey: ["comments"],
    queryFn: () => call<typeof getComments>("getComments", { limit: 50 }),
    refetchInterval: 10000,
    staleTime: 8000,
    refetchIntervalInBackground: false,
  });

  const recentComments = commentData?.comments ?? [];

  // Update hasMore from latest query
  useEffect(() => {
    if (commentData) setHasMore(commentData.hasMore ?? false);
  }, [commentData]);

  // Deduplicate: older messages first, then recent that aren't already in older
  const olderIds = new Set(olderMessages.map(m => m.id));
  const uniqueRecent = recentComments.filter(m => !olderIds.has(m.id));
  const chatComments = [...olderMessages, ...uniqueRecent];

  const loadOlderMessages = async () => {
    const oldestId = chatComments[0]?.id;
    if (!oldestId || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const older = await call<typeof getComments>("getComments", { limit: 50, beforeId: oldestId });
      setOlderMessages(prev => [...(older.comments ?? []), ...prev]);
      setHasMore(older.hasMore ?? false);
      console.log("loadOlderMessages: loaded", older.comments?.length, "older messages, hasMore:", older.hasMore);
    } catch (e) {
      console.error("Failed to load older messages", e);
    }
    setLoadingOlder(false);
  };

  const postMutation = useMutation({
    mutationFn: (params: { patronName: string; message: string }) =>
      call<typeof postComment>("postComment", params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["comments"] });
      setChatMsg("");
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    },
    onError: (error: Error) => onMutationError(error, "Couldn't send message"),
  });

  const patronNames = (patronData?.patrons ?? []).filter(p => p.isActive !== false).map(p => p.name);

  // Color assignment for patron bubbles
  const patronColors = ["#006747", "#c41e3a", "#1a5c9e", "#8b5e3c", "#6b2fa0", "#c77700", "#2a7a4b", "#b91c63", "#0b6e99", "#5c6d00", "#9b3200"];
  const getColor = (name: string) => patronColors[patronNames.indexOf(name) % patronColors.length] ?? MASTERS_GREEN;

  return (
    <div ref={chatContainerRef} className="flex flex-col flex-1" style={{ minHeight: 0, height: "100%" }}>
      <div className="mb-3 text-center">
        <h2 className="inline-flex items-center font-extrabold italic" style={{
          color: MASTERS_GREEN,
          fontFamily: "'Comic Sans MS', 'Chalkboard SE', 'Dancing Script', cursive",
          fontSize: "2.5rem",
          letterSpacing: "0.01em",
          textShadow: `2px 2px 0px ${MASTERS_GOLD}`,
        }}>
          <span style={{ marginRight: "2px" }}>F</span>
          <img src="static/home-icon.jpeg" alt="O" style={{ width: "34px", height: "34px", borderRadius: "50%", objectFit: "cover", margin: "0 -2px 0 1px", verticalAlign: "middle", position: "relative", top: "-1px" }} />
          <span style={{ marginLeft: "-2px" }}>RE!</span>
        </h2>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-2 mb-3 rounded-xl p-3 bg-card" style={{ border: `2px solid ${MASTERS_GREEN}` }}>
        {isLoading && <div className="flex justify-center p-4"><LoadingIcon /></div>}
        {commentError && <QueryError message="Couldn't load messages." onRetry={() => refetchComments()} />}
        {hasMore && chatComments.length > 0 && (
          <div className="text-center py-2">
            <button onClick={loadOlderMessages} disabled={loadingOlder}
              className="text-xs font-medium px-3 py-1.5 rounded-lg border border-border hover:bg-muted transition-colors disabled:opacity-50">
              {loadingOlder ? <LoadingIcon className="inline w-3 h-3" /> : "Load older messages"}
            </button>
          </div>
        )}
        {chatComments.length === 0 && !isLoading && !commentError && (
          <div className="text-center py-12 text-muted-foreground">
            <MessageCircle size={32} className="mx-auto mb-2 opacity-30" />
            <p className="text-sm">No messages yet. Start the conversation!</p>
          </div>
        )}
        {chatComments.map(c => {
          const isMe = chatName && c.patronName === chatName;
          return (
            <div key={c.id} className={`flex gap-2 ${isMe ? "flex-row-reverse" : ""}`}>
              <div className="w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold text-white mt-0.5"
                style={{ backgroundColor: isMe ? MASTERS_GREEN : "#c8a951" }}>
                {c.patronName[0]}
              </div>
              <div className={`max-w-[75%] min-w-0 px-3 py-2 rounded-2xl ${isMe ? "rounded-tr-sm" : "rounded-tl-sm"}`}
                style={isMe
                  ? { backgroundColor: MASTERS_GREEN, color: "#fff" }
                  : { backgroundColor: "#e8dcc8", color: "#2c2418" }
                }>
                <div className={`flex items-baseline gap-2 ${isMe ? "flex-row-reverse" : ""}`}>
                  <span className="text-xs font-bold" style={{ color: isMe ? "#b8e6c8" : "#6b5a3e" }}>{c.patronName}</span>
                  <span className="text-[10px]" style={{ color: isMe ? "rgba(255,255,255,0.6)" : "#9b8b6e" }}>
                    {dayjs(c.createdAt).tz(getUserTimeZone()).format("h:mm A")}
                  </span>
                </div>
                <p className="text-sm">{c.message}</p>
              </div>
            </div>
          );
        })}
        <div ref={chatEndRef} />
      </div>

      {/* Input */}
      <div className="rounded-xl p-2 bg-card" style={{ border: `2px solid ${MASTERS_GREEN}` }}>
        {!chatName && (
          <p className="text-xs text-muted-foreground text-center py-1">Select your name to start chatting</p>
        )}
        <div className="flex gap-2 items-end">
          <select value={chatName} onChange={e => updateChatName(e.target.value)}
            className="px-2 py-2 rounded-lg border border-border bg-background text-xs w-24 flex-shrink-0">
            <option value="">Name...</option>
            {patronNames.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
          <input type="text" value={chatMsg} onChange={e => setChatMsg(e.target.value)}
            placeholder="Type a message..."
            onKeyDown={e => { if (e.key === "Enter" && chatName && chatMsg.trim() && !postMutation.isPending) postMutation.mutate({ patronName: chatName, message: chatMsg.trim() }); }}
            maxLength={500}
            className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm" />
          <button
            onClick={() => { if (chatName && chatMsg.trim()) postMutation.mutate({ patronName: chatName, message: chatMsg.trim() }); }}
            disabled={!chatName || !chatMsg.trim() || postMutation.isPending}
            className="p-2 rounded-lg text-white disabled:opacity-50" style={{ backgroundColor: MASTERS_GREEN }}>
            <Send size={16} />
          </button>
        </div>
      </div>
      {chatMsg.length > 400 && (
        <p className="text-xs text-right text-muted-foreground mt-1">{500 - chatMsg.length} characters remaining</p>
      )}

      {/* Image */}
      <div className="mt-4 rounded-xl overflow-hidden border border-border">
        <img src="static/chat-victory.jpeg" alt="Amen Corner celebration" loading="lazy" className="w-full object-cover" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
      </div>
    </div>
  );
}

// ========== GUIDE TAB ==========
function GuideOverrideContent({ text }: { text: string }) {
  const paragraphs = text.split(/\n\n+/).filter(p => p.trim());
  return (
    <div className="space-y-3 text-sm text-muted-foreground">
      {paragraphs.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </div>
  );
}

function GuideTab() {
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<"getting-started" | "app-pages" | "how-it-works" | "tips">("getting-started");

  const { data: patronData } = useQuery({
    queryKey: ["patrons"],
    queryFn: () => call<typeof getPatrons>("getPatrons", {}),
  });
  const { data: draftData } = useQuery({
    queryKey: ["draft"],
    queryFn: () => call<typeof getDraft>("getDraft", {}),
  });
  const { data: guideData } = useQuery({
    queryKey: ["guideContent"],
    queryFn: () => call<typeof getGuideContent>("getGuideContent", {}),
  });

  const guideOverrides = guideData?.content ?? {};
  const activePatronCount = (patronData?.patrons ?? []).filter(p => p.isActive !== false).length;
  const golfersPerPatron = draftData?.draft?.golfersPerPatron ?? 6;
  const cutCount = draftData?.draft?.cutCount ?? 3;
  const keptCount = golfersPerPatron - cutCount;
  const cutAfterRound = draftData?.draft?.cutAfterRound ?? 2;
  const cutsEnabled = draftData?.draft?.cutsEnabled !== false;

  const getContent = (id: string, defaultContent: React.ReactNode) => {
    const override = guideOverrides[id];
    if (override && override.trim()) return <GuideOverrideContent text={override} />;
    return defaultContent;
  };

  const toggle = (id: string) => setExpandedSection(expandedSection === id ? null : id);

  const categories = [
    { id: "getting-started" as const, label: "Tee Box" },
    { id: "app-pages" as const, label: "App Pages" },
    { id: "how-it-works" as const, label: "Play Away" },
    { id: "tips" as const, label: "Tips & FAQ" },
  ];

  // ---- GETTING STARTED ----
  const gettingStartedSections = [
    {
      id: "overview",
      icon: <Info size={16} />,
      title: "What is Amen Corner?",
      content: (
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>Amen Corner is the official app for the <strong className="text-foreground">Quest for the Vest</strong> — the Leuty family's annual fantasy golf competition built around the Masters Tournament.</p>
          <p>Each spring, <strong className="text-foreground">participating patrons</strong> (family members) draft golfers competing at Augusta National. Three awards are up for grabs each year:</p>
          <div className="space-y-2 pl-1">
            <div className="flex items-start gap-2">
              <Crown size={14} style={{ color: MASTERS_GOLD, flexShrink: 0, marginTop: 2 }} />
              <div><strong className="text-foreground">Tournament Champion</strong> (Green Vest) — The patron whose golfer wins the actual Masters Tournament. The ultimate prize.</div>
            </div>
            <div className="flex items-start gap-2">
              <Trophy size={14} style={{ color: MASTERS_GOLD, flexShrink: 0, marginTop: 2 }} />
              <div><strong className="text-foreground">Team Champion</strong> (Trophy) — The patron whose best {keptCount} golfers have the lowest combined score after cuts.</div>
            </div>
            <div className="flex items-start gap-2">
              <Star size={14} style={{ color: MASTERS_GOLD, flexShrink: 0, marginTop: 2 }} />
              <div><strong className="text-foreground">Text of the Tournament</strong> — Voted on by all patrons for the best text sent in the group chat during the tournament.</div>
            </div>
          </div>
          {activePatronCount > 0 && (
            <div className="p-3 rounded-lg flex items-center gap-3" style={{ backgroundColor: `${MASTERS_GREEN}10` }}>
              <Users size={16} style={{ color: MASTERS_GREEN, flexShrink: 0 }} />
              <div>
                <span className="text-xs font-bold" style={{ color: MASTERS_GREEN }}>{activePatronCount} Participating Patrons</span>
                <span className="text-xs text-muted-foreground ml-1">this year</span>
              </div>
            </div>
          )}
        </div>
      ),
    },
    {
      id: "people",
      icon: <Users size={16} />,
      title: "The People",
      content: (
        <div className="space-y-3 text-sm text-muted-foreground">
          <div className="space-y-2">
            <div className="flex items-start gap-2">
              <Gavel size={14} style={{ color: MASTERS_GREEN, flexShrink: 0, marginTop: 2 }} />
              <div><strong className="text-foreground">THE Commissioner — Carter</strong> — Has final say on all rules, rulings, and tournament decisions. All requests go through the Commissioner.</div>
            </div>
            <div className="flex items-start gap-2">
              <Shield size={14} style={{ color: MASTERS_GREEN, flexShrink: 0, marginTop: 2 }} />
              <div><strong className="text-foreground">THE Assistant Commissioner — Ryan</strong> — Runs the draft randomizer and assists with tournament operations.</div>
            </div>
            <div className="flex items-start gap-2">
              <Users size={14} style={{ color: MASTERS_GREEN, flexShrink: 0, marginTop: 2 }} />
              <div><strong className="text-foreground">The Patrons</strong> — All {activePatronCount} participating family members. Each patron drafts golfers, tracks scores, and competes for glory.</div>
            </div>
          </div>
          <p>Win icons appear next to patron names throughout the app:</p>
          <div className="flex items-center gap-4 pl-2">
            <div className="flex items-center gap-1"><Crown size={12} style={{ color: MASTERS_GOLD }} /> <span className="text-xs">= Vest win</span></div>
            <div className="flex items-center gap-1"><Trophy size={12} style={{ color: MASTERS_GOLD }} /> <span className="text-xs">= Team win</span></div>
            <div className="flex items-center gap-1"><Star size={12} style={{ color: MASTERS_GOLD }} /> <span className="text-xs">= Text win</span></div>
          </div>
        </div>
      ),
    },
    {
      id: "timeline",
      icon: <Clock size={16} />,
      title: "Tournament Week Timeline",
      content: (
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>Here is how the week typically unfolds:</p>
          <div className="space-y-2 pl-1">
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0" style={{ backgroundColor: MASTERS_GREEN }}>1</div>
              <div><strong className="text-foreground">Before the Tournament</strong> — The draft takes place. Ryan randomizes the order, then all {activePatronCount} participating patrons select {golfersPerPatron} golfers across {golfersPerPatron} rounds in snake-draft format.</div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0" style={{ backgroundColor: MASTERS_GREEN }}>2</div>
              <div><strong className="text-foreground">Thursday & Friday (Rounds 1-2)</strong> — The Masters begins. Scores update live on the Boards page. Watch the action via the Masters streams on the Masters tab.</div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0" style={{ backgroundColor: MASTERS_GREEN }}>3</div>
              <div><strong className="text-foreground">After Round {cutAfterRound} — Cuts</strong> — Each patron chooses {cutCount} of their {golfersPerPatron} golfers to cut. Only the best {keptCount} remaining golfers count toward the Team Competition score.</div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0" style={{ backgroundColor: MASTERS_GREEN }}>4</div>
              <div><strong className="text-foreground">Saturday & Sunday (Rounds 3-4)</strong> — The weekend rounds. Team scores tighten up. Use Win Prob on the Boards page to see who is in the best position.</div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0" style={{ backgroundColor: MASTERS_GREEN }}>5</div>
              <div><strong className="text-foreground">After the Tournament</strong> — Champions are crowned, the Text of the Tournament is voted on, and the record book is updated. The bottom 3 in the Team Competition earn Dish Duty at the 4th of July cabin cookout.</div>
            </div>
          </div>
        </div>
      ),
    },
  ];

  // ---- APP PAGES ----
  const appPageSections = [
    {
      id: "home",
      icon: <VestIcon size={16} />,
      title: "Home",
      content: (
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>Your landing page and the heart of the app.</p>
          <ul className="space-y-1.5 pl-4">
            <li><strong className="text-foreground">Hero Banner</strong> — The Masters wordmark, tournament year and dates, the family crest, and three animated Amen Corner pin flags (holes 11, 12, and 13) with gold poles and red flags.</li>
            <li><strong className="text-foreground">Notifications</strong> — During the tournament, banners alert you when a patron takes the lead or when scores update. Tap the X to dismiss.</li>
            <li><strong className="text-foreground">Reigning Champion</strong> — A card with a yellow border showcasing the current green vest holder and the year they won.</li>
            <li><strong className="text-foreground">Vest Photo</strong> — The actual green vest awarded to the champion.</li>
            <li><strong className="text-foreground">The Patrons</strong> — All {activePatronCount} participating family members with photos, titles, and career win icons. Tap any patron to expand their card and see their drafted golfers, individual scores, and team total.</li>
            <li><strong className="text-foreground">Tournament Rules</strong> — Tap to view the complete official rules of the Leuty Family Masters Tournament.</li>
            <li><strong className="text-foreground">Requests & Rulings</strong> — Submit questions or requests to THE Commissioner, and see all past rulings. The Commissioner can respond directly to pending requests.</li>
          </ul>
        </div>
      ),
    },
    {
      id: "draft",
      icon: <Users size={16} />,
      title: "Draft",
      content: (
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>Everything for the annual fantasy draft.</p>
          <ul className="space-y-1.5 pl-4">
            <li><strong className="text-foreground">Draft Date & Time</strong> — When the upcoming draft is scheduled, with golfers-per-patron count.</li>
            <li><strong className="text-foreground">Draft Order</strong> — The randomized patron order for Round 1, displayed in numbered order.</li>
            <li><strong className="text-foreground">Draft Randomizer</strong> — Ryan taps to run the animated randomizer that shuffles patron names and locks in the draft order.</li>
            <li><strong className="text-foreground">Picks by Round</strong> — All {golfersPerPatron} rounds of picks displayed in order. Even rounds are marked "Reversed" because the draft uses snake format (the order flips each round).</li>
            <li><strong className="text-foreground">Draft Recap</strong> — A summary of every patron's complete team with all {golfersPerPatron} golfers. Cut golfers appear faded with a strikethrough.</li>
            <li><strong className="text-foreground">Masters Field</strong> — Expandable list of all golfers in this year's Masters Tournament.</li>
            <li><strong className="text-foreground">World Golf Rankings</strong> — Link to the official OWGR rankings for pre-draft research.</li>
            <li><strong className="text-foreground">Compare Golfers</strong> — Select up to 3 golfers to see a side-by-side comparison of scores, round averages, birdies, bogeys, eagles, and more.</li>
          </ul>
        </div>
      ),
    },
    {
      id: "boards",
      icon: <Award size={16} />,
      title: "Boards (Leaderboards)",
      content: (
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>Live leaderboards with five different views. Use the tabs at the top to switch.</p>
          <ul className="space-y-1.5 pl-4">
            <li><strong className="text-foreground">Boards</strong> — Three Augusta-style green scoreboards with gold text:
              <ul className="pl-4 mt-1 space-y-1">
                <li><em>Quest for the Vest</em> — Championship race showing each patron's best golfer and their score.</li>
                <li><em>Team Competition</em> — Patrons ranked by combined team score (best {keptCount} golfers after cuts).</li>
                <li><em>Full Field</em> — Top 20 golfers in the actual Masters Tournament.</li>
              </ul>
              Scores under par show in red, over par in green — matching Augusta National's scoreboard tradition.
            </li>
            <li><strong className="text-foreground">Head-to-Head</strong> — Pick two patrons to compare their teams side by side, golfer by golfer. Shows "top 3" labels and highlights the winner.</li>
            <li><strong className="text-foreground">Win Prob</strong> — Probability bars showing each patron's estimated chance of winning the Vest and the Team Competition, based on current score gaps. Updates automatically as scores change.</li>
            <li><strong className="text-foreground">Hole-by-Hole</strong> — Select a golfer to see their round-by-round scorecard. Color-coded: yellow = eagle or better, red = birdie, white = par, blue = bogey, dark blue = double bogey or worse.</li>
          </ul>
        </div>
      ),
    },
    {
      id: "stats",
      icon: <BarChart3 size={16} />,
      title: "Stats & Dashboard",
      content: (
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>Deep dives into standings, performance, history, the course, and photos. Six sub-tabs:</p>
          <ul className="space-y-1.5 pl-4">
            <li><strong className="text-foreground">Patrons</strong> — Detailed cards for each patron showing their rank, team score, golfer and cut counts, career award tallies, and the full team roster with individual golfer scores and positions.</li>
            <li><strong className="text-foreground">Stats</strong> — Every golfer in the field ranked by position, with round-by-round scores and a breakdown of eagles, birdies, pars, bogeys, and double bogeys.</li>
            <li><strong className="text-foreground">History</strong> — The complete Leuty family record book: Tournament Champions (2017-present), Team Champions (2019-present), Text of the Tournament (2024-present), Hall of Fame members, and a list of actual Masters Tournament winners with winning scores.</li>
            <li><strong className="text-foreground">Dinner</strong> — The Champion's 4th of July Dinner. The reigning champion picks the menu for the cabin cookout. Includes the menu image and the current year's Dish Duty assignments (bottom 3 finishers).</li>
            <li><strong className="text-foreground">Course</strong> — Augusta National hole-by-hole guide. Each hole shows its name, par, yardage, handicap, historical context, and scoring averages. Tap any hole for details and a link to Masters.com.</li>
            <li><strong className="text-foreground">Photos</strong> — Tournament photos uploaded by the Commissioner. Browse memories from tournament week.</li>
          </ul>
        </div>
      ),
    },
    {
      id: "chat",
      icon: <MessageCircle size={16} />,
      title: "Chat",
      content: (
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>A live group chat for all patrons during tournament week and beyond.</p>
          <ul className="space-y-1.5 pl-4">
            <li>Select your name from the dropdown, type your message, and hit send. Your name is remembered for the session so you only need to pick it once.</li>
            <li>Messages are color-coded by patron for easy identification and show the time posted.</li>
            <li>The chat refreshes automatically every few seconds so you never miss a message.</li>
            <li>This is where the magic happens for Text of the Tournament — send your best material here.</li>
          </ul>
        </div>
      ),
    },
    {
      id: "masters",
      icon: <Star size={16} />,
      title: "Masters Tournament Particulars",
      content: (
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>Your one-stop shop for everything about the actual Masters Tournament.</p>
          <ul className="space-y-1.5 pl-4">
            <li><strong className="text-foreground">Tournament Banner</strong> — Key dates, location, and a classic Masters quote.</li>
            <li><strong className="text-foreground">Live Masters Streams</strong> — Direct links to watch on Masters.com during tournament week: Amen Corner (holes 11-13), Featured Groups, Holes 4-5-6, Holes 15-16, and the main broadcast.</li>
            <li><strong className="text-foreground">TV & Streaming Schedule</strong> — Full broadcast schedule with channels (ESPN, CBS), times in Central Time, and streaming platform details.</li>
            <li><strong className="text-foreground">Augusta Weather</strong> — Current conditions at Augusta including temperature, wind speed, humidity, UV index, and a multi-day forecast with rain chances.</li>
            <li><strong className="text-foreground">News & Highlights</strong> — Latest Masters-related news articles with images, sources, and links. Stay informed about what is happening at Augusta.</li>
          </ul>
        </div>
      ),
    },
    {
      id: "admin",
      icon: <Settings size={16} />,
      title: "Administration (Commissioner Only)",
      content: (
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>THE Commissioner's dashboard — tap the gear icon in the top-right corner of any page to access it. Only THE Commissioner should make changes here.</p>
          <ul className="space-y-1.5 pl-4">
            <li><strong className="text-foreground">Tournament Year & Dates</strong> — Update the year and dates displayed across the entire app.</li>
            <li><strong className="text-foreground">Start New Season</strong> — One-tap setup for a new tournament year. Updates the year and dates, creates a fresh draft, and clears the field cache. All previous data is preserved.</li>
            <li><strong className="text-foreground">Photo Uploads</strong> — Upload or update the reigning champion photo and the Champion's Dinner menu image.</li>
            <li><strong className="text-foreground">Manage Patrons</strong> — Edit emails, team names, active status, and headshot photos for all patrons.</li>
            <li><strong className="text-foreground">Draft Settings</strong> — Set the draft date, time, golfers per patron, and cut configuration.</li>
            <li><strong className="text-foreground">Add Draft Picks</strong> — Enter picks during the draft, round by round.</li>
            <li><strong className="text-foreground">Rules</strong> — Add, edit, reorder, or remove tournament rules.</li>
            <li><strong className="text-foreground">History Records</strong> — Add champions, team champions, text winners, and dish duty to the record book for any year.</li>
            <li><strong className="text-foreground">Text of the Tournament</strong> — Record the winning text or upload a screenshot.</li>
            <li><strong className="text-foreground">Score Management</strong> — Fetch live scores from ESPN during tournament week.</li>
            <li><strong className="text-foreground">Tournament Photos</strong> — Upload and manage tournament week photos.</li>
          </ul>
        </div>
      ),
    },
  ];

  // ---- HOW IT WORKS ----
  const howItWorksSections = [
    {
      id: "howdraft",
      icon: <Shuffle size={16} />,
      title: "How the Draft Works",
      content: (
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>The draft takes place before the Masters each year, usually during the week of the tournament.</p>
          <div className="space-y-2 pl-1">
            <div className="flex items-start gap-2">
              <div className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0" style={{ backgroundColor: MASTERS_GREEN }}>1</div>
              <div><strong className="text-foreground">Randomize</strong> — THE Assistant Commissioner (Ryan) runs the animated randomizer to determine the Round 1 draft order.</div>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0" style={{ backgroundColor: MASTERS_GREEN }}>2</div>
              <div><strong className="text-foreground">Draft {golfersPerPatron} Rounds</strong> — Each patron selects {golfersPerPatron} golfers from the Masters field. The draft uses snake format: the order reverses every round. If you pick 1st in Round 1, you pick {activePatronCount}th in Round 2, then 1st again in Round 3.</div>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0" style={{ backgroundColor: MASTERS_GREEN }}>3</div>
              <div><strong className="text-foreground">Make Your Cuts</strong> — After Round {cutAfterRound} of the Masters, each patron chooses {cutCount} of their {golfersPerPatron} golfers to cut. Only the remaining {keptCount} golfers count toward your Team Competition score.</div>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-muted/50 border-l-2" style={{ borderColor: MASTERS_GOLD }}>
            <p className="text-xs"><strong className="text-foreground">Strategy tip:</strong> Draft a mix of favorites and sleepers. You need golfers who will make the cut at the Masters and post low scores on the weekend.</p>
          </div>
        </div>
      ),
    },
    {
      id: "howscoring",
      icon: <Zap size={16} />,
      title: "How Scoring Works",
      content: (
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>Two competitions run at the same time during the Masters:</p>
          <div className="space-y-3 pl-1">
            <div className="p-3 rounded-lg border border-border">
              <div className="flex items-center gap-2 mb-1.5">
                <Crown size={14} style={{ color: MASTERS_GOLD }} />
                <strong className="text-foreground">Quest for the Vest (Championship)</strong>
              </div>
              <p>The patron who drafted the golfer that wins the actual Masters Tournament wins the green vest. If your golfer wins, you are the champion. It is that simple.</p>
              <p className="mt-1.5 text-xs italic">If no patron drafted the Masters winner, the Vest is not awarded that year.</p>
            </div>
            <div className="p-3 rounded-lg border border-border">
              <div className="flex items-center gap-2 mb-1.5">
                <Trophy size={14} style={{ color: MASTERS_GOLD }} />
                <strong className="text-foreground">Team Competition</strong>
              </div>
              <p>After cuts, your team score is the combined score-to-par of your best {keptCount} remaining golfers. The patron with the lowest combined score wins the trophy.</p>
              <p className="mt-1.5 text-xs italic">Scores update in real time throughout the tournament. Check the Boards page for live standings.</p>
            </div>
            <div className="p-3 rounded-lg border border-border">
              <div className="flex items-center gap-2 mb-1.5">
                <Star size={14} style={{ color: MASTERS_GOLD }} />
                <strong className="text-foreground">Text of the Tournament</strong>
              </div>
              <p>After the Masters, all patrons vote on the best text message sent in the group chat during the tournament. The winner earns eternal glory in the record book.</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "howcuts",
      icon: <ListOrdered size={16} />,
      title: "How Cuts Work",
      content: (
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>After Round {cutAfterRound} of the Masters (Friday evening), each patron must cut {cutCount} of their {golfersPerPatron} golfers.</p>
          <ul className="space-y-1.5 pl-4">
            <li><strong className="text-foreground">When</strong> — After Round {cutAfterRound} scores are final. THE Commissioner will announce when cuts are open.</li>
            <li><strong className="text-foreground">How many</strong> — You cut {cutCount} golfers, keeping your best {keptCount}.</li>
            <li><strong className="text-foreground">Where</strong> — Tap a patron on the Home page, expand the team card, and tap "Cut" next to any golfer.</li>
            <li><strong className="text-foreground">Strategy</strong> — Keep golfers who made the cut at the Masters and are positioned to score well on the weekend. Drop golfers who missed the cut or are too far back.</li>
            <li><strong className="text-foreground">After cutting</strong> — Your Team Competition score is calculated using only your {keptCount} remaining golfers' scores.</li>
          </ul>
          <div className="p-3 rounded-lg bg-muted/50 border-l-2" style={{ borderColor: MASTERS_RED }}>
            <p className="text-xs"><strong className="text-foreground">Important:</strong> Cut golfers appear faded with a strikethrough throughout the app. You can undo a cut if you change your mind before the deadline.</p>
          </div>
        </div>
      ),
    },
    {
      id: "howwagers",
      icon: <Flag size={16} />,
      title: "How Wagers Work",
      content: (
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>Friendly side bets between patrons — for bragging rights and golf balls only. No real money.</p>
          <ul className="space-y-1.5 pl-4">
            <li><strong className="text-foreground">Challenge a patron</strong> — Pick your name, pick an opponent, describe the wager, and set the stakes (in golf balls).</li>
            <li><strong className="text-foreground">Accept or Decline</strong> — The challenged patron sees a "pending" badge and can accept or decline the wager.</li>
            <li><strong className="text-foreground">Settlement</strong> — After the tournament, THE Commissioner or the patrons involved can settle the bet, declaring a winner.</li>
            <li><strong className="text-foreground">Examples</strong> — "My best golfer beats yours over the weekend" or "Closest to the pin on hole 12, Round 3."</li>
          </ul>
        </div>
      ),
    },
    {
      id: "howdishdinner",
      icon: <Award size={16} />,
      title: "Champion's Dinner & Dish Duty",
      content: (
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>Two traditions tied to the 4th of July cabin cookout:</p>
          <div className="space-y-2 pl-1">
            <div className="flex items-start gap-2">
              <Crown size={14} style={{ color: MASTERS_GOLD, flexShrink: 0, marginTop: 2 }} />
              <div><strong className="text-foreground">Champion's Dinner</strong> — The reigning Tournament Champion (Vest holder) chooses the menu for the 4th of July cookout at the cabin. Just like how the Masters champion picks the Champions Dinner menu at Augusta.</div>
            </div>
            <div className="flex items-start gap-2">
              <Trash2 size={14} style={{ color: MASTERS_RED, flexShrink: 0, marginTop: 2 }} />
              <div><strong className="text-foreground">Dish Duty</strong> — The bottom 3 finishers in the Team Competition ({activePatronCount - 2}th, {activePatronCount - 1}th, and {activePatronCount}th place) are responsible for washing all the dishes after the cookout. Motivation to not finish last.</div>
            </div>
          </div>
          <p>Check the Dinner sub-tab under Stats to see the current menu and Dish Duty assignments.</p>
        </div>
      ),
    },
  ];

  // ---- TIPS & FAQ ----
  const tipsSections = [
    {
      id: "scoreboard-colors",
      icon: <Layout size={16} />,
      title: "Reading the Scoreboards",
      content: (
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>The app follows Augusta National's scoreboard color conventions:</p>
          <div className="space-y-2 pl-1">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full" style={{ backgroundColor: "#c41e3a" }} />
              <span><strong className="text-foreground">Red</strong> — Under par (good). Lower is better in golf.</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full" style={{ backgroundColor: "#006747" }} />
              <span><strong className="text-foreground">Green</strong> — Over par (not as good).</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full border border-border" style={{ backgroundColor: "var(--background)" }} />
              <span><strong className="text-foreground">E (Even)</strong> — Exactly at par.</span>
            </div>
          </div>
          <p>On the Hole-by-Hole scorecard:</p>
          <div className="flex flex-wrap gap-2">
            <span className="text-xs px-2 py-1 rounded-lg" style={{ backgroundColor: "#fef08a", color: "#713f12" }}>Eagle+</span>
            <span className="text-xs px-2 py-1 rounded-lg" style={{ backgroundColor: "#fca5a5", color: "#991b1b" }}>Birdie</span>
            <span className="text-xs px-2 py-1 rounded-lg bg-muted">Par</span>
            <span className="text-xs px-2 py-1 rounded-lg" style={{ backgroundColor: "#93c5fd", color: "#1e3a5f" }}>Bogey</span>
            <span className="text-xs px-2 py-1 rounded-lg" style={{ backgroundColor: "#3b82f6", color: "white" }}>Double+</span>
          </div>
        </div>
      ),
    },
    {
      id: "navigation",
      icon: <Layout size={16} />,
      title: "Navigating the App",
      content: (
        <div className="space-y-2 text-sm text-muted-foreground">
          <ul className="space-y-1.5 pl-4">
            <li><strong className="text-foreground">Bottom tabs</strong> — Use the 7 tabs at the bottom to navigate: Home, Draft, Boards, Stats, Chat, Masters, and Guide.</li>
            <li><strong className="text-foreground">Gear icon (top right)</strong> — Opens the Administration page. Only the Commissioner should make changes here.</li>
            <li><strong className="text-foreground">Bell icon (top right)</strong> — Opens the Notification Preferences panel where you can independently toggle Leader Changes, Score Updates, and Withdrawal Alerts.</li>
            <li><strong className="text-foreground">Expandable sections</strong> — Many sections throughout the app have a down arrow. Tap to expand and see more details.</li>
            <li><strong className="text-foreground">Sub-tabs</strong> — The Boards page has 5 views (Boards, Head-to-Head, Win Prob, Hole-by-Hole, Bets) and the Stats page has 6 views (Patrons, Stats, History, Dinner, Course, Photos).</li>
          </ul>
        </div>
      ),
    },
    {
      id: "faq",
      icon: <HelpCircle size={16} />,
      title: "Frequently Asked Questions",
      content: (
        <div className="space-y-3 text-sm text-muted-foreground">
          {[
            { q: "When do I make my cuts?", a: `After Round ${cutAfterRound} (Friday evening). THE Commissioner will announce when cuts open. Tap your patron card on the Home page and use the "Cut" button next to each golfer.` },
            { q: "What if my golfer withdraws from the Masters?", a: "A withdrawal notification will appear. The golfer's score at the time of withdrawal stands. This can affect your Team Competition strategy when making cuts." },
            { q: "How do I see my team's score?", a: "Tap your name on the Home page to see your team card, or check the Team Competition board on the Boards page." },
            { q: "What if I have a question about a ruling?", a: "Use the Requests & Rulings section on the Home page (below Tournament Rules) to submit a request to THE Commissioner." },
            { q: "How are the scoreboards sorted?", a: "Quest for the Vest sorts by individual golfer position. Team Competition sorts by combined team score (lowest first). The Full Field shows the top 20 golfers by Masters position." },
            { q: "What time zone are the times in?", a: "All times in the app are displayed in Central Time (CT)." },
            { q: "Can I change my cuts after submitting?", a: "Yes, you can undo a cut using the \"Undo\" button, as long as the cut deadline has not passed." },
          ].map((item, i) => (
            <div key={i} className="p-3 rounded-lg bg-muted/30">
              <p className="text-xs font-bold mb-1" style={{ color: MASTERS_GREEN }}>Q: {item.q}</p>
              <p className="text-xs">{item.a}</p>
            </div>
          ))}
        </div>
      ),
    },
  ];

  const activeSections = activeCategory === "getting-started" ? gettingStartedSections
    : activeCategory === "app-pages" ? appPageSections
    : activeCategory === "how-it-works" ? howItWorksSections
    : tipsSections;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl p-[2px]" style={{ background: MASTERS_YELLOW }}>
        <div className="rounded-[14px] p-5 text-center" style={{ background: `linear-gradient(135deg, ${MASTERS_GREEN} 0%, ${MASTERS_DARK_GREEN} 100%)` }}>
          <h2 className="text-4xl font-bold" style={{ color: MASTERS_YELLOW, fontFamily: "'Dancing Script', cursive" }}>
            Amen Corner
          </h2>
          <p className="text-sm tracking-wider uppercase font-bold italic mt-1" style={{ color: "#fff", fontFamily: "'Playfair Display', serif" }}>
            Complete Guide
          </p>
          <p className="text-xs text-green-200 mt-2">Everything you need to know about the Quest for the Vest</p>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="rounded-xl p-[2px]" style={{ background: MASTERS_GREEN }}>
        <div className="rounded-[10px] bg-card flex gap-1 overflow-x-auto p-2">
          {categories.map(c => (
            <button key={c.id} onClick={() => { setActiveCategory(c.id); setExpandedSection(null); }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                activeCategory === c.id ? "text-white" : "bg-muted"
              }`}
              style={activeCategory === c.id ? { backgroundColor: MASTERS_GREEN } : { color: MASTERS_GREEN }}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sections */}
      <div className="rounded-xl p-[2px]" style={{ background: MASTERS_GREEN }}>
      <div className="rounded-[10px] bg-card space-y-2 overflow-hidden">
        {activeSections.map(section => (
          <div key={section.id} className="overflow-hidden">
            <button
              onClick={() => toggle(section.id)}
              className="w-full px-4 py-3 flex items-center justify-between bg-card hover:bg-muted transition-colors"
            >
              <div className="flex items-center gap-2">
                <span style={{ color: MASTERS_GREEN }}>{section.icon}</span>
                <span className="font-medium text-sm" style={{ color: MASTERS_GREEN }}>{section.title}</span>
              </div>
              <ChevronDown size={14} className={`text-muted-foreground transition-transform duration-200 ${expandedSection === section.id ? "rotate-180" : ""}`} />
            </button>
            {expandedSection === section.id && (
              <div className="px-4 py-3 border-t border-border">
                {getContent(section.id, section.content)}
              </div>
            )}
          </div>
        ))}
      </div>
      </div>

      {/* Notification Preferences - only on Start Here page */}
      {activeCategory === "getting-started" && <NotificationPreferencesGuide />}

      {/* Footer */}
      <div className="text-center py-4">
        <p className="text-xs" style={{ color: MASTERS_GREEN }}>Quest for the Vest</p>
        <p className="text-xs" style={{ color: MASTERS_GREEN }}>The Leuty Family Masters Tournament</p>
        <p className="text-[10px] mt-2" style={{ color: MASTERS_GREEN }}>Est. 2017</p>
      </div>
    </div>
  );
}

function NotificationPreferencesGuide() {
  const { data: patronData } = useQuery({
    queryKey: ["patrons"],
    queryFn: () => call<typeof getPatrons>("getPatrons", {}),
  });
  return <NotificationPreferences patrons={patronData?.patrons ?? []} />;
}

// ========== WIDGET VIEW ==========
function WidgetView() {
  const { data: histData } = useQuery({
    queryKey: ["history"],
    queryFn: () => call<typeof getHistory>("getHistory", {}),
  });
  const { data: weatherData } = useQuery({
    queryKey: ["weather"],
    queryFn: () => call<typeof getWeather>("getWeather", {}),
  });
  const { data: tournamentYearData } = useQuery({
    queryKey: ["setting", "tournament_year"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "tournament_year" }),
  });
  const { data: tournamentDatesData } = useQuery({
    queryKey: ["setting", "tournament_dates"],
    queryFn: () => call<typeof getSetting>("getSetting", { key: "tournament_dates" }),
  });

  useInitialize();

  const currentChampion = histData?.history
    ?.filter(h => h.awardType === "champion")
    .sort((a, b) => b.year - a.year)[0];

  return (
    <div className="flex flex-col w-screen h-screen p-3 overflow-hidden"
      style={{ background: `linear-gradient(135deg, ${MASTERS_GREEN} 0%, ${MASTERS_DARK_GREEN} 100%)` }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700&family=Dancing+Script:wght@700&display=swap');`}</style>
      <div className="flex items-center justify-center gap-1 mb-2">
        <VestIcon size={20} />
        <h1 className="text-xs font-bold tracking-wider" style={{ color: MASTERS_YELLOW, fontFamily: "'Playfair Display', serif" }}>
          AMEN CORNER
        </h1>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center text-center">
        {currentChampion && (
          <div className="mb-2">
            <Crown size={20} className="mx-auto mb-1" style={{ color: MASTERS_GOLD }} />
            <p className="text-[10px] uppercase tracking-wider text-green-300">Champion</p>
            <p className="text-lg font-bold" style={{ color: MASTERS_YELLOW, fontFamily: "'Playfair Display', serif" }}>
              {currentChampion.winnerName}
            </p>
          </div>
        )}
        {weatherData?.weather && (
          <div className="text-green-200 text-[10px]">
            Augusta: {Math.round(weatherData.weather.current.tempF)}°F - {weatherData.weather.current.condition}
          </div>
        )}
      </div>
      <div className="text-center">
        <p className="text-[9px] text-green-300/60">{tournamentDatesData?.value || "April 9–12"}, {tournamentYearData?.value || FALLBACK_YEAR}</p>
      </div>
    </div>
  );
}

// ========== MAIN APP ==========
// ========== NOTIFICATION PREFERENCES PANEL ==========
function NotificationPrefsPanel({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const onMutationError = useMutationErrorHandler();
  const [patronName, setPatronName] = useState("");
  const { data: patronData } = useQuery({
    queryKey: ["patrons"],
    queryFn: () => call<typeof getPatrons>("getPatrons", {}),
  });
  const { data: prefsData, isLoading } = useQuery({
    queryKey: ["notificationPrefs", patronName],
    queryFn: () => call<typeof getNotificationPrefs>("getNotificationPrefs", { patronName }),
    enabled: !!patronName,
  });
  const saveMutation = useMutation({
    mutationFn: (params: { patronName: string; leaderChanges?: boolean; scoreUpdates?: boolean; cutsAnnounced?: boolean; withdrawals?: boolean; allNotifications?: boolean }) =>
      call<typeof saveNotificationPrefs>("saveNotificationPrefs", params),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notificationPrefs", patronName] }),
    onError: (error: Error) => onMutationError(error, "Couldn't save notification preferences"),
  });

  const prefs = prefsData?.prefs;
  const togglePref = (key: string, value: boolean) => {
    if (!patronName) return;
    saveMutation.mutate({ patronName, [key]: value });
  };

  const prefItems = [
    { key: "leaderChanges", label: "Leader Changes", desc: "When someone takes the lead" },
    { key: "scoreUpdates", label: "Score Updates", desc: "When scores are posted" },
    { key: "withdrawals", label: "Withdrawals", desc: "When a golfer withdraws or is DQ'd" },
  ];

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div className="relative w-full max-w-lg rounded-t-2xl bg-card shadow-2xl border-t border-border"
        style={{ animation: "slideUp 0.3s ease-out" }}
        onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid var(--border)" }}>
          <div className="flex items-center gap-2">
            <Bell size={18} style={{ color: MASTERS_GREEN }} />
            <h3 className="font-bold text-base" style={{ fontFamily: "'Playfair Display', serif" }}>Notification Preferences</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
            <X size={16} className="text-muted-foreground" />
          </button>
        </div>
        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Select your name</label>
            <select value={patronName} onChange={e => setPatronName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm">
              <option value="">Choose patron...</option>
              {(patronData?.patrons ?? []).map(p => (
                <option key={p.name} value={p.name}>{p.name}</option>
              ))}
            </select>
          </div>
          {patronName && isLoading && <div className="flex justify-center py-4"><LoadingIcon /></div>}
          {patronName && prefs && (
            <div className="space-y-1">
              {prefItems.map(item => {
                const val = prefs[item.key as keyof typeof prefs];
                return (
                  <div key={item.key} className="flex items-center justify-between py-3 px-3 rounded-lg">
                    <div>
                      <p className="text-sm font-medium">{item.label}</p>
                      <p className="text-[11px] text-muted-foreground">{item.desc}</p>
                    </div>
                    <button
                      onClick={() => togglePref(item.key, !val)}
                      className="relative w-11 h-6 rounded-full transition-colors duration-200"
                      style={{ backgroundColor: val ? MASTERS_GREEN : "rgba(0,0,0,0.15)" }}>
                      <div className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200"
                        style={{ transform: val ? "translateX(20px)" : "translateX(0)" }} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          {!patronName && (
            <div className="text-center py-6">
              <BellOff size={28} className="mx-auto mb-2 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">Select your name above to manage notification preferences</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AppView() {
  const [activeTab, setActiveTab] = useState<TabId>("home");
  const [prevTab, setPrevTab] = useState<TabId>("home");
  const [showNotifPrefs, setShowNotifPrefs] = useState(false);
  useInitialize();

  const { data: commissionerData } = useQuery({
    queryKey: ["isCommissioner"],
    queryFn: () => call<typeof checkIsCommissioner>("checkIsCommissioner", {}),
  });
  const isCommissioner = commissionerData?.isCommissioner ?? false;

  // Fetch pending wager count for badge on Stats tab
  const mainBadgePatronName = (() => {
    try { return localStorage.getItem("amenCornerBetsName") || localStorage.getItem("amenCornerChatName") || ""; } catch { return ""; }
  })();
  const { data: mainBadgeBetsData } = useQuery({
    queryKey: ["bets"],
    queryFn: () => call<typeof getBets>("getBets", {}),
    refetchInterval: 15000,
    staleTime: 12000,
    refetchIntervalInBackground: false,
  });
  const mainPendingWagerCount = mainBadgePatronName
    ? (mainBadgeBetsData?.bets ?? []).filter(b => b.status === "pending" && b.targetName === mainBadgePatronName).length
    : 0;

  const switchTab = (tab: TabId) => {
    if (tab !== activeTab) {
      setPrevTab(activeTab);
      setActiveTab(tab);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700&family=Dancing+Script:wght@700&display=swap');
        @keyframes slideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
        @keyframes scoreFlash {
          0% { background-color: transparent; }
          30% { background-color: rgba(255,244,79,0.25); }
          100% { background-color: transparent; }
        }
        @keyframes leaderPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(200,169,81,0.4); }
          50% { box-shadow: 0 0 12px 4px rgba(200,169,81,0.15); }
        }
        @keyframes slideInRow {
          from { opacity: 0; transform: translateX(-12px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>

      {/* Admin Gear + Bell Icons - Fixed Header */}
      {activeTab !== "admin" && (
        <div className="fixed top-0 left-0 right-0 z-50 pt-safe" style={{ background: `linear-gradient(135deg, ${MASTERS_GREEN}, ${MASTERS_DARK_GREEN})` }}>
          <div className="max-w-lg mx-auto px-4 h-11 flex items-center justify-end gap-1.5">
            <button
              onClick={() => setShowNotifPrefs(true)}
              className="p-2 rounded-full transition-colors hover:bg-white/10"
            >
              <Bell size={16} style={{ color: MASTERS_YELLOW }} />
            </button>
            {isCommissioner && (
              <button
                onClick={() => switchTab("admin")}
                className="p-2 rounded-full transition-colors hover:bg-white/10"
              >
                <Settings size={16} style={{ color: MASTERS_YELLOW }} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Notification Preferences Panel */}
      {showNotifPrefs && <NotificationPrefsPanel onClose={() => setShowNotifPrefs(false)} />}

      {/* Content */}
      <div className="pt-safe" style={{ backgroundColor: MASTERS_CREAM, minHeight: "100vh", paddingBottom: "calc(5rem + env(safe-area-inset-bottom, 0px) + 4rem)" }}>
        <div className="max-w-lg mx-auto px-4 py-4" style={{ marginTop: activeTab !== "admin" ? "2.75rem" : undefined }}>
          {activeTab === "home" && <HomeTab />}
          {activeTab === "draft" && <DraftTab />}
          {activeTab === "leaderboard" && <LeaderboardTab />}
          {activeTab === "dashboard" && <DashboardTab />}
          {activeTab === "chat" && <ChatTab />}
          {activeTab === "masters" && <MastersTab />}
          {activeTab === "guide" && <GuideTab />}
          {activeTab === "admin" && <AdminTab onBack={() => switchTab(prevTab !== "admin" ? prevTab : "home")} />}
        </div>
      </div>

      {/* Bottom Tab Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-card pb-safe" style={{ borderTop: `2px solid ${MASTERS_GREEN}20` }}>
        <div className="flex justify-around items-end h-14 max-w-lg mx-auto">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => switchTab(tab.id)}
              className={`relative flex flex-col items-center gap-0.5 px-2 pb-1 rounded-lg transition-all duration-200 min-w-[48px] ${
                activeTab === tab.id ? "" : "text-muted-foreground"
              }`}
              style={activeTab === tab.id ? { color: MASTERS_GREEN, transform: "scale(1.05)" } : undefined}
            >
              {tab.icon}
              <span className="text-[9px] font-medium">{tab.label}</span>
              {activeTab === tab.id && (
                <div className="w-5 h-0.5 rounded-full transition-all" style={{ backgroundColor: MASTERS_GREEN }} />
              )}
              {tab.id === "dashboard" && mainPendingWagerCount > 0 && (
                <span className="absolute -top-1 -right-0.5 flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white" style={{ backgroundColor: "#dc2626" }}>
                  {mainPendingWagerCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function App({ renderContext }: { renderContext: RenderContext }) {
  return (
    <QueryClientProvider client={agentQueryClient}>
      <ErrorBoundary>
        <ToastProvider>
          {renderContext.type === "widget" ? (
            <WidgetView />
          ) : (
            <AppView />
          )}
        </ToastProvider>
      </ErrorBoundary>
    </QueryClientProvider>
  );
}
