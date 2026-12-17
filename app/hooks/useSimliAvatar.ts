"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LogLevel, SimliClient } from "simli-client";

export type AvatarStatus = "off" | "connecting" | "live" | "error";

/**
 * Simli lip-synced avatar. When live, teacher audio is routed here
 * instead of local playback, so voice and lips stay in sync.
 */
export function useSimliAvatar() {
  const [status, setStatus] = useState<AvatarStatus>("off");
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const clientRef = useRef<SimliClient | null>(null);
  const statusRef = useRef<AvatarStatus>("off");
  const intentionalStopRef = useRef(false);
  statusRef.current = status;

  const stop = useCallback(async () => {
    intentionalStopRef.current = true;
    const client = clientRef.current;
    clientRef.current = null;
    setStatus("off");
    if (client) {
      try {
        await client.stop();
      } catch {
        // Session already ended.
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      void clientRef.current?.stop().catch(() => undefined);
      clientRef.current = null;
    };
  }, []);

  const start = useCallback(async (): Promise<boolean> => {
    if (statusRef.current === "connecting" || statusRef.current === "live") {
      return true;
    }
    if (!videoRef.current || !audioRef.current) return false;

    intentionalStopRef.current = false;
    setStatus("connecting");
    setError("");
    try {
      const response = await fetch("/api/simli-token", { method: "POST" });
      const data = (await response.json()) as {
        session_token?: string;
        error?: string;
      };
      if (!response.ok || !data.session_token) {
        throw new Error(data.error ?? "Avatar start nahi ho saka.");
      }

      const client = new SimliClient(
        data.session_token,
        videoRef.current,
        audioRef.current,
        null,
        LogLevel.CRITICAL,
      );
      clientRef.current = client;
      client.on("error", (message: string) => {
        console.error("Simli error:", message);
        setError(`Avatar band ho gaya: ${message}`);
        setStatus("error");
        clientRef.current = null;
      });
      client.on("stop", () => {
        clientRef.current = null;
        setStatus((current) => (current === "live" ? "off" : current));
      });

      await client.start();
      setStatus("live");
      return true;
    } catch (startError) {
      if (intentionalStopRef.current) {
        setStatus("off");
        return false;
      }
      console.error("Simli start failed:", startError);
      clientRef.current = null;
      setStatus("error");
      setError(
        startError instanceof Error
          ? startError.message
          : typeof startError === "string" && startError
            ? `Avatar start nahi ho saka: ${startError}`
            : "Avatar start nahi ho saka. Simli minutes ya pichla session check karo.",
      );
      return false;
    }
  }, []);

  /** Returns true when the avatar consumed the audio. */
  const pendingAudioRef = useRef<Uint8Array[]>([]);
  const pendingBytesRef = useRef(0);

  const sendAudio = useCallback((pcm16: Uint8Array): boolean => {
    if (statusRef.current !== "live" || !clientRef.current) return false;
    pendingAudioRef.current.push(pcm16);
    pendingBytesRef.current += pcm16.length;
    if (pendingBytesRef.current >= 6000) {
      const merged = new Uint8Array(pendingBytesRef.current);
      let offset = 0;
      for (const chunk of pendingAudioRef.current) {
        merged.set(chunk, offset);
        offset += chunk.length;
      }
      pendingAudioRef.current = [];
      pendingBytesRef.current = 0;
      clientRef.current.sendAudioData(merged);
    }
    return true;
  }, []);

  const clearAudio = useCallback(() => {
    pendingAudioRef.current = [];
    pendingBytesRef.current = 0;
    clientRef.current?.ClearBuffer();
  }, []);

  return { status, error, videoRef, audioRef, start, stop, sendAudio, clearAudio };
}
