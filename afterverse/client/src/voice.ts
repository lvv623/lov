/** Sprachchat: direkte WebRTC-Verbindungen zwischen allen in der Lobby bzw. im Match. Der Server vermittelt nur. */
import { audioContext } from './audio';
import { on, rpc, sendSignal, state, watch } from './net';
import { onSetting, settings } from './settings';

export interface VoicePeer {
  sid: string;
  id: string;
  name: string;
  muted: boolean;
  speaking: boolean;
  state: RTCPeerConnectionState;
}
interface Link extends VoicePeer {
  pc: RTCPeerConnection;
  audio: HTMLAudioElement;
  meter?: AnalyserNode;
  ice: RTCIceCandidateInit[];
}
export const voice = { active: false, muted: false, speaking: false, joining: false, peers: [] as VoicePeer[] };
const links = new Map<string, Link>();
const subs = new Set<() => void>();
export const onVoice = (f: () => void) => (subs.add(f), () => void subs.delete(f));
const mutedIds = new Set<string>(JSON.parse(localStorage.getItem('afterverse.muted') ?? '[]') as string[]);
let mic: MediaStream | null = null;
let sendStream: MediaStream | null = null;
let gain: GainNode | null = null;
let meter: AnalyserNode | null = null;
let timer = 0;

function changed() {
  voice.peers = [...links.values()].map(({ sid, id, name, muted, speaking, pc }) => ({ sid, id, name, muted, speaking, state: pc.connectionState }));
  subs.forEach((f) => f());
}
const loud = (a: AnalyserNode) => {
  const b = new Uint8Array(a.fftSize);
  a.getByteTimeDomainData(b);
  let s = 0;
  for (const v of b) s += (v - 128) * (v - 128);
  return Math.sqrt(s / b.length) > 4;
};
export const micLevel = (): number => {
  if (!meter) return 0;
  const b = new Uint8Array(meter.fftSize);
  meter.getByteTimeDomainData(b);
  let s = 0;
  for (const v of b) s += (v - 128) * (v - 128);
  return Math.min(1, Math.sqrt(s / b.length) / 40);
};
const analyser = (src: AudioNode) => {
  const a = audioContext().createAnalyser();
  a.fftSize = 512;
  src.connect(a);
  return a;
};

/** Öffnet das Mikrofon mit einstellbarer Verstärkung. */
export async function openMic() {
  if (mic) return;
  mic = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: settings.micDevice ? { ideal: settings.micDevice } : undefined, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const ctx = audioContext();
  const src = ctx.createMediaStreamSource(mic);
  gain = ctx.createGain();
  gain.gain.value = settings.micGain;
  const dest = ctx.createMediaStreamDestination();
  src.connect(gain).connect(dest);
  meter = analyser(gain);
  sendStream = dest.stream;
}
export function closeMic() {
  mic?.getTracks().forEach((x) => x.stop());
  mic = sendStream = gain = meter = null;
}

export async function joinVoice() {
  if (voice.active || voice.joining) return;
  voice.joining = true;
  changed();
  try {
    await openMic();
    const r = await rpc('voice.join');
    voice.active = true;
    setMuted(voice.muted);
    // Wer neu dazukommt, ruft alle Anwesenden an.
    for (const p of r.peers) await call(link(p));
    timer = window.setInterval(() => {
      let dirty = false;
      const set = (o: { speaking: boolean }, v: boolean) => {
        if (o.speaking !== v) {
          o.speaking = v;
          dirty = true;
        }
      };
      if (meter) set(voice, !voice.muted && loud(meter));
      for (const l of links.values()) if (l.meter) set(l, !l.muted && loud(l.meter));
      if (dirty) changed();
    }, 120);
  } catch (e) {
    closeMic();
    throw e;
  } finally {
    voice.joining = false;
    changed();
  }
}
export function leaveVoice(tell = true) {
  if (!voice.active) return;
  voice.active = voice.speaking = false;
  clearInterval(timer);
  for (const l of links.values()) drop(l);
  closeMic();
  if (tell) void rpc('voice.leave').catch(() => {});
  changed();
}
export function setMuted(m: boolean) {
  voice.muted = m;
  sendStream?.getAudioTracks().forEach((x) => (x.enabled = !m));
  changed();
}
export function mutePeer(id: string, m: boolean) {
  if (m) mutedIds.add(id);
  else mutedIds.delete(id);
  localStorage.setItem('afterverse.muted', JSON.stringify([...mutedIds]));
  for (const l of links.values()) if (l.id === id) l.audio.muted = l.muted = m;
  changed();
}
export const isMuted = (id: string) => mutedIds.has(id);

function link(p: { sid: string; id: string; name: string }): Link {
  const old = links.get(p.sid);
  if (old) return old;
  const pc = new RTCPeerConnection({ iceServers: state.info?.ice as RTCIceServer[] });
  const audio = new Audio();
  audio.autoplay = true;
  const l: Link = { ...p, pc, audio, ice: [], muted: mutedIds.has(p.id), speaking: false, state: 'new' };
  audio.muted = l.muted;
  audio.volume = Math.min(1, settings.voice);
  links.set(p.sid, l);
  for (const tr of sendStream?.getTracks() ?? []) pc.addTrack(tr, sendStream!);
  pc.onicecandidate = (e) => e.candidate && sendSignal(p.sid, { ice: e.candidate.toJSON() });
  pc.ontrack = (e) => {
    audio.srcObject = e.streams[0]!;
    void audio.play().catch(() => {});
    l.meter = analyser(audioContext().createMediaStreamSource(e.streams[0]!));
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed') pc.restartIce();
    changed();
  };
  pc.onnegotiationneeded = () => void (pc.signalingState === 'stable' && pc.remoteDescription && call(l));
  changed();
  return l;
}
async function call(l: Link) {
  await l.pc.setLocalDescription(await l.pc.createOffer());
  sendSignal(l.sid, { sdp: l.pc.localDescription!.toJSON() });
}
function drop(l: Link) {
  l.pc.onconnectionstatechange = null;
  l.pc.close();
  l.audio.srcObject = null;
  links.delete(l.sid);
}
on('voice.peer', (p) => {
  if (!voice.active) return;
  if (p.joined) link(p);
  else {
    const l = links.get(p.sid);
    if (l) drop(l);
  }
  changed();
});
on('voice.signal', async ({ from, data }) => {
  const l = links.get(from);
  if (!voice.active || !l) return;
  try {
    if (data.sdp) {
      await l.pc.setRemoteDescription(data.sdp);
      for (const c of l.ice.splice(0)) await l.pc.addIceCandidate(c);
      if (data.sdp.type === 'offer') {
        await l.pc.setLocalDescription(await l.pc.createAnswer());
        sendSignal(from, { sdp: l.pc.localDescription!.toJSON() });
      }
    } else if (data.ice) {
      if (l.pc.remoteDescription) await l.pc.addIceCandidate(data.ice);
      else l.ice.push(data.ice);
    }
  } catch (e) {
    console.warn('[voice]', e);
  }
});
onSetting((k) => {
  if (k === 'voice') for (const l of links.values()) l.audio.volume = Math.min(1, settings.voice);
  if (k === 'micGain' && gain) gain.gain.value = settings.micGain;
  if (k === 'micDevice' && mic && !voice.active) {
    closeMic();
    void openMic().catch(() => {});
  }
});
// Nach einem Verbindungsabbruch hat der Server den Raum vergessen: neu beitreten.
let was = state.status;
watch((k) => {
  if (k !== 'status' || state.status === was) return;
  const before = was;
  was = state.status;
  if (!voice.active) return;
  if (state.status === 'online' && before !== 'online') {
    leaveVoice(false);
    setTimeout(() => void joinVoice().catch(() => {}), 800);
  }
});
