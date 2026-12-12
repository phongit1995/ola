import { useShallow } from 'zustand/react/shallow';
import { peerMuteToastText, peerVoiceView, selfMicView } from '../../src/ui/voice';
import { MicIcon, SpeakerIcon } from '../../src/ui/VoiceIcons';
import { useTycoon } from '../store/useTycoon';

export function SelfMicButton({ userId, className = '' }: { userId: string; className?: string }) {
  const { voice, toggleMic } = useTycoon(useShallow((s) => ({ voice: s.voice, toggleMic: s.toggleMic })));
  const view = selfMicView(voice, userId);
  if (!view) return null;
  return (
    <button
      type="button"
      className={`ui-btn ui-btn-icon ui-btn-sm ty-mic ty-mic-${view.state}${view.speaking ? ' ty-mic-speaking' : ''} ${className}`}
      aria-pressed={voice.micOn}
      aria-label={view.label}
      disabled={view.busy}
      onClick={toggleMic}
    >
      <MicIcon off={!voice.micOn} />
      {view.state === 'busy' ? <span className="ty-mic-spinner" aria-hidden="true" /> : null}
      {view.state === 'error' ? <span className="ty-mic-alert" aria-hidden="true" /> : null}
    </button>
  );
}

export function PeerVoiceBadge({ userId, name }: { userId: string; name: string }) {
  const { voice, togglePeerMuted, showToast } = useTycoon(
    useShallow((s) => ({
      voice: s.voice,
      togglePeerMuted: s.togglePeerMuted,
      showToast: s.showToast,
    })),
  );
  const view = peerVoiceView(voice, userId, name);
  if (!view) return null;
  return (
    <button
      type="button"
      className={`ty-voice-badge ty-voice-${view.state}${view.speaking ? ' ty-voice-speaking' : ''}`}
      aria-pressed={view.muted}
      aria-label={view.label}
      onClick={(event) => {
        event.stopPropagation();
        togglePeerMuted(userId);
        showToast(peerMuteToastText(name, !view.muted));
      }}
    >
      {view.muted ? <SpeakerIcon off /> : <MicIcon off={view.state === 'off'} />}
    </button>
  );
}

export function SelfVoiceBadge({ userId }: { userId: string }) {
  const voice = useTycoon((s) => s.voice);
  const view = selfMicView(voice, userId);
  if (!view || !voice.micOn) return null;
  return (
    <span className={`ty-voice-badge ty-voice-on${view.speaking ? ' ty-voice-speaking' : ''}`} aria-hidden="true">
      <MicIcon />
    </span>
  );
}

export function SpeakerMenuItem() {
  const { status, speakerOn, toggleSpeaker } = useTycoon(
    useShallow((s) => ({
      status: s.voice.status,
      speakerOn: s.voice.speakerOn,
      toggleSpeaker: s.toggleSpeaker,
    })),
  );
  if (status === 'off') return null;
  return (
    <button type="button" role="menuitem" aria-pressed={!speakerOn} onClick={toggleSpeaker}>
      <SpeakerIcon off={!speakerOn} className="ty-popover-svg" />
      {speakerOn ? 'Tắt tiếng voice của bàn' : 'Bật tiếng voice của bàn'}
    </button>
  );
}
