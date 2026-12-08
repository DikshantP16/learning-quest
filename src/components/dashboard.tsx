"use client";

import {
  ArrowDownToLine, BookOpen, Check, Copy, Layers3, LogOut,
  Moon, Plus, Share2, Sun, Trash2, Upload, X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createShareAction, deleteTrackAction, saveTrackAction,
  importLearningQuestAction,
  setChallengeDoneAction, setTaskDoneAction,
  signOutAction, updateProfileAction, updateThemeAction, uploadAvatarAction,
} from "@/app/actions";
import {
  learningQuestFromTrack,
  learningQuestTaskCount,
  learningQuestTaskTitles,
  normalizeImportedTrack,
  validateLearningQuestDocument,
  LEARNINGQUEST_LIMITS,
  type LearningQuestDocument,
} from "@/lib/track-schema";
import type { Profile, TrackContent, TrackModule, TrackTask } from "@/lib/types";
import { AvatarCropper } from "./avatar-cropper";
import { trackModulePositions } from "@/lib/learning-progress";
import { DelayedFeedback, LoadingSpinner, PendingLabel, PendingSubmitButton } from "./loading-feedback";

type Props = { profile: Profile; initialTracks: TrackContent[] };
type Modal =
  | { type: "start" }
  | { type: "track"; id?: string }
  | { type: "module"; moduleId?: string }
  | { type: "task"; moduleId: string; taskId?: string }
  | { type: "challenge"; challengeId?: string }
  | { type: "import" }
  | { type: "prompt" }
  | { type: "profile" }
  | { type: "delete-track"; id: string; title: string }
  | { type: "delete-module"; moduleId: string; title: string }
  | { type: "delete-task"; moduleId: string; taskId: string; title: string }
  | { type: "delete-challenge"; challengeId: string; title: string };

function progress(track: TrackContent) {
  const all = [...track.modules.flatMap((module) => module.tasks), ...track.challenges];
  return all.length ? Math.round(all.filter((task) => task.done).length / all.length * 100) : 0;
}

function downloadJson(name: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Dashboard({ profile: initialProfile, initialTracks }: Props) {
  const [profile, setProfile] = useState(initialProfile);
  const [tracks, setTracks] = useState(initialTracks);
  const [selectedId, setSelectedId] = useState(initialTracks[0]?.id || "");
  const [tab, setTab] = useState<"overview" | "sharing">("overview");
  const [modal, setModalState] = useState<Modal | null>(null);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [trackPending, setTrackPending] = useState(false);
  const [sharePending, setSharePending] = useState(false);
  const [profilePending, setProfilePending] = useState(false);
  const [profileOperation, setProfileOperation] = useState<"save" | "upload" | null>(null);
  const [themePending, setThemePending] = useState(false);
  const [fileReadPending, setFileReadPending] = useState(false);
  const [fileReadName, setFileReadName] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [validation, setValidation] = useState("");
  const [generatedPrompt, setGeneratedPrompt] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [importDocument, setImportDocument] = useState<LearningQuestDocument | null>(null);
  const [importPreview, setImportPreview] = useState(false);
  const [selectedImportName, setSelectedImportName] = useState("");
  const [importOperationId, setImportOperationId] = useState("");
  const [photo, setPhoto] = useState("");
  const [photoFileMeta, setPhotoFileMeta] = useState<{ name: string; size: number } | null>(null);
  const [avatarUploadFile, setAvatarUploadFile] = useState<File | null>(null);
  const trackMutationRef = useRef(false);
  const shareMutationRef = useRef(false);
  const profileMutationRef = useRef(false);
  const themeMutationRef = useRef(false);
  const importReadIdRef = useRef(0);
  const isMountedRef = useRef(true);
  const toastTimerRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      importReadIdRef.current += 1;
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const setModal = useCallback((next: Modal | null) => {
    importReadIdRef.current += 1;
    setFileReadPending(false);
    setFileReadName("");
    setImportPreview(false);
    setError("");
    setModalState(next);
  }, []);

  const track = tracks.find((item) => item.id === selectedId) || tracks[0];
  const modalOpen = modal !== null;
  const trackPositions = track ? trackModulePositions(track) : [];
  const activeModule = trackPositions.find((module) => module.nodes.some((node) => node.status === "current"))
    || trackPositions.find((module) => module.percent > 0 && module.percent < 100)
    || trackPositions.find((module) => module.percent < 100)
    || trackPositions[trackPositions.length - 1];
  const activeTopic = activeModule?.nodes.find((node) => node.status === "current")?.title
    || activeModule?.nodes[0]?.title
    || "Choose or add a topic";
  const totals = useMemo(() => track ? {
    steps: track.modules.reduce((sum, module) => sum + module.tasks.length, 0) + track.challenges.length,
    done: [...track.modules.flatMap((module) => module.tasks), ...track.challenges].filter((task) => task.done).length,
  } : { steps: 0, done: 0 }, [track]);
  const shareProgress = track ? progress(track) : 0;
  const modalTitle = modal?.type === "start" ? "Create a track"
    : modal?.type === "track" ? modal.id ? "Edit track" : "Create a blank track"
      : modal?.type === "module" ? modal.moduleId ? "Edit module" : "Add a module"
        : modal?.type === "task" ? modal.taskId ? "Edit step" : "Add a step"
          : modal?.type === "challenge" ? modal.challengeId ? "Edit challenge" : "Add a challenge"
          : modal?.type === "import" ? "Import a track"
            : modal?.type === "prompt" ? "Generate a track prompt"
            : modal?.type === "profile" ? "Edit your profile"
              : modal?.type === "delete-track" ? "Delete track"
                : modal?.type === "delete-module" ? "Delete module"
                  : modal?.type === "delete-task" ? "Delete step"
                    : modal?.type === "delete-challenge" ? "Delete challenge" : "";

  useEffect(() => {
    if (modal) {
      if (!restoreFocusRef.current && document.activeElement instanceof HTMLElement) {
        restoreFocusRef.current = document.activeElement;
      }
      const dialog = dialogRef.current;
      const initialFocus = dialog?.querySelector<HTMLElement>("[autofocus]")
        || dialog?.querySelector<HTMLElement>("input:not([disabled]), select:not([disabled]), textarea:not([disabled])")
        || dialog?.querySelector<HTMLElement>('button:not([disabled]), a[href]');
      (initialFocus || dialog)?.focus();
    } else {
      restoreFocusRef.current?.focus();
      restoreFocusRef.current = null;
    }
  }, [modal]);

  useEffect(() => {
    if (!modalOpen || photo) return;
    function handleDialogKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setModal(null);
        return;
      }
      if (event.key !== "Tab") return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((element) => element.getClientRects().length > 0 && element.getAttribute("aria-hidden") !== "true");
      if (!focusable.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleDialogKeyDown);
    return () => document.removeEventListener("keydown", handleDialogKeyDown);
  }, [modalOpen, photo, setModal]);

  function notice(message: string) {
    if (!isMountedRef.current) return;
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      if (isMountedRef.current) setToast("");
    }, 2800);
  }

  function beginTrackMutation() {
    if (trackMutationRef.current) return false;
    trackMutationRef.current = true;
    if (isMountedRef.current) setTrackPending(true);
    return true;
  }

  function endTrackMutation() {
    trackMutationRef.current = false;
    if (isMountedRef.current) setTrackPending(false);
  }

  async function save(next: TrackContent) {
    if (!beginTrackMutation()) return null;
    setError("");
    try {
      const result = await saveTrackAction(next);
      if (!isMountedRef.current) return null;
      if (!result.ok || !result.track) { setError(result.error || "Could not save this track."); return null; }
      setTracks((current) => current.some((item) => item.id === result.track!.id)
        ? current.map((item) => item.id === result.track!.id ? result.track! : item)
        : [result.track!, ...current]);
      setSelectedId(result.track.id);
      return result.track;
    } catch (reason) {
      if (isMountedRef.current) setError(reason instanceof Error ? reason.message : "Could not save this track.");
      return null;
    } finally {
      endTrackMutation();
    }
  }

  async function createTrack(title: string, description = "", subtitle = "") {
    const next: TrackContent = {
      id: crypto.randomUUID(), title: title.trim(), subtitle: subtitle.trim(), description: description.trim(),
      modules: [], challenges: [], rewards: [], shares: [],
    };
    const saved = await save(next);
    if (saved) { setModal(null); setTab("overview"); notice("Track created."); }
  }

  async function changeTrack(mutator: (current: TrackContent) => TrackContent, message = "Progress saved."): Promise<boolean> {
    if (!track) return false;
    const updated = mutator(structuredClone(track));
    const saved = await save(updated);
    if (!saved) return false;
    notice(message);
    return true;
  }

  async function deleteModule(moduleId: string) {
    const saved = await changeTrack((current) => ({
      ...current,
      modules: current.modules.filter((module) => module.id !== moduleId),
    }), "Module deleted.");
    if (saved) setModal(null);
  }

  async function deleteTask(moduleId: string, taskId: string) {
    const saved = await changeTrack((current) => ({
      ...current,
      modules: current.modules.map((module) => module.id === moduleId
        ? { ...module, tasks: module.tasks.filter((task) => task.id !== taskId) }
        : module),
    }), "Step deleted.");
    if (saved) setModal(null);
  }

  async function deleteChallenge(challengeId: string) {
    const saved = await changeTrack((current) => ({
      ...current,
      challenges: current.challenges.filter((challenge) => challenge.id !== challengeId),
    }), "Challenge deleted.");
    if (saved) setModal(null);
  }

  async function toggleTask(moduleId: string, taskId: string) {
    const currentTask = track?.modules.find((module) => module.id === moduleId)?.tasks.find((task) => task.id === taskId);
    if (!currentTask || !beginTrackMutation()) return;
    setError("");
    try {
      const result = await setTaskDoneAction(taskId, !currentTask.done);
      if (!isMountedRef.current) return;
      if (!result.ok) { setError(result.error || "Could not update this step."); return; }
      setTracks((currentTracks) => currentTracks.map((item) => item.id === track?.id ? {
        ...item,
        modules: item.modules.map((module) => module.id === moduleId ? {
          ...module,
          tasks: module.tasks.map((task) => task.id === taskId ? { ...task, done: !task.done } : task),
        } : module),
      } : item));
    } catch (reason) {
      if (isMountedRef.current) setError(reason instanceof Error ? reason.message : "Could not update this step.");
    } finally {
      endTrackMutation();
    }
  }

  function validateImportText(text: string) {
    setImportText(text);
    setValidation("");
    setImportDocument(null);
    if (!text.trim()) return;
    if (text.length > LEARNINGQUEST_LIMITS.fileBytes) {
      setValidation("This track file is too large to import. Keep it under 700 KB or split it into smaller tracks.");
      return;
    }
    try {
      const parsed = JSON.parse(text);
      let document: LearningQuestDocument;
      if ((parsed as { format?: unknown })?.format === "learningquest") {
        const result = validateLearningQuestDocument(parsed);
        if (!result.ok) {
          setValidation(result.errors.join("\n"));
          return;
        }
        document = result.document!;
      } else {
        const normalized = normalizeImportedTrack(parsed);
        document = learningQuestFromTrack(normalized);
      }
      setImportDocument(document);
      const topicCount = document.modules.reduce((sum, module) => sum + module.topics.length, 0);
      const taskCount = learningQuestTaskCount(document);
      setValidation(`Looks good: “${document.metadata.title}” · ${document.modules.length} modules · ${topicCount} topics · ${taskCount} checkable steps. Review the preview before importing.`);
      setImportPreview(true);
    } catch (reason) {
      setValidation(reason instanceof Error ? reason.message : "The JSON could not be validated.");
    }
  }

  function validateImport(text: string) {
    importReadIdRef.current += 1;
    setFileReadPending(false);
    setFileReadName("");
    validateImportText(text);
  }

  async function readImportFile(file: File) {
    const requestId = ++importReadIdRef.current;
    setFileReadPending(false);
    setFileReadName("");
    const lowerName = file.name.toLowerCase();
    if (!/\.learningquest$/i.test(file.name) || lowerName.includes("..") || /[<>:"|?*\u0000-\u001F]/.test(file.name)) {
      setValidation("Choose a single, valid .learningquest file. JSON and .learningtrack files are not accepted here.");
      return;
    }
    if (file.size === 0) {
      setValidation("The selected file is empty.");
      return;
    }
    if (file.size > LEARNINGQUEST_LIMITS.fileBytes) {
      setValidation("This track file is too large to import. Keep it under 700 KB or split it into smaller tracks.");
      return;
    }
    setFileReadName(file.name);
    setFileReadPending(true);
    try {
      const text = await file.text();
      if (requestId === importReadIdRef.current) validateImportText(text);
    } catch {
      if (requestId === importReadIdRef.current) setValidation("Could not read the selected track file.");
    } finally {
      if (requestId === importReadIdRef.current) {
        setFileReadPending(false);
        setFileReadName("");
      }
    }
  }

  async function addTrackFromImport() {
    if (!importDocument || trackPending) return;
    if (!beginTrackMutation()) return;
    setError("");
    try {
      const operationId = importOperationId || crypto.randomUUID();
      setImportOperationId(operationId);
      const result = await importLearningQuestAction(importDocument, operationId);
      if (!isMountedRef.current) return;
      if (!result.ok || !result.track) {
        setError(result.error || "Could not import this track.");
        return;
      }
      setTracks((current) => [result.track!, ...current]);
      setSelectedId(result.track.id);
      setModal(null);
      setImportText("");
      setImportDocument(null);
      setValidation("");
      setSelectedImportName("");
      setImportOperationId("");
      notice(`Imported “${result.track.title}” and saved it to your tracks.`);
    } catch (reason) {
      setValidation(reason instanceof Error ? reason.message : "The JSON could not be validated.");
    } finally {
      endTrackMutation();
    }
  }

  function createPrompt(formData: FormData) {
    const request = String(formData.get("request") || "").trim();
    if (!request) { setValidation("Describe your learning goal first."); return; }
    if (request.length > 2000) { setValidation("Keep the learning goal to 2000 characters or fewer."); return; }
    const level = String(formData.get("level") || "beginner").toLowerCase();
    const outcome = String(formData.get("outcome") || "").trim();
    const rewards = String(formData.get("rewards") || "").trim();
    const fileName = request.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "learning-track";
    setGeneratedPrompt(`Create a complete Learning Quest learning track and return it as ONE downloadable UTF-8 .learningquest file named "${fileName}.learningquest". The contents must be valid JSON matching this exact contract:
{"format":"learningquest","schemaVersion":"1.0.0","metadata":{"title":"Track title","description":"Optional description","learningGoal":"Learner's goal","currentLevel":"${level}","targetOutcome":"${outcome || "State the target outcome"}","createdAt":"2026-01-01T00:00:00.000Z"},"preferences":{"rewards":[{"title":"Reward title","description":"Optional reward description"}]},"modules":[{"id":"stable-module-id","title":"Module title","description":"Optional module description","order":1,"tasks":[{"title":"Checkable action step"}],"topics":[{"id":"stable-topic-id","title":"Topic title","description":"Optional topic description","order":1,"estimatedMinutes":60,"resources":[{"title":"Resource title","url":"https://example.com"}],"exercises":[{"title":"Practice activity","description":"Optional exercise description"}],"completionCriteria":["Criterion"],"notes":"Optional notes"}]}]}

Learner goal: ${request}
Current skill level: ${level}
Target outcome: ${outcome || "Not specified"}
Personal rewards:
${rewards || "None provided"}

Requirements:
- Use 1 to 49 modules and 1 to 25 topics per module.
- Include 2 to 4 actionable, independently checkable tasks in every module. Keep the entire track to 300 tasks or fewer and each module to 100 tasks or fewer.
- Tasks are dashboard checklist steps: make each title concrete, start with a verb, and cover the module topics. Do not put progress or completion state in the file; all imported tasks start incomplete.
- Every module and topic title must be non-empty.
- Use stable, unique IDs across the document.
- Use sequential module and topic "order" values starting at 1.
- metadata.title must be 1 to 80 characters; metadata.description max 180 characters.
- Use ISO-8601 timestamps.
- Keep topic exercises as learning content; use module.tasks for the dashboard's completion checklist.
- Resources must use valid HTTP or HTTPS URLs.
- Optional fields may be omitted, but never use null for omitted fields.
- Do not include passwords, tokens, private data, markdown fences, or explanatory text outside the JSON file.
- The downloadable file must use the .learningquest extension and contain only one JSON object.`);
  }

  async function createShare() {
    if (!track || shareMutationRef.current || trackMutationRef.current) return;
    shareMutationRef.current = true;
    setSharePending(true);
    setError("");
    try {
      const result = await createShareAction(track.id);
      if (!isMountedRef.current) return;
      if (!result.ok || !result.url) { setError(result.error || "Could not create a share link."); return; }
      const record = { id: crypto.randomUUID(), title: track.title, percent: progress(track), url: result.url, createdAt: new Date().toISOString() };
      setTracks((current) => current.map((item) => item.id === track.id ? { ...item, shares: [record, ...(item.shares || [])] } : item));
      try { await navigator.clipboard.writeText(result.url); notice("Read-only link created and copied."); }
      catch { notice("Link created. Use the copy button beside it."); }
    } catch (reason) {
      if (isMountedRef.current) setError(reason instanceof Error ? reason.message : "Could not create a share link.");
    } finally {
      shareMutationRef.current = false;
      if (isMountedRef.current) setSharePending(false);
    }
  }

  function exportTrack() {
    if (!track) return;
    try {
      const document = learningQuestFromTrack(track);
      const safeName = track.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "track";
      downloadJson(`${safeName}.learningquest`, document);
    } catch (reason) {
      setError(reason instanceof Error ? `Could not export this track: ${reason.message}` : "Could not export this track.");
    }
  }

  async function saveProfile(formData: FormData) {
    if (profileMutationRef.current) return;
    profileMutationRef.current = true;
    setProfilePending(true);
    setProfileOperation("save");
    setError("");
    try {
      const result = await updateProfileAction(formData);
      if (!isMountedRef.current) return;
      if (result.error) { setError(result.error); return; }
      setProfile((current) => ({
        ...current,
        displayName: String(formData.get("displayName")).trim(),
        username: String(formData.get("username")).trim().toLowerCase(),
      }));
      setModal(null);
      notice(result.message || "Profile saved.");
    } catch (reason) {
      if (isMountedRef.current) setError(reason instanceof Error ? reason.message : "Could not update your profile.");
    } finally {
      profileMutationRef.current = false;
      if (isMountedRef.current) {
        setProfilePending(false);
        setProfileOperation(null);
      }
    }
  }

  async function changeTheme() {
    if (themeMutationRef.current) return;
    const next = profile.theme === "dark" ? "light" : "dark";
    themeMutationRef.current = true;
    setThemePending(true);
    setError("");
    try {
      const result = await updateThemeAction(next);
      if (!isMountedRef.current) return;
      if (result.error) { setError(result.error); return; }
      setProfile((current) => ({ ...current, theme: next }));
    } catch (reason) {
      if (isMountedRef.current) setError(reason instanceof Error ? reason.message : "Could not save your theme.");
    } finally {
      themeMutationRef.current = false;
      if (isMountedRef.current) setThemePending(false);
    }
  }

  async function uploadPhoto(file: File) {
    if (profileMutationRef.current) return;
    const formData = new FormData();
    formData.set("avatar", file);
    profileMutationRef.current = true;
    setProfilePending(true);
    setProfileOperation("upload");
    setError("");
    try {
      const result = await uploadAvatarAction(formData);
      if (!isMountedRef.current) return;
      if (!result.ok || !result.url) { setError(result.error || "Could not upload photo."); return; }
      setProfile((current) => ({ ...current, avatarUrl: result.url || null }));
      setPhotoFileMeta(null);
      setAvatarUploadFile(null);
      notice("Profile photo updated.");
    } catch (reason) {
      if (isMountedRef.current) setError(reason instanceof Error ? reason.message : "Could not upload photo.");
    } finally {
      profileMutationRef.current = false;
      if (isMountedRef.current) {
        setProfilePending(false);
        setProfileOperation(null);
      }
    }
  }

  async function toggleChallenge(challengeId: string, done: boolean) {
    if (!track || !beginTrackMutation()) return;
    setError("");
    try {
      const result = await setChallengeDoneAction(challengeId, !done);
      if (!isMountedRef.current) return;
      if (!result.ok) { setError(result.error || "Could not update this challenge."); return; }
      setTracks((currentTracks) => currentTracks.map((item) => item.id === track.id ? {
        ...item,
        challenges: item.challenges.map((challenge) => challenge.id === challengeId ? { ...challenge, done: !done } : challenge),
      } : item));
    } catch (reason) {
      if (isMountedRef.current) setError(reason instanceof Error ? reason.message : "Could not update this challenge.");
    } finally {
      endTrackMutation();
    }
  }

  async function deleteTrack(id: string) {
    if (!beginTrackMutation()) return;
    setError("");
    try {
      const result = await deleteTrackAction(id);
      if (!isMountedRef.current) return;
      if (!result.ok) { setError(result.error || "Could not delete track."); return; }
      const rest = tracks.filter((item) => item.id !== id);
      setTracks(rest);
      setSelectedId(rest[0]?.id || "");
      setModal(null);
      notice("Track deleted.");
    } catch (reason) {
      if (isMountedRef.current) setError(reason instanceof Error ? reason.message : "Could not delete track.");
    } finally {
      endTrackMutation();
    }
  }

  const avatar = profile.avatarUrl
    ? <img src={profile.avatarUrl} alt="" />
    : profile.displayName.slice(0, 1).toUpperCase();

  return <div className={`theme-${profile.theme}`}>
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="brand"><span className="brand-mark">✓</span><span>Learning Quest</span></div>
        <button className="icon-button sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"><X /></button>
        <div className="nav-label">Workspace</div>
        <nav className="nav-list"><button className={`nav-btn ${tab === "overview" ? "active" : ""}`} onClick={() => { setTab("overview"); setSidebarOpen(false); }}><span className="nav-icon"><Layers3 /></span>Overview</button><button className={`nav-btn ${tab === "sharing" ? "active" : ""}`} onClick={() => { setTab("sharing"); setSidebarOpen(false); }}><span className="nav-icon"><Share2 /></span>Share progress</button></nav>
        <div className="sidebar-divider" /><div className="nav-label">Your tracks</div>
        <div className="sidebar-track-list">{tracks.map((item) => <button key={item.id} className={`track-shortcut ${track?.id === item.id ? "selected" : ""}`} onClick={() => { setSelectedId(item.id); setTab("overview"); }} disabled={trackPending}><span className="track-dot" /><span>{item.title}</span></button>)}<button className="track-shortcut" onClick={() => setModal({ type: "start" })}><span className="nav-icon"><Plus /></span>New track</button></div>
        <div className="sidebar-spacer" /><div className="account-card"><button className="avatar avatar-button" type="button" onClick={() => setModal({ type: "profile" })} aria-label="Edit profile">{avatar}</button><div className="account-meta"><div className="account-name">{profile.displayName}</div><div className="account-user">@{profile.username}</div></div><form action={signOutAction}><PendingSubmitButton className="icon-button" title="Log out" aria-label="Log out" pendingLabel="Logging out…" pendingMode="icon"><LogOut /></PendingSubmitButton></form></div>
      </aside>
      {sidebarOpen && <button className="sidebar-scrim" onClick={() => setSidebarOpen(false)} aria-label="Close navigation" />}
      <section className="main">
        <header className="topbar"><div className="page-heading"><button className="icon-button menu-toggle" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><span>☰</span></button><div><div className="eyebrow">{tab === "sharing" ? "YOUR PROGRESS, YOUR WAY" : "YOUR PERSONAL WORKSPACE"}</div><h1>{tab === "sharing" ? "Share progress" : "My tracks"}</h1></div></div>
          <div className="header-actions"><button className="avatar header-avatar" onClick={() => setModal({ type: "profile" })} aria-label="Edit profile photo">{avatar}</button><button className="btn theme-toggle" onClick={changeTheme} disabled={themePending} aria-busy={themePending || undefined} aria-label={themePending ? "Saving theme…" : `Switch to ${profile.theme === "dark" ? "light" : "dark"} mode`}><PendingLabel pending={themePending} label="Saving…">{profile.theme === "dark" ? <Sun /> : <Moon />}<span>{profile.theme === "dark" ? "Light mode" : "Dark mode"}</span></PendingLabel></button>{track && <button className="btn" onClick={exportTrack}><ArrowDownToLine /><span>Export</span></button>}<button className="btn" onClick={() => { setImportText(""); setValidation(""); setModal({ type: "import" }); }}><Upload /><span>Import</span></button><button className="btn btn-primary" onClick={() => setModal({ type: "start" })}><Plus /><span>New track</span></button></div>
        </header>

        {error && !modal && <div className="form-error global-error" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss error"><X /></button></div>}
        <p className="operation-feedback" role="status" aria-busy={trackPending || undefined}>{trackPending && <><span className="sr-only">Saving track changes…</span><DelayedFeedback aria-hidden="true"><LoadingSpinner />Saving track changes…</DelayedFeedback></>}</p>

        {tab === "sharing" ? <section className="share-layout">
          <div className="panel"><div className="eyebrow">LIVE PROGRESS</div><h2>Share your progress</h2><p className="panel-copy">Create a read-only link anyone can open—no account or sign-in needed. It shows saved progress and updates live while open.</p>
            {track ? <div className="share-preview"><div className="share-tag">Learning Quest progress</div><h3>{track.title}</h3><p>{track.description || "A personal roadmap in progress."}</p><div className="progress-track"><div className="progress-fill" style={{ width: `${progress(track)}%` }} /></div><div className="share-preview-foot"><span>{totals.done} of {totals.steps} {track.challenges.length ? "activities" : "steps"} complete · {track.modules.length} modules</span><strong>{progress(track)}%</strong></div></div> : <div className="empty-state">Create a track before sharing progress.</div>}
            {track && <button className="btn btn-primary share-create" onClick={createShare} disabled={sharePending || trackPending} aria-busy={sharePending || undefined} aria-label={sharePending ? "Creating share link…" : undefined}><PendingLabel pending={sharePending} label="Creating link…"><Share2 />Create a read-only link</PendingLabel></button>}
          </div>
          <div className="panel share-links-panel">
            <div className="share-links-heading"><div><div className="eyebrow">YOUR LINKS</div><h2>Shared links</h2></div><span className="share-link-count">{track?.shares.length ?? 0} links</span></div>
            <p className="panel-copy">Each link shows the latest saved progress and updates live while open.</p>
            {(track?.shares || []).length
              ? <div className="share-list">{(track?.shares || []).map((share) => <div className="share-record" key={share.id}><div className="share-record-icon"><Share2 /></div><div className="share-record-copy"><strong>{share.title}</strong><span>{new Date(share.createdAt).toLocaleDateString()} · {shareProgress}% complete</span><a href={share.url} target="_blank" rel="noreferrer">Open public progress</a></div><span className="readonly-label">Read only</span><button className="icon-button" title="Copy link" aria-label="Copy link" onClick={() => navigator.clipboard.writeText(share.url).then(() => notice("Link copied."), () => setError("Could not copy automatically. Select and copy the link."))}><Copy /></button></div>)}</div>
              : <div className="share-links-empty"><Share2 aria-hidden="true" /><strong>No shared links yet</strong><span>Create a read-only link to share your live progress.</span></div>}
          </div>
        </section> : track ? <>
          <div className="section-heading track-heading"><div className="eyebrow">ACTIVE TRACK</div><div className="track-heading-actions"><label className="sr-only" htmlFor="track-picker">Choose a track</label><select className="track-picker" id="track-picker" value={track.id} onChange={(event) => setSelectedId(event.target.value)} disabled={trackPending}>{tracks.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select><button className="btn" onClick={() => setEditMode((current) => !current)} aria-pressed={editMode}>{editMode ? "Exit Edit Mode" : "Edit Mode"}</button>{editMode && <><button className="btn" onClick={() => setModal({ type: "track", id: track.id })} disabled={trackPending}>Edit track</button><button className="icon-button task-remove" onClick={() => setModal({ type: "delete-track", id: track.id, title: track.title })} aria-label="Delete active track" disabled={trackPending}><Trash2 /></button></>}</div></div>
          <section className="continue-learning" aria-label="Continue learning">
            <div className="continue-learning-copy">
              <div className="continue-learning-kicker">CONTINUE LEARNING</div>
              <h2>{track.title}</h2>
              <p>{activeModule?.title || "Add a module"} <span>→</span> {activeTopic}</p>
            </div>
            <div className="continue-learning-progress">
              <span><strong>{progress(track)}%</strong> complete</span>
              <div className="progress-track"><div className="progress-fill" style={{ width: `${progress(track)}%` }} /></div>
            </div>
            <button className="btn btn-primary continue-learning-button" type="button" onClick={() => document.querySelector(".module-list")?.scrollIntoView({ behavior: "smooth", block: "start" })}>Continue learning →</button>
          </section>
          <section className="hero"><div className="hero-copy"><div className="hero-kicker">A steady step forward</div><h2>{track.title}</h2><p>{track.description || "A clear path from where you are to where you want to be."}</p></div><div className="hero-progress"><div className="hero-progress-label"><span>Overall progress</span><strong>{progress(track)}%</strong></div><div className="progress-track"><div className="progress-fill" style={{ width: `${progress(track)}%` }} /></div></div></section>
          <section className="metrics"><div className="metric"><div className="metric-icon"><Layers3 /></div><div><div className="metric-value">{track.modules.length}</div><div className="metric-label">Modules</div></div></div><div className="metric"><div className="metric-icon mint"><Check /></div><div><div className="metric-value">{totals.done}<span> / {totals.steps}</span></div><div className="metric-label">{track.challenges.length ? "Activities complete" : "Steps completed"}</div></div></div><div className="metric"><div className="metric-icon orange"><BookOpen /></div><div><div className="metric-value">{progress(track) === 100 && totals.steps ? "Complete" : "In motion"}</div><div className="metric-label">Track status</div></div></div></section>
          <div className="section-heading"><div><h2>Your modules</h2><div className="section-note">Small steps add up. Keep going.</div></div><button className="btn" onClick={() => setTab("sharing")}><Share2 />Share progress</button></div>
          <div className="module-list" aria-busy={trackPending || undefined}>{track.modules.length ? track.modules.map((module, index) => <ModuleCard key={module.id} module={module} index={index} busy={trackPending} editMode={editMode} onToggle={(taskId) => toggleTask(module.id, taskId)} onAdd={() => setModal({ type: "task", moduleId: module.id })} onEdit={() => setModal({ type: "module", moduleId: module.id })} onDelete={() => setModal({ type: "delete-module", moduleId: module.id, title: module.title })} onEditTask={(taskId) => setModal({ type: "task", moduleId: module.id, taskId })} onDeleteTask={(taskId) => { const task = module.tasks.find((item) => item.id === taskId); if (task) setModal({ type: "delete-task", moduleId: module.id, taskId, title: task.title }); }} />) : <div className="empty-state panel"><div className="empty-mark"><BookOpen /></div><strong>No modules yet</strong>{editMode ? "Add your first module, then break it into clear, doable steps." : "Choose Edit Mode when you are ready to build this track."}</div>}</div>
          {editMode && <button className="add-module" onClick={() => setModal({ type: "module" })} disabled={trackPending}><Plus />Add a module</button>}
          <div className="challenge-group">
            <div className="section-heading"><div><h2>Challenges</h2><span className="section-note">Applied practice</span></div>{editMode && <button className="btn" onClick={() => setModal({ type: "challenge" })} disabled={trackPending}><Plus />Add challenge</button>}</div>
            {track.challenges.length > 0
              ? <div className="module-card task-list" aria-busy={trackPending || undefined}>{track.challenges.map((challenge) => <div className="task-row" key={challenge.id}>
                <button className={`check ${challenge.done ? "checked" : ""}`} disabled={trackPending} aria-label={challenge.done ? "Mark challenge incomplete" : "Mark challenge complete"} onClick={() => toggleChallenge(challenge.id, challenge.done)}>{challenge.done && <Check />}</button>
                <span className={`task-title ${challenge.done ? "done" : ""}`}>{challenge.title}</span>
                <span className="challenge-type">{challenge.type || "Challenge"}</span>
                {editMode ? <button className="icon-button edit-control" onClick={() => setModal({ type: "challenge", challengeId: challenge.id })} aria-label="Edit challenge" disabled={trackPending}>✎</button> : null}
                {editMode ? <button className="icon-button task-remove" onClick={() => setModal({ type: "delete-challenge", challengeId: challenge.id, title: challenge.title })} aria-label="Delete challenge" disabled={trackPending}><Trash2 /></button> : null}
              </div>)}</div>
              : <div className="empty-state panel"><strong>No challenges yet</strong>Add a coding exercise or hands-on challenge to this track.</div>}
          </div>
        </> : <div className="empty-state panel"><div className="empty-mark"><Layers3 /></div><strong>Your first track starts here</strong>Create a roadmap for a course, project, or personal goal.<div style={{ marginTop: 17 }}><button className="btn btn-primary" onClick={() => setModal({ type: "start" })}><Plus />Create a track</button></div></div>}
      </section>
    </div>
    {toast && <div className="toast show" role="status">{toast}</div>}
    {modal && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
      <section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabIndex={-1}>
        <div className="modal-heading"><h2 className="modal-title" id="modal-title">{modalTitle}</h2><button className="icon-button" type="button" onClick={() => setModal(null)} aria-label="Close dialog"><X /></button></div>
        {error && <div className="form-error global-error" role="alert">{error}<button type="button" onClick={() => setError("")} aria-label="Dismiss error"><X /></button></div>}
        {modal.type === "start" && <div className="track-start-options"><button className="track-start-option" onClick={() => { setGeneratedPrompt(""); setValidation(""); setModal({ type: "prompt" }); }}><span className="track-start-icon">✧</span><strong>Generate a track prompt</strong><small>Build a detailed prompt for ChatGPT, Claude, Gemini or another LLM.</small></button><button className="track-start-option" onClick={() => { setImportText(""); setImportDocument(null); setValidation(""); setSelectedImportName(""); setModal({ type: "import" }); }}><span className="track-start-icon"><Upload /></span><strong>Import a .learningquest track</strong><small>Validate and preview a file before saving it to your account.</small></button><button className="track-start-option" onClick={() => setModal({ type: "track" })}><span className="track-start-icon"><Plus /></span><strong>Start blank</strong><small>Create an empty track and build it yourself.</small></button></div>}
        {modal.type === "track" && <TrackForm track={modal.id ? track : undefined} busy={trackPending} onSave={async (title, description, subtitle) => {
          if (modal.id && track) {
            const saved = await changeTrack((current) => ({ ...current, title, description, subtitle }));
            if (saved) setModal(null);
          } else await createTrack(title, description, subtitle);
        }} />}
        {modal.type === "module" && <ModuleForm module={modal.moduleId ? track?.modules.find((item) => item.id === modal.moduleId) : undefined} busy={trackPending} onSave={async (title, topics, questions) => {
          if (!track) return;
          if (modal.moduleId && !track.modules.some((item) => item.id === modal.moduleId)) return;
          const saved = modal.moduleId
            ? await changeTrack((current) => ({ ...current, modules: current.modules.map((item) => item.id === modal.moduleId ? { ...item, title, topics, questions } : item) }))
            : await changeTrack((current) => ({ ...current, modules: [...current.modules, { id: crypto.randomUUID(), title, topics, questions, tasks: [] }] }));
          if (saved) setModal(null);
        }} />}
        {modal.type === "task" && <TextForm initial={modal.taskId ? track?.modules.find((item) => item.id === modal.moduleId)?.tasks.find((task) => task.id === modal.taskId)?.title : ""} label="Step name" maxLength={300} busy={trackPending} onSave={async (value) => {
          if (!track) return;
          const saved = await changeTrack((current) => ({ ...current, modules: current.modules.map((module) => module.id === modal.moduleId ? {
            ...module, tasks: modal.taskId ? module.tasks.map((task) => task.id === modal.taskId ? { ...task, title: value } : task) : [...module.tasks, { id: crypto.randomUUID(), title: value, done: false }],
          } : module) }));
          if (saved) setModal(null);
        }} />}
        {modal.type === "challenge" && <ChallengeForm challenge={modal.challengeId ? track?.challenges.find((item) => item.id === modal.challengeId) : undefined} busy={trackPending} onSave={async (title, type) => {
          if (!track) return;
          if (modal.challengeId && !track.challenges.some((item) => item.id === modal.challengeId)) return;
          const saved = await changeTrack((current) => ({
            ...current,
            challenges: modal.challengeId
              ? current.challenges.map((item) => item.id === modal.challengeId ? { ...item, title, type } : item)
              : [...current.challenges, { id: crypto.randomUUID(), title, type, done: false }],
          }), modal.challengeId ? "Challenge updated." : "Challenge added.");
          if (saved) setModal(null);
        }} />}
        {modal.type === "profile" && <div className="profile-modal" aria-busy={profilePending || undefined}>
          <div className="avatar-preview-large">{profile.avatarUrl ? <img src={profile.avatarUrl} alt="" /> : profile.displayName.slice(0, 1)}</div>
          <input id="profile-photo" className="sr-only profile-photo-input" type="file" accept="image/jpeg,image/png,image/webp" disabled={profilePending} onChange={(event) => { const input = event.currentTarget; const file = input.files?.[0]; input.value = ""; if (!file) return; if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) { setPhotoFileMeta(null); setError("Choose a JPEG, PNG, or WebP image smaller than 8 MB."); return; } setPhotoFileMeta({ name: file.name, size: file.size }); setPhoto(URL.createObjectURL(file)); }} />
          <label htmlFor="profile-photo" className={`btn profile-photo-label${profilePending ? " disabled" : ""}`} aria-disabled={profilePending}>Upload and crop photo</label>
          {photoFileMeta && <p className="avatar-file-meta">{photoFileMeta.name} · {photoFileMeta.size >= 1024 * 1024 ? `${(photoFileMeta.size / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(photoFileMeta.size / 1024))} KB`}</p>}
          {profileOperation === "upload" && profilePending && <p className="modal-pending" role="status"><span className="sr-only">Uploading {photoFileMeta?.name || "profile photo"}…</span><DelayedFeedback aria-hidden="true"><LoadingSpinner />Uploading {photoFileMeta?.name || "profile photo"}…</DelayedFeedback></p>}
          {avatarUploadFile && !profilePending && <button className="btn" type="button" onClick={() => void uploadPhoto(avatarUploadFile)}>Retry photo upload</button>}
          <form action={(formData) => { void saveProfile(formData); }} aria-busy={profilePending || undefined}><div className="field"><label htmlFor="profile-name">Name</label><input id="profile-name" name="displayName" defaultValue={profile.displayName} maxLength={80} required /></div><div className="field"><label htmlFor="profile-username">Username</label><input id="profile-username" name="username" defaultValue={profile.username} pattern="[A-Za-z0-9_]+" minLength={3} maxLength={24} required /></div><div className="field"><label htmlFor="profile-email">Email</label><input id="profile-email" value={profile.email} readOnly /></div><div className="modal-actions"><button className="btn btn-primary" type="submit" disabled={profilePending} aria-busy={profileOperation === "save" && profilePending || undefined} aria-label={profileOperation === "save" && profilePending ? "Saving profile…" : undefined}><PendingLabel pending={profileOperation === "save" && profilePending} label="Saving profile…">Save profile</PendingLabel></button></div></form>
        </div>}
        {modal.type === "delete-track" && <DeleteConfirmation itemType="track" title={modal.title} busy={trackPending} onCancel={() => setModal(null)} onConfirm={() => void deleteTrack(modal.id)} />}
        {modal.type === "delete-module" && <DeleteConfirmation itemType="module" title={modal.title} busy={trackPending} onCancel={() => setModal(null)} onConfirm={() => void deleteModule(modal.moduleId)} />}
        {modal.type === "delete-task" && <DeleteConfirmation itemType="step" title={modal.title} busy={trackPending} onCancel={() => setModal(null)} onConfirm={() => void deleteTask(modal.moduleId, modal.taskId)} />}
        {modal.type === "delete-challenge" && <DeleteConfirmation itemType="challenge" title={modal.title} busy={trackPending} onCancel={() => setModal(null)} onConfirm={() => void deleteChallenge(modal.challengeId)} />}
        {modal.type === "prompt" && <div className="import-modal-content">
          <form action={createPrompt} className="import-fields">
            <div className="field"><label htmlFor="learner-request">What do you want to learn?</label><textarea id="learner-request" name="request" maxLength={2000} required placeholder="I want to become a Python backend developer and prepare for backend developer interviews." /></div>
            <div className="import-field-grid"><div className="field"><label htmlFor="learner-level">Current skill level</label><select id="learner-level" name="level"><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option><option value="expert">Expert</option></select></div><div className="field"><label htmlFor="learner-outcome">Target outcome</label><input id="learner-outcome" name="outcome" maxLength={2000} placeholder="Get a backend developer job" /></div></div>
            <div className="field"><label htmlFor="learner-rewards">Personal rewards (optional)</label><textarea id="learner-rewards" name="rewards" maxLength={2000} placeholder={"Chinese food after a module\nA movie after a major milestone"} /></div>
            <button className="btn btn-primary">Generate prompt</button>
          </form>
          {generatedPrompt && <div className="field generated-prompt-field"><label htmlFor="generated-prompt">Ready-to-copy prompt</label><textarea id="generated-prompt" readOnly value={generatedPrompt} /><button className="btn" type="button" onClick={() => navigator.clipboard.writeText(generatedPrompt).then(() => notice("Prompt copied."), () => setError("Could not copy automatically."))}><Copy />Copy prompt</button></div>}
          <div className="modal-actions"><button className="btn" onClick={() => setModal(null)}>Close</button></div>
        </div>}
        {modal.type === "import" && <div className="import-modal-content">
          <div className="field import-json-field">
            <label htmlFor="import-json-file">Standard file upload</label>
            <input id="import-json-file" className="sr-only import-file-input" type="file" accept=".learningquest" disabled={fileReadPending} onChange={(event) => { const input = event.currentTarget; const file = input.files?.[0]; input.value = ""; if (file) { setSelectedImportName(file.name); void readImportFile(file); } }} />
            <label htmlFor="import-json-file" className={`btn import-file-label${fileReadPending ? " disabled" : ""}`} aria-disabled={fileReadPending}><Upload />Choose .learningquest file</label>
            {selectedImportName && <p className="avatar-file-meta">{selectedImportName}</p>}
            {fileReadPending && <p className="modal-pending" role="status"><DelayedFeedback aria-hidden="true"><LoadingSpinner />Reading {fileReadName}…</DelayedFeedback></p>}
            <details className="advanced-import"><summary>Advanced import: paste JSON</summary><textarea id="import-json" value={importText} onChange={(event) => validateImport(event.target.value)} maxLength={LEARNINGQUEST_LIMITS.fileBytes} placeholder="Paste the raw JSON contents of a .learningquest file" /></details>
          </div>
          {validation && <p className={`validation ${validation.startsWith("Looks good") ? "ok" : "bad"}`} role="status">{validation}</p>}
          {importPreview && importDocument && <div className="import-preview"><div className="eyebrow">IMPORT PREVIEW</div><h3>{importDocument.metadata.title}</h3><p>{importDocument.metadata.description || "No description"}</p><div className="import-preview-grid"><span><strong>{importDocument.modules.length}</strong> modules</span><span><strong>{importDocument.modules.reduce((sum, module) => sum + module.topics.length, 0)}</strong> topics</span><span><strong>{learningQuestTaskCount(importDocument)}</strong> checkable steps</span><span><strong>{importDocument.preferences?.rewards.length || 0}</strong> rewards</span></div><details><summary>Review modules, steps, and topics</summary>{importDocument.modules.map((module) => <div className="import-preview-module" key={module.id || module.title}><strong>{module.title} · {learningQuestTaskTitles(module).length} steps</strong><ul>{module.topics.map((topic) => <li key={topic.id || topic.title}>{topic.title}</li>)}</ul><ol>{learningQuestTaskTitles(module).map((title, index) => <li key={`${title}-${index}`}>{title}</li>)}</ol></div>)}</details></div>}
          <div className="modal-actions"><button className="btn" onClick={() => setModal(null)}>Back / Cancel</button><button className="btn btn-primary" disabled={trackPending || fileReadPending || !importDocument} aria-busy={trackPending || undefined} onClick={addTrackFromImport}><PendingLabel pending={trackPending} label="Importing track…">Import Track</PendingLabel></button></div>
        </div>}
      </section>
    </div>}
    {photo && photoFileMeta && <AvatarCropper image={photo} fileName={photoFileMeta.name} fileSize={photoFileMeta.size} onCancel={() => { URL.revokeObjectURL(photo); setPhoto(""); setPhotoFileMeta(null); }} onSave={(file) => { URL.revokeObjectURL(photo); setPhoto(""); setAvatarUploadFile(file); void uploadPhoto(file); }} />}
  </div>;
}

function ModuleCard({ module, index, busy, editMode, onToggle, onAdd, onEdit, onDelete, onEditTask, onDeleteTask }: {
  module: TrackModule; index: number; busy: boolean; editMode: boolean; onToggle: (id: string) => void; onAdd: () => void;
  onEdit: () => void; onDelete: () => void; onEditTask: (id: string) => void; onDeleteTask: (id: string) => void;
}) {
  const done = module.tasks.filter((task) => task.done).length;
  const pct = module.tasks.length ? Math.round(done / module.tasks.length * 100) : 0;
  return <article className="module-card"><div className="module-header"><div className="module-number">{String(index + 1).padStart(2, "0")}</div><div className="module-info"><div className="module-title">{module.title}</div><div className="module-subtitle">{done} of {module.tasks.length} steps complete</div></div><div className="module-percent">{pct}%</div>{editMode ? <button className="icon-button" onClick={onEdit} aria-label="Edit module" disabled={busy}>✎</button> : null}{editMode ? <button className="icon-button task-remove" onClick={onDelete} aria-label="Delete module" disabled={busy}><Trash2 /></button> : null}</div><div className="module-track"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
    {(module.topics.length > 0 || module.questions.length > 0) && <details className="module-content"><summary>Learning topics{module.questions.length ? ` · ${module.questions.length} review prompts` : ""}</summary>{module.topics.length > 0 && <ul>{module.topics.map((topic) => <li key={topic}>{topic}</li>)}</ul>}{module.questions.length > 0 && <ol>{module.questions.map((question) => <li key={question}>{question}</li>)}</ol>}</details>}
    <div className="task-list">{module.tasks.map((task: TrackTask) => <div className="task-row" key={task.id}><button className={`check ${task.done ? "checked" : ""}`} onClick={() => onToggle(task.id)} disabled={busy} aria-label={task.done ? "Mark incomplete" : "Mark complete"}>{task.done && <Check />}</button><span className={`task-title ${task.done ? "done" : ""}`}>{task.title}</span>{editMode ? <button className="icon-button edit-control" onClick={() => onEditTask(task.id)} aria-label="Edit step" disabled={busy}>✎</button> : null}{editMode ? <button className="icon-button task-remove" onClick={() => onDeleteTask(task.id)} aria-label="Delete step" disabled={busy}><Trash2 /></button> : null}</div>)}</div>{editMode && <button className="add-task" onClick={onAdd} disabled={busy}><Plus />Add a step</button>}
  </article>;
}

function TrackForm({ track, busy, onSave }: { track?: TrackContent; busy: boolean; onSave: (title: string, description: string, subtitle: string) => void }) {
  return <form aria-busy={busy || undefined} onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); onSave(String(data.get("title") || "").trim(), String(data.get("description") || ""), String(data.get("subtitle") || "")); }}>
    <div className="field"><label htmlFor="track-title">Track name</label><input id="track-title" name="title" defaultValue={track?.title || ""} maxLength={80} required /></div><div className="field"><label htmlFor="track-subtitle">Outcome or subtitle</label><input id="track-subtitle" name="subtitle" defaultValue={track?.subtitle || ""} maxLength={140} /></div><div className="field"><label htmlFor="track-description">Short description</label><textarea id="track-description" name="description" defaultValue={track?.description || ""} maxLength={180} /></div><div className="modal-actions"><button className="btn btn-primary" disabled={busy} aria-busy={busy || undefined} aria-label={busy ? "Saving track…" : undefined}><PendingLabel pending={busy} label="Saving track…">Save track</PendingLabel></button></div>
  </form>;
}

function ModuleForm({ module, busy, onSave }: {
  module?: TrackModule;
  busy: boolean;
  onSave: (title: string, topics: string[], questions: string[]) => void;
}) {
  return <form aria-busy={busy || undefined} onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") || "").trim();
    const lines = (name: string) => String(data.get(name) || "").split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
    if (title) onSave(title, lines("topics"), lines("questions"));
  }}>
    <div className="field"><label htmlFor="module-title">Module name</label><input id="module-title" name="title" defaultValue={module?.title || ""} maxLength={160} required autoFocus /></div>
    <div className="field"><label htmlFor="module-topics">Learning topics (one per line)</label><textarea id="module-topics" name="topics" defaultValue={module?.topics.join("\n") || ""} maxLength={50_000} /></div>
    <div className="field"><label htmlFor="module-questions">Review questions (one per line)</label><textarea id="module-questions" name="questions" defaultValue={module?.questions.join("\n") || ""} maxLength={100_000} /></div>
    <div className="modal-actions"><button className="btn btn-primary" disabled={busy} aria-busy={busy || undefined} aria-label={busy ? "Saving module…" : undefined}><PendingLabel pending={busy} label="Saving module…">Save module</PendingLabel></button></div>
  </form>;
}

function TextForm({ initial = "", label, maxLength = 160, busy, onSave }: { initial?: string; label: string; maxLength?: number; busy: boolean; onSave: (value: string) => void }) {
  return <form aria-busy={busy || undefined} onSubmit={(event) => { event.preventDefault(); const value = String(new FormData(event.currentTarget).get("value") || "").trim(); if (value) onSave(value); }}><div className="field"><label htmlFor="prompt-value">{label}</label><input id="prompt-value" name="value" defaultValue={initial} maxLength={maxLength} required autoFocus /></div><div className="modal-actions"><button className="btn btn-primary" disabled={busy} aria-busy={busy || undefined} aria-label={busy ? "Saving…" : undefined}><PendingLabel pending={busy} label="Saving…">Save</PendingLabel></button></div></form>;
}

function ChallengeForm({ challenge, busy, onSave }: {
  challenge?: TrackTask;
  busy: boolean;
  onSave: (title: string, type: string) => void;
}) {
  return <form aria-busy={busy || undefined} onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") || "").trim();
    const type = String(data.get("type") || "").trim() || "Challenge";
    if (title) onSave(title, type);
  }}>
    <div className="field"><label htmlFor="challenge-title">Challenge name</label><input id="challenge-title" name="title" defaultValue={challenge?.title || ""} maxLength={300} required autoFocus /></div>
    <div className="field"><label htmlFor="challenge-type">Category</label><input id="challenge-type" name="type" defaultValue={challenge?.type || "Challenge"} maxLength={80} /></div>
    <div className="modal-actions"><button className="btn btn-primary" disabled={busy} aria-busy={busy || undefined} aria-label={busy ? "Saving challenge…" : undefined}><PendingLabel pending={busy} label="Saving challenge…">Save challenge</PendingLabel></button></div>
  </form>;
}

function DeleteConfirmation({ itemType, title, busy, onCancel, onConfirm }: {
  itemType: "track" | "module" | "step" | "challenge"; title: string; busy: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const consequence = itemType === "track" ? "This removes the track and its progress."
    : itemType === "module" ? "This removes the module and its steps."
      : itemType === "challenge" ? "This removes the challenge and its progress." : "This removes the step.";
  const action = itemType === "step" ? "Delete step" : `Delete ${itemType}`;
  return <div className="delete-confirmation">
    <p>Delete {itemType} <strong>{title}</strong>? {consequence} This cannot be undone.</p>
    <div className="modal-actions">
      <button className="btn" type="button" onClick={onCancel} disabled={busy}>Cancel</button>
      <button className="btn btn-danger" type="button" onClick={onConfirm} disabled={busy} aria-busy={busy || undefined} aria-label={busy ? `Deleting ${itemType}…` : undefined}><PendingLabel pending={busy} label={`Deleting ${itemType}…`}>{action}</PendingLabel></button>
    </div>
  </div>;
}
