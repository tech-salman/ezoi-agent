"use client";

import { useEffect, useRef } from "react";

/**
 * Free 3D fallback avatar (@interviewflowai/talking-avatar, MIT).
 * Loaded dynamically only when Simli is unavailable, so the Simli
 * path carries no extra weight. Plays the teacher stream itself,
 * in sync with the mouth — the same audio must not play elsewhere.
 */
export default function FreeAvatar({
  stream,
  gender,
  onError,
}: {
  stream: MediaStream | null;
  gender: string;
  onError: (message: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const avatarRef = useRef<{
    attachStream: (stream: MediaStream) => Promise<void>;
    detachStream: () => void;
    setAvatar: (url: string) => Promise<void>;
    dispose: () => void;
  } | null>(null);
  const avatarsRef = useRef<{ male: string; female?: string } | null>(null);
  const genderRef = useRef(gender);
  genderRef.current = gender;
  const streamRef = useRef(stream);
  streamRef.current = stream;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const sdk = await import("@interviewflowai/talking-avatar");
        if (cancelled || !containerRef.current) return;
        avatarsRef.current = sdk.AVATARS as {
          male: string;
          female?: string;
        };
        const avatar = new sdk.TalkingAvatar({
          container: containerRef.current,
          avatarUrl:
            genderRef.current === "Male" ? sdk.AVATARS.male : undefined,
          modelUrl: "/sdk/viseme-model.bin",
          streamDelayMs: 150,
        });
        avatarRef.current = avatar;
        await avatar.ready;
        if (!cancelled && streamRef.current) {
          await avatar.attachStream(streamRef.current);
        }
      } catch (error) {
        console.error("Free 3D avatar failed:", error);
        if (!cancelled) {
          onErrorRef.current(
            error instanceof Error
              ? `Free 3D avatar load nahi ho saka: ${error.message}`
              : "Free 3D avatar load nahi ho saka.",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
      avatarRef.current?.dispose();
      avatarRef.current = null;
    };
  }, []);

  // Character switch: swap avatar without restarting lesson/audio.
  useEffect(() => {
    const avatar = avatarRef.current;
    const avatars = avatarsRef.current;
    if (!avatar || !avatars) return;
    const url = gender === "Male" ? avatars.male : avatars.female;
    if (url) {
      void avatar.setAvatar(url).catch((error: unknown) => {
        console.error("Free avatar swap failed:", error);
      });
    }
  }, [gender]);

  return <div ref={containerRef} className="absolute inset-0 h-full w-full" />;
}
