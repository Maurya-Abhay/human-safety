import { Vibration } from "react-native";
import * as Haptics from "expo-haptics";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";

let player: AudioPlayer | null = null;
let ticker: ReturnType<typeof setInterval> | null = null;

/**
 * Loud siren + continuous vibration + haptic ticks. Used by the SOS countdown and the "are you OK?" countdown so the
 * person (or someone nearby) notices it. It plays even in silent mode. Always paired with stopAlarm().
 */
export async function startAlarm(options: { sound?: boolean } = {}) {
  Vibration.vibrate([0, 600, 300, 600, 300], true);
  ticker ??= setInterval(() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined); }, 1000);
  if (options.sound === false || player) return;
  try {
    await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: "doNotMix" });
    player = createAudioPlayer(require("../../assets/siren.wav"));
    player.loop = true;
    player.volume = 1;
    player.play();
  } catch {
    // Vibration still runs; a missing audio route must never block the countdown or the alert.
  }
}

export function stopAlarm() {
  Vibration.cancel();
  if (ticker) { clearInterval(ticker); ticker = null; }
  if (player) {
    try { player.pause(); player.remove(); } catch { /* already released */ }
    player = null;
  }
}
