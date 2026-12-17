"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  type LiveServerMessage,
  type Session,
} from "@google/genai";
import {
  base64ToFloat32,
  floatToPcm16Base64,
  pcm24Base64ToPcm16Bytes,
} from "../lib/audio";
import { mergeTranscript, shortCaption } from "../lib/captions";
import {
  LIVE_MODELS,
  type TeacherCharacter,
  type TeacherPersonality,
} from "../lib/models";
import { toRomanUrdu } from "../lib/transliterate";
import type { ChatMessage, Lesson, VoiceStatus } from "../lib/types";

export type StartVoiceOptions = {
  lesson?: Lesson;
  stepIndex?: number;
  modelId?: string;
  character?: TeacherCharacter;
  personality?: TeacherPersonality;
  /** True when switching model/character mid-lesson: continue, don't restart. */
  continueSession?: boolean;
};

type LiveTeacherContext = {
  lesson: Lesson | null;
  stepIndex: number;
  modelId: string;
  character: TeacherCharacter;
  personality: TeacherPersonality;
  /** Return true when the avatar consumed the teacher audio. */
  onTeacherAudio?: (pcm16: Uint8Array) => boolean;
  freeAvatarActive?: boolean;
  onTeacherInterrupted?: () => void;
};

function nextMessageId(): string {
  return `msg-${crypto.randomUUID()}`;
}

export function useLiveTeacher(context: LiveTeacherContext) {
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>("idle");
  const [voiceError, setVoiceError] = useState("");
  const [micOn, setMicOn] = useState(true);
  const [captionText, setCaptionText] = useState("");
  const [romanCaption, setRomanCaption] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const contextRef = useRef(context);
  contextRef.current = context;

  const sessionRef = useRef<Session | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const captureContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playbackContextRef = useRef<AudioContext | null>(null);
  const streamDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const nextPlayTimeRef = useRef(0);
  const playingSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const micOnRef = useRef(true);
  const teacherBufferRef = useRef("");
  const pendingSuggestionRef = useRef("");
  const pendingVoiceQuestionRef = useRef("");
  const speakingRef = useRef(false);
  const [queuedSuggestion, setQueuedSuggestion] = useState("");
  const studentBufferRef = useRef("");
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;

  const appendMessage = useCallback(
    (role: ChatMessage["role"], text: string) => {
      const clean = text.replace(/\s+/g, " ").trim();
      if (!clean) return;
      const liveId =
        role === "teacher" ? liveTeacherMessageIdRef.current : "";
      if (liveId) liveTeacherMessageIdRef.current = "";
      const id = liveId || nextMessageId();
      setMessages((prev) =>
        liveId
          ? prev.map((message) =>
              message.id === liveId
                ? { ...message, text: clean, live: false }
                : message,
            )
          : [...prev, { id, role, text: clean }],
      );

      // Convert Urdu/Hindi script to natural Roman Urdu in the background.
      // Speech is never blocked; the bubble updates when the result arrives.
      if (/[\u0600-\u06FF\u0900-\u097F]/.test(clean)) {
        void fetch("/api/romanize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: clean }),
        })
          .then((response) => response.json())
          .then((data: { roman?: string }) => {
            if (data.roman) {
              setMessages((prev) =>
                prev.map((message) =>
                  message.id === id ? { ...message, text: data.roman! } : message,
                ),
              );
            }
          })
          .catch(() => undefined);
      }
    },
    [],
  );

  const lastCaptionAtRef = useRef(0);
  const liveTeacherMessageIdRef = useRef("");

  const stopPlayback = useCallback(() => {
    playingSourcesRef.current.forEach((source) => {
      try {
        source.stop();
      } catch {
        // Source already finished.
      }
    });
    playingSourcesRef.current.clear();
    nextPlayTimeRef.current = 0;
  }, []);

  const playAudioChunk = useCallback((base64: string) => {
    if (!playbackContextRef.current) {
      playbackContextRef.current = new AudioContext({ sampleRate: 24000 });
    }
    const audioContext = playbackContextRef.current;
    void audioContext.resume();

    const samples = base64ToFloat32(base64);
    const buffer = audioContext.createBuffer(1, samples.length, 24000);
    buffer.copyToChannel(samples, 0);

    const source = audioContext.createBufferSource();
    source.buffer = buffer;
    if (contextRef.current.freeAvatarActive) {
      // Free 3D avatar plays this stream itself; do not also play
      // through the normal destination (no double playback).
      if (!streamDestRef.current) {
        streamDestRef.current =
          audioContext.createMediaStreamDestination();
      }
      source.connect(streamDestRef.current);
    } else {
      source.connect(audioContext.destination);
    }

    const startAt = Math.max(audioContext.currentTime, nextPlayTimeRef.current);
    source.start(startAt);
    nextPlayTimeRef.current = startAt + buffer.duration;

    playingSourcesRef.current.add(source);
    source.onended = () => {
      playingSourcesRef.current.delete(source);
    };
  }, []);

  const handleLiveMessage = useCallback(
    (message: LiveServerMessage) => {
      const content = message.serverContent;
      if (!content) return;

      if (content.interrupted) {
        speakingRef.current = false;
        stopPlayback();
        contextRef.current.onTeacherInterrupted?.();
        appendMessage("teacher", teacherBufferRef.current);
        teacherBufferRef.current = "";
      }

      if (content.inputTranscription?.text) {
        studentBufferRef.current = mergeTranscript(
          studentBufferRef.current,
          content.inputTranscription.text,
        );
        if (content.inputTranscription.finished) {
          appendMessage("student", studentBufferRef.current);
          studentBufferRef.current = "";
        }
      }

      if (content.outputTranscription?.text) {
        // Teacher started speaking: the student's turn is over.
        if (studentBufferRef.current) {
          appendMessage("student", studentBufferRef.current);
          studentBufferRef.current = "";
        }
        teacherBufferRef.current = mergeTranscript(
          teacherBufferRef.current,
          content.outputTranscription.text,
        );
        // Live transcript in chat dock, throttled so speed stays fast.
        const now = Date.now();
        if (now - lastCaptionAtRef.current > 250) {
          lastCaptionAtRef.current = now;
          const captionSnapshot = shortCaption(teacherBufferRef.current);
          const playbackDelayMs = playbackContextRef.current
            ? Math.max(
                0,
                (nextPlayTimeRef.current -
                  playbackContextRef.current.currentTime) *
                  1000,
              )
            : 0;
          window.setTimeout(
            () => setCaptionText(captionSnapshot),
            Math.min(playbackDelayMs + 1800, 7000),
          );
          const liveText = toRomanUrdu(
            teacherBufferRef.current.replace(/\s+/g, " ").trim(),
          );
          if (!liveTeacherMessageIdRef.current) {
            const id = nextMessageId();
            liveTeacherMessageIdRef.current = id;
            setMessages((prev) => [
              ...prev,
              { id, role: "teacher", text: liveText, live: true },
            ]);
          } else {
            const id = liveTeacherMessageIdRef.current;
            setMessages((prev) =>
              prev.map((message) =>
                message.id === id ? { ...message, text: liveText } : message,
              ),
            );
          }
        }
      }

      const parts = content.modelTurn?.parts ?? [];
      for (const part of parts) {
        const audioData = part.inlineData?.data;
        if (audioData) {
          speakingRef.current = true;
          const consumedByAvatar =
            contextRef.current.onTeacherAudio?.(
              pcm24Base64ToPcm16Bytes(audioData),
            ) ?? false;
          if (!consumedByAvatar) {
            playAudioChunk(audioData);
          }
        }
      }

      if (content.turnComplete) {
        speakingRef.current = false;
        appendMessage("teacher", teacherBufferRef.current);
        appendMessage("student", studentBufferRef.current);
        if (teacherBufferRef.current) {
          setCaptionText(shortCaption(teacherBufferRef.current));
        }
        teacherBufferRef.current = "";
        studentBufferRef.current = "";
        if (pendingSuggestionRef.current && sessionRef.current) {
          const suggestion = pendingSuggestionRef.current;
          pendingSuggestionRef.current = "";
          setQueuedSuggestion("");
          appendMessage("student", suggestion);
          sessionRef.current.sendRealtimeInput({
            text: `اب اس نکتے کی تفصیلی وضاحت کرو اور پھر سبق وہیں سے آگے جاری رکھو جہاں چھوڑا تھا: ${suggestion}`,
          });
        }
      }
    },
    [appendMessage, playAudioChunk, stopPlayback],
  );

  const stopVoice = useCallback(() => {
    stopPlayback();
    processorRef.current?.disconnect();
    processorRef.current = null;
    micStreamRef.current?.getTracks().forEach((track) => track.stop());
    micStreamRef.current = null;
    if (captureContextRef.current?.state !== "closed") {
      void captureContextRef.current?.close().catch(() => undefined);
    }
    captureContextRef.current = null;
    sessionRef.current?.close();
    sessionRef.current = null;
    appendMessage("teacher", teacherBufferRef.current);
    appendMessage("student", studentBufferRef.current);
    teacherBufferRef.current = "";
    studentBufferRef.current = "";
    setMicOn(false);
    micOnRef.current = false;
    setVoiceStatus("idle");
  }, [appendMessage, stopPlayback]);

  // Captions in Roman Urdu, like chat messages: instant local
  // transliteration first, then AI romanize replaces it in background.
  useEffect(() => {
    if (!captionText) {
      setRomanCaption("");
      return;
    }
    setRomanCaption(toRomanUrdu(captionText));
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void fetch("/api/romanize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: captionText }),
      })
        .then((response) => response.json())
        .then((data: { text?: string }) => {
          if (!cancelled && data.text) setRomanCaption(data.text);
        })
        .catch(() => undefined);
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [captionText]);

  useEffect(() => {
    return () => {
      stopPlayback();
      processorRef.current?.disconnect();
      micStreamRef.current?.getTracks().forEach((track) => track.stop());
      if (captureContextRef.current?.state !== "closed") {
      void captureContextRef.current?.close().catch(() => undefined);
    }
      sessionRef.current?.close();
    };
  }, [stopPlayback]);

  const startMicCapture = useCallback(async () => {
    if (micStreamRef.current) return;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    micStreamRef.current = stream;
    const captureContext = new AudioContext();
    captureContextRef.current = captureContext;
    const source = captureContext.createMediaStreamSource(stream);
    const processor = captureContext.createScriptProcessor(2048, 1, 1);
    processorRef.current = processor;
    processor.onaudioprocess = (event) => {
      if (!micOnRef.current || !sessionRef.current) return;
      const input = event.inputBuffer.getChannelData(0);
      const data = floatToPcm16Base64(input, captureContext.sampleRate);
      try {
        sessionRef.current.sendRealtimeInput({
          audio: { data, mimeType: "audio/pcm;rate=16000" },
        });
      } catch {
        // Session closing; ignore late mic chunks.
      }
    };
    source.connect(processor);
    processor.connect(captureContext.destination);
  }, []);

  const startVoice = useCallback(
    async (options: StartVoiceOptions = {}) => {
      if (voiceStatus === "connecting") return;
      if (sessionRef.current) {
        stopVoice();
      }

      const activeLesson = options.lesson ?? contextRef.current.lesson;
      const activeStepIndex = options.stepIndex ?? contextRef.current.stepIndex;
      const activeStep = activeLesson?.steps[activeStepIndex] ?? null;
      const activeModelId = options.modelId ?? contextRef.current.modelId;
      const activeCharacter =
        options.character ?? contextRef.current.character;
      const modelInfo = LIVE_MODELS.find((model) => model.id === activeModelId);

      setVoiceStatus("connecting");
      setVoiceError("");
      if (!options.continueSession) {
        setCaptionText("");
      }
      teacherBufferRef.current = "";
      studentBufferRef.current = "";

      try {
        const tokenResponse = await fetch("/api/live-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: activeModelId }),
        });
        const tokenData = (await tokenResponse.json()) as {
          token?: string;
          model?: string;
          error?: string;
        };
        if (!tokenResponse.ok || !tokenData.token || !tokenData.model) {
          throw new Error(
            tokenData.error ??
              "Voice session start nahi ho saka. Dobara try karo.",
          );
        }

        const history = options.continueSession
          ? messagesRef.current
              .filter((message) => !message.live)
              .slice(-12)
              .map(
                (message) =>
                  `${message.role === "teacher" ? "Teacher" : "Student"}: ${message.text}`,
              )
              .join("\n")
          : "";

        const lessonContext = activeLesson
          ? [
              `Lesson title: ${activeLesson.title}`,
              `Total steps: ${activeLesson.steps.length}`,
              `Current step: ${activeStepIndex + 1} - ${activeStep?.title ?? ""}`,
              `Current step narration: ${activeStep?.narrationUrdu ?? ""}`,
              `All step titles: ${activeLesson.steps
                .map((step, index) => `${index + 1}. ${step.title}`)
                .join("; ")}`,
            ].join("\n")
          : "No lesson plan is loaded yet. Ask the student in Urdu which topic they want to learn.";

        const ai = new GoogleGenAI({
          apiKey: tokenData.token,
          httpOptions: { apiVersion: "v1beta" },
        });

        const session = await ai.live.connect({
          model: tokenData.model,
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            ...(modelInfo?.requiresThinkingLevel
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } }
              : {}),
            speechConfig: {
              ...(modelInfo?.supportsUrduLanguageCode
                ? { languageCode: "ur" }
                : {}),
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: activeCharacter.voiceName },
              },
            },
            systemInstruction: {
              parts: [
                {
                  text: [
                    `You are ${activeCharacter.name}, the teacher in Ezoi Agent, a live AI teacher for one Pakistani student.`,
                    `Your gender is ${activeCharacter.gender}. ${activeCharacter.style}`,
                    `PERSONALITY (${(options.personality ?? contextRef.current.personality).label}): ${(options.personality ?? contextRef.current.personality).instruction}`,
                    "RESPOND IN URDU. YOU MUST RESPOND UNMISTAKABLY IN URDU.",
                    "Speak simple, friendly spoken Urdu. English technical terms are fine inside Urdu sentences.",
                    "Teach the current step properly and in depth. Every explanation must be rich and complete: start with the core idea in simple words, then explain how and why it works, give a real-life example the student can picture, connect it to what was taught before, and finish with the key takeaway. Aim for a full, satisfying explanation, never a minimal one or two lines.",
                    "Do NOT end every response with a question. Most responses should end with a clear conclusion or by naturally moving the lesson forward. Ask a question only occasionally, when it truly helps check understanding.",
                    "Keep teaching continuously with energy and warmth, like a real teacher in a live class. Do not stop after a tiny reply and wait.",
                    "The student may interrupt you at any time. When interrupted, stop and answer the question fully, then return to the lesson and continue from there.",
                    "Do not read labels or instructions aloud. Do not invent facts.",
                    lessonContext,
                    history
                      ? `Conversation so far (the session was switched mid-lesson; continue from exactly here, do not restart, do not greet again):\n${history}`
                      : "",
                  ]
                    .filter(Boolean)
                    .join("\n"),
                },
              ],
            },
          },
          callbacks: {
            onopen: () => {
              setVoiceStatus("live");
              if (pendingVoiceQuestionRef.current) {
                const pending = pendingVoiceQuestionRef.current;
                pendingVoiceQuestionRef.current = "";
                sessionRef.current?.sendRealtimeInput({ text: pending });
              }
            },
            onmessage: handleLiveMessage,
            onerror: (event) => {
              console.error("Gemini Live error:", event);
              setVoiceError(
                "Voice connection mein masla aa gaya. Mic dobara dabao.",
              );
              setVoiceStatus("error");
            },
            onclose: () => {
              sessionRef.current = null;
              setVoiceStatus((status) =>
                status === "live" ? "idle" : status,
              );
            },
          },
        });

        sessionRef.current = session;
        if (pendingVoiceQuestionRef.current) {
          const pending = pendingVoiceQuestionRef.current;
          pendingVoiceQuestionRef.current = "";
          session.sendRealtimeInput({ text: pending });
        }

        if (micOnRef.current) {
          await startMicCapture();
        }

        setVoiceStatus("live");

        session.sendRealtimeInput({
          text: options.continueSession
            ? "تم وہیں سے آگے جاری رکھو جہاں بات رکی تھی۔ دوبارہ سلام نہ کرو، مرحلہ دوبارہ شروع نہ کرو۔ مختصر سا جملہ کہہ کر وہیں سے آگے بڑھو یا طالب علم کے سوال کا انتظار کرو۔"
            : activeLesson
              ? "السلام علیکم کہہ کر سبق شروع کرو اور موجودہ مرحلہ آسان اردو میں سمجھاؤ۔ آخر میں طالب علم سے پوچھو کہ کوئی سوال ہے؟"
              : "السلام علیکم کہہ کر طالب علم سے پوچھو کہ آج وہ کون سا موضوع سیکھنا چاہتا ہے؟",
        });
      } catch (error) {
        console.error("Voice start failed:", error);
        stopVoice();
        setVoiceStatus("error");
        setVoiceError(
          error instanceof Error
            ? error.message
            : "Voice start nahi ho saki. Mic permission check karke dobara try karo.",
        );
      }
    },
    [handleLiveMessage, startMicCapture, stopVoice, voiceStatus],
  );

  const toggleMic = useCallback(async () => {
    // Mic never starts a class. It only mutes/unmutes inside a live lesson.
    if (voiceStatus !== "live" || !sessionRef.current) return;
    const next = !micOn;
    if (next) {
      try {
        await startMicCapture();
      } catch {
        setVoiceError("Mic permission nahi mili. Browser mein mic allow karo.");
        return;
      }
    }
    setMicOn(next);
    micOnRef.current = next;
    if (!next) {
      sessionRef.current?.sendRealtimeInput({ audioStreamEnd: true });
    }
  }, [micOn, startMicCapture, voiceStatus]);

  const queueExplanation = useCallback(
    (suggestion: string): boolean => {
      if (!sessionRef.current) {
        if (contextRef.current.lesson) {
          appendMessage("student", suggestion);
          pendingVoiceQuestionRef.current = `اب اس نکتے کی تفصیلی وضاحت کرو اور پھر سبق وہیں سے آگے جاری رکھو جہاں چھوڑا تھا: ${suggestion}`;
          void startVoice({ continueSession: true });
          return true;
        }
        return false;
      }
      if (speakingRef.current) {
        // Wait for the current explanation to finish (turnComplete),
        // then explain the suggestion and continue from there.
        pendingSuggestionRef.current = suggestion;
        setQueuedSuggestion(suggestion);
        // Safety net: if turnComplete never arrives, send anyway.
        window.setTimeout(() => {
          if (
            pendingSuggestionRef.current === suggestion &&
            sessionRef.current
          ) {
            pendingSuggestionRef.current = "";
            speakingRef.current = false;
            setQueuedSuggestion("");
            appendMessage("student", suggestion);
            sessionRef.current.sendRealtimeInput({
              text: `اب اس نکتے کی تفصیلی وضاحت کرو اور پھر سبق وہیں سے آگے جاری رکھو جہاں چھوڑا تھا: ${suggestion}`,
            });
          }
        }, 25000);
      } else {
        // Teacher already finished: explain right away.
        appendMessage("student", suggestion);
        sessionRef.current.sendRealtimeInput({
          text: `اب اس نکتے کی تفصیلی وضاحت کرو اور پھر سبق وہیں سے آگے جاری رکھو جہاں چھوڑا تھا: ${suggestion}`,
        });
      }
      return true;
    },
    [appendMessage],
  );

  const sendChatQuestion = useCallback(
    (text: string, image?: string) => {
      const history = messagesRef.current
        .slice(-8)
        .map(
          (message) =>
            `${message.role === "teacher" ? "Teacher" : "Student"}: ${message.text}`,
        )
        .join("\n");

      setMessages((prev) => [
        ...prev,
        { id: nextMessageId(), role: "student", text, image },
      ]);

      const typingId = nextMessageId();
      setMessages((prev) => [
        ...prev,
        { id: typingId, role: "teacher", text: "", live: true },
      ]);

      // AI decides intelligently whether this message asks for an image,
      // in any language or spelling. Regex is only a fallback.
      void (async () => {
        let wantsImage = false;
        let imagePrompt = text;
        try {
          const intentResponse = await fetch("/api/intent", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: text, hasImage: Boolean(image) }),
          });
          const intent = (await intentResponse.json()) as {
            imageGeneration?: boolean;
            imagePrompt?: string;
          };
          wantsImage = intent.imageGeneration === true;
          if (intent.imagePrompt) imagePrompt = intent.imagePrompt;
        } catch {
          wantsImage =
            /(tasveer|tasweer|image|photo|picture|drawing|poster|logo|wallpaper)[^.!?]{0,40}(banao|bana do|generate|kro|karo|create|draw|chahiye)/i.test(
              text,
            );
        }

        if (wantsImage) {
          try {
            const response = await fetch("/api/generate-image", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ prompt: imagePrompt, image: image ?? "" }),
            });
            const data = (await response.json()) as {
              image?: string;
              error?: string;
            };
            setMessages((prev) =>
              prev.map((message) =>
                message.id === typingId
                  ? {
                      ...message,
                      live: false,
                      text: data.image
                        ? "Ye rahi tumhari tasveer:"
                        : (data.error ?? "Tasveer nahi ban saki. Dobara try karo."),
                      image: data.image,
                    }
                  : message,
              ),
            );
          } catch {
            setMessages((prev) =>
              prev.map((message) =>
                message.id === typingId
                  ? {
                      ...message,
                      live: false,
                      text: "Tasveer nahi ban saki. Internet check karke dobara try karo.",
                    }
                  : message,
              ),
            );
          }
          return;
        }

      if (!image && !sessionRef.current && contextRef.current.lesson) {
        // Lesson is ready but teacher is not live (e.g. restored old chat):
        // wake the teacher up and answer by voice right away.
        setMessages((prev) =>
          prev.filter((message) => message.id !== typingId),
        );
        pendingVoiceQuestionRef.current = text;
        void startVoice({ continueSession: true });
        return;
      }

      if (!image && sessionRef.current && voiceStatus === "live") {
        // Live lesson: teacher answers by voice, transcript lands in chat.
        setMessages((prev) =>
          prev.filter((message) => message.id !== typingId),
        );
        stopPlayback();
        contextRef.current.onTeacherInterrupted?.();
        appendMessage("teacher", teacherBufferRef.current);
        teacherBufferRef.current = "";
        sessionRef.current.sendRealtimeInput({ text });
        return;
      }

      // No live lesson: answer in text so the chat dock always replies.

      const { character, lesson, stepIndex } = contextRef.current;
      void fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          characterName: character.name,
          characterGender: character.gender,
          characterStyle: character.style,
          personality: contextRef.current.personality.instruction,
          image: image ?? "",
          lessonTitle: lesson?.title ?? "",
          stepTitle: lesson?.steps[stepIndex]?.title ?? "",
          history,
        }),
      })
        .then((response) => response.json())
        .then((data: { reply?: string; error?: string }) => {
          setMessages((prev) =>
            prev.map((message) =>
              message.id === typingId
                ? {
                    ...message,
                    live: false,
                    text:
                      data.reply ??
                      data.error ??
                      "Jawab nahi aa saka. Dobara try karo.",
                  }
                : message,
            ),
          );
        })
        .catch(() => {
          setMessages((prev) =>
            prev.map((message) =>
              message.id === typingId
                ? {
                    ...message,
                    live: false,
                    text: "Jawab nahi aa saka. Internet check karke dobara try karo.",
                  }
                : message,
            ),
          );
        });
      })();
    },
    [appendMessage, stopPlayback, voiceStatus],
  );

  const notifyStepChange = useCallback(
    (stepIndex: number) => {
      const lesson = contextRef.current.lesson;
      const step = lesson?.steps[stepIndex];
      if (!sessionRef.current || voiceStatus !== "live" || !step) return;
      stopPlayback();
      contextRef.current.onTeacherInterrupted?.();
      appendMessage("teacher", teacherBufferRef.current);
      teacherBufferRef.current = "";
      sessionRef.current.sendRealtimeInput({
        text: `اب مرحلہ ${stepIndex + 1} پڑھاؤ: ${step.title}۔ رہنمائی: ${step.narrationUrdu}`,
      });
    },
    [appendMessage, stopPlayback, voiceStatus],
  );

  const restoreChat = useCallback((restored: ChatMessage[]) => {
    setMessages(restored);
    setCaptionText("");
    teacherBufferRef.current = "";
    studentBufferRef.current = "";
  }, []);

  const resetChat = useCallback(() => {
    setMessages([]);
    setCaptionText("");
    setVoiceError("");
    teacherBufferRef.current = "";
    studentBufferRef.current = "";
  }, []);

  const getTeacherStream = useCallback((): MediaStream => {
    if (!playbackContextRef.current) {
      playbackContextRef.current = new AudioContext({ sampleRate: 24000 });
    }
    void playbackContextRef.current.resume();
    if (!streamDestRef.current) {
      streamDestRef.current =
        playbackContextRef.current.createMediaStreamDestination();
    }
    return streamDestRef.current.stream;
  }, []);

  return {
    getTeacherStream,
    voiceStatus,
    voiceError,
    micOn,
    captionText,
    romanCaption,
    messages,
    startVoice,
    stopVoice,
    toggleMic,
    sendChatQuestion,
    notifyStepChange,
    resetChat,
    restoreChat,
    queueExplanation,
    queuedSuggestion,
  };
}
