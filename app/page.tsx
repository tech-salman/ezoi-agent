"use client";

import { useEffect, useRef, useState } from "react";
import ChatDock from "./components/ChatDock";
import DiagramPanel from "./components/DiagramPanel";
import Header from "./components/Header";
import { deleteSession, loadSessions, saveSession } from "./lib/history";
import TeacherTile from "./components/TeacherTile";
import QuizPanel, { type QuizQuestion } from "./components/QuizPanel";
import { useLiveTeacher } from "./hooks/useLiveTeacher";
import { useSimliAvatar } from "./hooks/useSimliAvatar";
import {
  DEFAULT_CHARACTER_ID,
  DEFAULT_PERSONALITY_ID,
  TEACHER_PERSONALITIES,
  DEFAULT_MODEL_ID,
  LIVE_MODELS,
  TEACHER_CHARACTERS,
} from "./lib/models";
import type { Lesson, SessionRecord } from "./lib/types";

export default function Home() {
  const [topic, setTopic] = useState("");
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [planning, setPlanning] = useState(false);
  const [lessonError, setLessonError] = useState("");

  const [modelId, setModelId] = useState(DEFAULT_MODEL_ID);
  const [characterId, setCharacterId] = useState(DEFAULT_CHARACTER_ID);
  const [personalityId, setPersonalityId] = useState(DEFAULT_PERSONALITY_ID);

  const [captionsOn, setCaptionsOn] = useState(false);
  const [chatOpen, setChatOpen] = useState(true);
  const [diagramOpen, setDiagramOpen] = useState(false);
  const [chatTitle, setChatTitle] = useState("Ezoi AI");
  const titledAtCountRef = useRef(0);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const sessionIdRef = useRef<string>("");
  const sessionCreatedRef = useRef<number>(0);
  const [stepImages, setStepImages] = useState<Record<number, string[]>>({});
  const [selectedImage, setSelectedImage] = useState("");
  const lastImagedMessageRef = useRef("");
  const lastImageAtRef = useRef(0);
  const realtimeGeneratingRef = useRef(false);
  const [stepImageLoading, setStepImageLoading] = useState(false);
  const generatingStepsRef = useRef<Set<number>>(new Set());
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizLoading, setQuizLoading] = useState(false);
  const [notesLoading, setNotesLoading] = useState(false);

  const character =
    TEACHER_CHARACTERS.find((item) => item.id === characterId) ??
    TEACHER_CHARACTERS[0];
  const personality =
    TEACHER_PERSONALITIES.find((item) => item.id === personalityId) ??
    TEACHER_PERSONALITIES[0];

  const avatar = useSimliAvatar();
  const [freeAvatarOn, setFreeAvatarOn] = useState(false);
  const [freeAvatarError, setFreeAvatarError] = useState("");
  const [teacherStream, setTeacherStream] = useState<MediaStream | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);

  const teacher = useLiveTeacher({
    lesson,
    stepIndex,
    modelId,
    character,
    personality,
    freeAvatarActive: freeAvatarOn,
    onTeacherAudio: freeAvatarOn ? () => false : avatar.sendAudio,
    onTeacherInterrupted: avatar.clearAudio,
  });

  useEffect(() => {
    if (!sessionIdRef.current) {
      sessionIdRef.current = crypto.randomUUID();
      sessionCreatedRef.current = Date.now();
    }
    setSessions(loadSessions());
    const savedPersonality = window.localStorage.getItem("ezoi-personality");
    if (
      savedPersonality &&
      TEACHER_PERSONALITIES.some((item) => item.id === savedPersonality)
    ) {
      setPersonalityId(savedPersonality);
    }
    const savedModel = window.localStorage.getItem("ezoi-live-model");
    if (savedModel && LIVE_MODELS.some((model) => model.id === savedModel)) {
      setModelId(savedModel);
    }
    const savedCharacter = window.localStorage.getItem("ezoi-character");
    if (
      savedCharacter &&
      TEACHER_CHARACTERS.some((item) => item.id === savedCharacter)
    ) {
      setCharacterId(savedCharacter);
    }
  }, []);

  // Chat title: lesson name during a lesson, otherwise an AI title
  // created from the conversation itself.
  useEffect(() => {
    if (lesson) {
      setChatTitle(lesson.title);
      return;
    }
    const settled = teacher.messages.filter((message) => !message.live);
    if (settled.length < 2) return;
    if (settled.length - titledAtCountRef.current < 4 && titledAtCountRef.current > 0) {
      return;
    }
    titledAtCountRef.current = settled.length;
    const history = settled
      .slice(-10)
      .map(
        (message) =>
          `${message.role === "teacher" ? "Teacher" : "Student"}: ${message.text}`,
      )
      .join("\n");
    void fetch("/api/chat-title", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ history }),
    })
      .then((response) => response.json())
      .then((data: { title?: string }) => {
        if (data.title) {
          setChatTitle(data.title);
          // Auto-fill the topic box so Start Lesson needs no retyping.
          setTopic(data.title);
        }
      })
      .catch(() => undefined);
  }, [lesson, teacher.messages]);

  // Section change: never show another section's image.
  useEffect(() => {
    const images = stepImages[stepIndex] ?? [];
    setSelectedImage(images[images.length - 1] ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex]);

  // Realtime lesson images: generate for current step first, then
  // keep generating for the remaining steps in the background.
  useEffect(() => {
    if (!lesson) return;
    let cancelled = false;
    async function generateFor(index: number) {
      const step = lesson!.steps[index];
      if (!step || (stepImages[index]?.length ?? 0) > 0) return;
      if (generatingStepsRef.current.has(index)) return;
      generatingStepsRef.current.add(index);
      if (index === stepIndex) setStepImageLoading(true);
      const prompt = `Visualize this concept as a picture, do not write it: lesson "${lesson!.title}", section "${step.title}", key ideas: ${step.keyPoints.join(", ")}. Show the actual scene, objects, process and how they interact, so a student understands the concept just by looking. Realistic educational illustration, clear composition. STRICTLY no text, no words, no letters, no labels, no captions anywhere in the image.`;
      try {
        const response = await fetch("/api/generate-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt }),
        });
        const data = (await response.json()) as { image?: string };
        if (!cancelled && data.image) {
          setStepImages((prev) => ({
            ...prev,
            [index]: [...(prev[index] ?? []), data.image!],
          }));
          if (index === stepIndex) setSelectedImage(data.image);
        }
      } catch {
        // image is optional; lesson continues without it
      } finally {
        generatingStepsRef.current.delete(index);
        if (index === stepIndex) setStepImageLoading(false);
      }
    }
    void (async () => {
      await generateFor(stepIndex);
      if (!cancelled && stepIndex + 1 < lesson.steps.length) {
        await generateFor(stepIndex + 1);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson, stepIndex]);

  // Realtime image from the teacher's current response: every new
  // explanation (suggestion, diagram topic, mic or chat question)
  // generates a fresh picture for the current section only.
  useEffect(() => {
    if (!lesson) return;
    const liveText = teacher.captionText;
    if (!liveText || liveText.length < 40) return;
    if (liveText === lastImagedMessageRef.current) return;
    lastImagedMessageRef.current = liveText;
    if (realtimeGeneratingRef.current) return;
    if (Date.now() - lastImageAtRef.current < 45000) return;
    
    realtimeGeneratingRef.current = true;
    lastImageAtRef.current = Date.now();
    const section = stepIndex;
    const prompt = `Visualize the concept being explained right now as a picture, do not write the explanation: "${liveText.slice(0, 500)}". Lesson: ${lesson.title}, section: ${lesson.steps[section]?.title ?? ""}. Show the actual scene, objects, process and how they interact, so a student understands the whole concept just by looking at the image. Realistic educational illustration, clear composition. STRICTLY no text, no words, no letters, no labels, no captions anywhere in the image.`;
    setStepImageLoading(true);
    void fetch("/api/generate-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    })
      .then((response) => response.json())
      .then((data: { image?: string }) => {
        if (data.image) {
          setStepImages((prev) => ({
            ...prev,
            [section]: [...(prev[section] ?? []), data.image!],
          }));
          setSelectedImage(data.image);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        realtimeGeneratingRef.current = false;
        setStepImageLoading(false);
      });
  }, [lesson, stepIndex, teacher.captionText]);

  // Live suggestions: as soon as the teacher's message completes in the
  // chat dock (even if speech is still playing), build fresh suggestions
  // from that exact response, immediately. No background timer.
  const lastSuggestionMessageRef = useRef("");
  useEffect(() => {
    if (!lesson) {
      setSuggestions([]);
      return;
    }
    setSuggestions((prev) =>
      prev.length ? prev : (lesson.steps[stepIndex]?.keyPoints.slice(0, 3) ?? []),
    );
    const lastTeacher = [...teacher.messages]
      .reverse()
      .find(
        (message) =>
          message.role === "teacher" && !message.live && message.text,
      );
    if (!lastTeacher || lastTeacher.id === lastSuggestionMessageRef.current) {
      return;
    }
    lastSuggestionMessageRef.current = lastTeacher.id;
    let cancelled = false;
    void fetch("/api/suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lessonTitle: lesson.title,
        stepTitle: lesson.steps[stepIndex]?.title ?? "",
        recent: lastTeacher.text.slice(-1500),
        previous: suggestions,
      }),
    })
      .then((response) => response.json())
      .then((data: { suggestions?: string[] }) => {
        if (!cancelled && data.suggestions?.length) {
          setSuggestions(data.suggestions);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson, stepIndex, teacher.messages]);

  // Autosave current lesson/chat into history.
  useEffect(() => {
    const settled = teacher.messages.filter((message) => !message.live);
    if (!lesson && settled.length === 0) return;
    const timer = window.setTimeout(() => {
      const record: SessionRecord = {
        id: sessionIdRef.current,
        title: lesson?.title ?? chatTitle,
        topic,
        lesson,
        stepIndex,
        messages: settled,
        createdAt: sessionCreatedRef.current,
        updatedAt: Date.now(),
      };
      setSessions(saveSession(record));
    }, 800);
    return () => window.clearTimeout(timer);
  }, [lesson, stepIndex, teacher.messages, chatTitle, topic]);

  const hasTopic = topic.trim().length > 0;
  const currentStep = lesson?.steps[stepIndex] ?? null;

  async function startLesson() {
    if (!hasTopic || planning) return;
    setPlanning(true);
    setLessonError("");
    try {
      const response = await fetch("/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim() }),
      });
      const data = (await response.json()) as {
        lesson?: Lesson;
        error?: string;
      };
      if (!response.ok || !data.lesson) {
        throw new Error(data.error ?? "Lesson nahi ban saka. Dobara try karo.");
      }
      sessionIdRef.current = crypto.randomUUID();
      sessionCreatedRef.current = Date.now();
      setStepImages({});
      setSelectedImage("");
      generatingStepsRef.current.clear();
      setLesson(data.lesson);
      setStepIndex(0);
      teacher.resetChat();
      void teacher.startVoice({ lesson: data.lesson, stepIndex: 0 });
    } catch (error) {
      setLessonError(
        error instanceof Error
          ? error.message
          : "Lesson nahi ban saka. Dobara try karo.",
      );
    } finally {
      setPlanning(false);
    }
  }

  function changeModel(nextModelId: string) {
    setModelId(nextModelId);
    window.localStorage.setItem("ezoi-live-model", nextModelId);
    if (lesson) {
      void teacher.startVoice({ modelId: nextModelId, continueSession: true });
    }
  }

  function changeCharacter(nextCharacterId: string) {
    setCharacterId(nextCharacterId);
    window.localStorage.setItem("ezoi-character", nextCharacterId);
    const nextCharacter = TEACHER_CHARACTERS.find(
      (item) => item.id === nextCharacterId,
    );
    if (lesson && nextCharacter) {
      void teacher.startVoice({
        character: nextCharacter,
        continueSession: true,
      });
    }
  }

  function lessonContent(): string {
    if (!lesson) return "";
    const steps = lesson.steps
      .map(
        (step) =>
          `Section: ${step.title}\nKey points: ${step.keyPoints.join(", ")}\n${step.narrationUrdu}`,
      )
      .join("\n\n");
    const discussion = teacher.messages
      .filter((message) => !message.live && message.text)
      .map((message) => `${message.role}: ${message.text}`)
      .join("\n");
    return `${steps}\n\nDiscussion:\n${discussion}`;
  }

  async function startQuiz() {
    if (!lesson || quizLoading) return;
    setQuizLoading(true);
    try {
      const response = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonTitle: lesson.title,
          content: lessonContent(),
        }),
      });
      const data = (await response.json()) as {
        questions?: QuizQuestion[];
        error?: string;
      };
      if (data.questions?.length) {
        setQuizQuestions(data.questions);
      } else {
        setLessonError(data.error ?? "Quiz nahi ban saka.");
      }
    } catch {
      setLessonError("Quiz nahi ban saka. Internet check karo.");
    } finally {
      setQuizLoading(false);
    }
  }

  async function downloadNotes() {
    if (!lesson || notesLoading) return;
    setNotesLoading(true);
    try {
      const response = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonTitle: lesson.title,
          content: lessonContent(),
        }),
      });
      const data = (await response.json()) as {
        notes?: string;
        error?: string;
      };
      if (data.notes) {
        const blob = new Blob([data.notes], { type: "text/markdown" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${lesson.title.replace(/[^a-z0-9]+/gi, "-")}-notes.md`;
        link.click();
        URL.revokeObjectURL(url);
      } else {
        setLessonError(data.error ?? "Notes nahi ban sakay.");
      }
    } catch {
      setLessonError("Notes nahi ban sakay. Internet check karo.");
    } finally {
      setNotesLoading(false);
    }
  }

  useEffect(() => {
    if (!lesson) {
      setCallSeconds(0);
      return;
    }
    const timer = window.setInterval(
      () => setCallSeconds((value) => value + 1),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [lesson]);

  const callTime = `${String(Math.floor(callSeconds / 60)).padStart(2, "0")}:${String(callSeconds % 60).padStart(2, "0")}`;

  function toggleAvatarMode() {
    if (avatar.status === "connecting") return;
    if (freeAvatarOn) {
      // Free -> Simli (minutes only used from now)
      setFreeAvatarOn(false);
      void avatar.start().then((ok) => {
        if (!ok) {
          setTeacherStream(teacher.getTeacherStream());
          setFreeAvatarOn(true);
        }
      });
    } else if (avatar.status === "live" || avatar.status === "connecting") {
      // Simli -> Free (stop Simli so minutes stop)
      void avatar.stop();
      setFreeAvatarError("");
      setTeacherStream(teacher.getTeacherStream());
      setFreeAvatarOn(true);
    } else {
      setFreeAvatarError("");
      setTeacherStream(teacher.getTeacherStream());
      setFreeAvatarOn(true);
    }
  }

  function goToStep(nextIndex: number) {
    if (!lesson) return;
    const bounded = Math.max(0, Math.min(lesson.steps.length - 1, nextIndex));
    setStepIndex(bounded);
    teacher.notifyStepChange(bounded);
  }

  function endClass() {
    teacher.stopVoice();
    void avatar.stop();
    setFreeAvatarOn(false);
    teacher.resetChat();
    setTopic("");
    setLesson(null);
    setStepIndex(0);
    setLessonError("");
    setDiagramOpen(false);
    setCaptionsOn(false);
    setChatTitle("Ezoi AI");
    titledAtCountRef.current = 0;
    setStepImages({});
      setSelectedImage("");
    generatingStepsRef.current.clear();
  }

  function openSession(session: SessionRecord) {
    teacher.stopVoice();
    void avatar.stop();
    setFreeAvatarOn(false);
    sessionIdRef.current = session.id;
    sessionCreatedRef.current = session.createdAt;
    setTopic(session.topic);
    setLesson(session.lesson);
    setStepIndex(session.stepIndex);
    setChatTitle(session.title);
    titledAtCountRef.current = session.messages.length;
    teacher.restoreChat(session.messages);
  }

  function newSession() {
    endClass();
    sessionIdRef.current = crypto.randomUUID();
    sessionCreatedRef.current = Date.now();
  }

  return (
    <main className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
      <Header
        topic={topic}
        onTopicChange={setTopic}
        onStartLesson={() => void startLesson()}
        planning={planning}
        hasTopic={hasTopic}
        hasLesson={Boolean(lesson)}
        voiceStatus={teacher.voiceStatus}
        micOn={teacher.micOn}
        modelId={modelId}
        onModelChange={changeModel}
        characterId={characterId}
        personalityId={personalityId}
        onPersonalityChange={(id) => {
          setPersonalityId(id);
          window.localStorage.setItem("ezoi-personality", id);
          if (lesson && teacher.voiceStatus === "live") {
            void teacher.startVoice({
              continueSession: true,
              personality:
                TEACHER_PERSONALITIES.find((item) => item.id === id) ??
                TEACHER_PERSONALITIES[0],
            });
          }
        }}
        onCharacterChange={changeCharacter}
      />

      <section className="flex flex-col gap-4 p-4 sm:p-6 lg:h-[calc(100vh-110px)] lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col">
          <TeacherTile
            lesson={lesson}
            currentStep={currentStep}
            stepIndex={stepIndex}
            planning={planning}
            topic={topic}
            hasTopic={hasTopic}
            character={character}
            captionsOn={captionsOn}
            captionText={teacher.romanCaption}
            lessonError={lessonError}
            voiceError={teacher.voiceError}
            stepImages={stepImages[stepIndex] ?? []}
            selectedImage={selectedImage}
            onSelectImage={setSelectedImage}
            stepImageLoading={stepImageLoading}
            suggestions={suggestions}
            queuedSuggestion={teacher.queuedSuggestion}
            onSelectSuggestion={(suggestion) => {
              if (!teacher.queueExplanation(suggestion)) {
                teacher.sendChatQuestion(suggestion);
              }
            }}
            avatar={{
              status: avatar.status,
              error: avatar.error,
              videoRef: avatar.videoRef,
              audioRef: avatar.audioRef,
              freeActive: freeAvatarOn,
              freeStream: teacherStream,
              freeError: freeAvatarError,
              onToggleMode: toggleAvatarMode,
              callTime,
              onFreeError: (message) => {
                setFreeAvatarError(message);
                setFreeAvatarOn(false);
              },
            }}
            controls={{
              micOn: teacher.micOn,
              onToggleMic: () => void teacher.toggleMic(),
              cameraOn:
                freeAvatarOn ||
                avatar.status === "live" ||
                avatar.status === "connecting",
              onToggleCamera: () => {
                if (
                  freeAvatarOn ||
                  avatar.status === "live" ||
                  avatar.status === "connecting"
                ) {
                  setFreeAvatarOn(false);
                  void avatar.stop();
                } else if (
                  process.env.NEXT_PUBLIC_AVATAR_MODE === "free"
                ) {
                  setFreeAvatarError("");
                  setTeacherStream(teacher.getTeacherStream());
                  setFreeAvatarOn(true);
                } else {
                  void avatar.start().then((ok) => {
                    if (!ok) {
                      // Simli unavailable: free 3D fallback avatar.
                      setTeacherStream(teacher.getTeacherStream());
                      setFreeAvatarOn(true);
                    }
                  });
                }
              },
              lessonActive: Boolean(lesson),
              captionsOn,
              onToggleCaptions: () => setCaptionsOn((value) => !value),
              chatOpen,
              onToggleChat: () => setChatOpen((value) => !value),
              diagramOpen,
              onToggleDiagram: () => setDiagramOpen((value) => !value),
              onEndClass: endClass,
            }}
          />

        </div>

        {chatOpen && (
          <ChatDock
            title={chatTitle}
            messages={teacher.messages}
            sessions={sessions}
            activeSessionId={sessionIdRef.current}
            onOpenSession={openSession}
            onDeleteSession={(id) => setSessions(deleteSession(id))}
            onNewSession={newSession}
            onSendQuestion={teacher.sendChatQuestion}
          />
        )}
      </section>

      <div className="px-4 pb-4 sm:px-6 sm:pb-6">
          <DiagramPanel
            open={diagramOpen}
            lesson={lesson}
            currentStep={currentStep}
            stepIndex={stepIndex}
            planning={planning}
            hasTopic={hasTopic}
            onPrevious={() => goToStep(stepIndex - 1)}
            onNext={() => goToStep(stepIndex + 1)}
            images={stepImages[stepIndex] ?? []}
            selectedImage={selectedImage}
            onSelectImage={setSelectedImage}
            onQuiz={() => void startQuiz()}
            onNotes={() => void downloadNotes()}
            quizLoading={quizLoading}
            notesLoading={notesLoading}
            onSelectNode={(label, detail) => {
              if (!teacher.queueExplanation(`${label}: ${detail}`)) {
                teacher.sendChatQuestion(`${label}: ${detail}`);
              }
            }}
          />
      </div>
      {quizQuestions.length > 0 && (
        <QuizPanel
          questions={quizQuestions}
          onClose={() => setQuizQuestions([])}
        />
      )}
    </main>
  );
}
