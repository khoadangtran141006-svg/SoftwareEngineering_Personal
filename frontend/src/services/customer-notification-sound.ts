export const CUSTOMER_NOTIFICATION_SOUND_KEY = "bike-customer-notification-sound";

export type CustomerOrderNotificationStatus = "PREPARING" | "READY" | "COMPLETED";

let audioContext: AudioContext | null = null;

export function isCustomerNotificationSoundEnabled() {
  return window.localStorage.getItem(CUSTOMER_NOTIFICATION_SOUND_KEY) !== "false";
}

export function setCustomerNotificationSoundEnabled(enabled: boolean) {
  window.localStorage.setItem(CUSTOMER_NOTIFICATION_SOUND_KEY, String(enabled));
}

export async function activateCustomerNotificationSound() {
  try {
    if (!window.AudioContext) return false;
    audioContext ??= new window.AudioContext();
    if (audioContext.state !== "running") await audioContext.resume();
    return audioContext.state === "running";
  } catch {
    return false;
  }
}

export function playCustomerOrderNotificationSound(status: CustomerOrderNotificationStatus) {
  if (!isCustomerNotificationSoundEnabled() || audioContext?.state !== "running") return;

  const tones = status === "READY"
    ? [{ frequency: 784, duration: 0.17 }, { frequency: 988, duration: 0.17 }, { frequency: 1175, duration: 0.28 }]
    : status === "PREPARING"
      ? [{ frequency: 660, duration: 0.22 }, { frequency: 880, duration: 0.18 }]
      : [{ frequency: 880, duration: 0.16 }, { frequency: 660, duration: 0.22 }];
  const volume = status === "READY" ? 0.22 : 0.12;
  let startAt = audioContext.currentTime;

  for (const tone of tones) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.frequency.setValueAtTime(tone.frequency, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(volume, startAt + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + tone.duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + tone.duration);
    startAt += tone.duration + 0.035;
  }
}
