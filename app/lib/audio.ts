/** Convert microphone Float32 samples to base64 PCM16 at 16 kHz. */
export function floatToPcm16Base64(
  input: Float32Array,
  inputRate: number,
): string {
  const targetRate = 16000;
  const ratio = inputRate / targetRate;
  const outputLength = Math.floor(input.length / ratio);
  const bytes = new Uint8Array(outputLength * 2);
  const view = new DataView(bytes.buffer);

  for (let i = 0; i < outputLength; i++) {
    const sample = Math.max(-1, Math.min(1, input[Math.floor(i * ratio)]));
    view.setInt16(i * 2, sample * 0x7fff, true);
  }

  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/** Convert base64 PCM16 audio from the model to Float32 samples. */
export function base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const samples = new Float32Array(Math.floor(bytes.length / 2));
  for (let i = 0; i < samples.length; i++) {
    samples[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return samples;
}

/** Downsample Gemini's 24 kHz PCM16 base64 audio to 16 kHz PCM16 bytes for Simli. */
export function pcm24Base64ToPcm16Bytes(base64: string): Uint8Array {
  const samples = base64ToFloat32(base64);
  const ratio = 24000 / 16000;
  const outputLength = Math.floor(samples.length / ratio);
  const bytes = new Uint8Array(outputLength * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < outputLength; i++) {
    const sample = Math.max(-1, Math.min(1, samples[Math.floor(i * ratio)]));
    view.setInt16(i * 2, sample * 0x7fff, true);
  }
  return bytes;
}
