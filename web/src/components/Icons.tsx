// Filled, rounded, colour-coded icons (docs/design/README.md). Decorative by
// default (aria-hidden); the button around an icon carries the label.
interface P { size?: number; color?: string }

export const PlayIcon = ({ size = 16, color = '#FFFFFF' }: P) => (
  <svg width={size} height={size} viewBox="0 0 12 14" aria-hidden="true"><path d="M2 1.5 L11 7 L2 12.5 Z" fill={color} strokeLinejoin="round" /></svg>
)
export const PauseIcon = ({ size = 20, color = '#FFFFFF' }: P) => (
  <svg width={size} height={size} viewBox="0 0 20 22" aria-hidden="true"><rect x="3" y="2" width="5" height="18" rx="2" fill={color} /><rect x="12" y="2" width="5" height="18" rx="2" fill={color} /></svg>
)
export const PrevIcon = ({ size = 20, color = '#4FB3F6' }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5 L8 12 L18 19 Z" fill={color} /><rect x="4" y="5" width="3" height="14" rx="1" fill={color} /></svg>
)
export const NextIcon = ({ size = 20, color = '#4FB3F6' }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5 L16 12 L6 19 Z" fill={color} /><rect x="17" y="5" width="3" height="14" rx="1" fill={color} /></svg>
)
export const MicIcon = ({ size = 30, color = '#FFFFFF' }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill={color} /><path d="M5 11 A7 7 0 0 0 19 11 M12 18 V21.5" stroke={color} strokeWidth="2.4" fill="none" strokeLinecap="round" /></svg>
)
export const StopIcon = ({ size = 26, color = '#FFFFFF' }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="3" fill={color} /></svg>
)
export const SpeakerIcon = ({ size = 18, color = '#2B8ED4' }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9 H8 L13 5 V19 L8 15 H4 Z" fill={color} /><path d="M16 9 Q18.5 12 16 15 M18.5 6.5 Q23 12 18.5 17.5" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
)
export const StarIcon = ({ size = 22, color = '#FFFFFF' }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 L14.6 8.6 L21.5 9 L16.2 13.4 L18 20.3 L12 16.5 L6 20.3 L7.8 13.4 L2.5 9 L9.4 8.6 Z" fill={color} /></svg>
)
export const CheckIcon = ({ size = 16, color = '#FFFFFF' }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12 L10 17 L19 7" stroke={color} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
)
export const CloseIcon = ({ size = 20, color = '#B5B5C3' }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 L18 18 M18 6 L6 18" stroke={color} strokeWidth="3" strokeLinecap="round" /></svg>
)
export const ArrowIcon = ({ size = 18, color = '#2B8ED4' }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 H19 M13 6 L19 12 L13 18" stroke={color} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
)
export const BulbIcon = ({ size = 18, color = '#FFFFFF' }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 A6.5 6.5 0 0 1 16 14 V16 H8 V14 A6.5 6.5 0 0 1 12 2.5 Z" fill={color} /><rect x="8.5" y="17.5" width="7" height="2.5" rx="1.2" fill={color} /><rect x="10" y="21" width="4" height="1.8" rx=".9" fill={color} /></svg>
)
export const FlameIcon = ({ size = 18 }: P) => (
  <svg width={size * 0.8} height={size} viewBox="0 0 16 20" aria-hidden="true"><path d="M8 1 C10 6 15 8 15 13 A7 7 0 0 1 1 13 C1 9 4 8 5 4 C6 7 7 7 8 1 Z" fill="#FF9F43" /><path d="M8 9 C9 12 12 13 11 16 A3.5 3.5 0 0 1 5 16 C4 13 7 12 8 9 Z" fill="#FFC93C" /></svg>
)
export const GemIcon = ({ size = 16 }: P) => (
  <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 L15 6 L8 15 L1 6 Z" fill="#4FB3F6" /><path d="M1 6 H15 L8 15 Z" fill="#2B8ED4" /></svg>
)
export const TrophyIcon = ({ size = 64 }: P) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><path d="M18 8 H46 V24 A14 14 0 0 1 18 24 Z" fill="#FFC93C" /><path d="M18 12 H9 A9 9 0 0 0 18 28 M46 12 H55 A9 9 0 0 1 46 28" stroke="#E8A21C" strokeWidth="4" fill="none" /><rect x="28" y="38" width="8" height="10" fill="#E8A21C" /><rect x="18" y="48" width="28" height="8" rx="3" fill="#3DBE6B" /></svg>
)

// Tab bar icons: coloured when active, grey when not.
export const TabFeed = ({ on }: { on: boolean }) => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="2" y="2" width="22" height="22" rx="7" fill={on ? '#3DBE6B' : '#C7C7D1'} /><path d="M10 8 L18 13 L10 18 Z" fill="#FFFFFF" /></svg>
)
export const TabBook = ({ on }: { on: boolean }) => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="4" y="2" width="18" height="22" rx="4" fill={on ? '#FFC93C' : '#C7C7D1'} /><rect x="8" y="7" width="10" height="2.5" rx="1" fill="#FFFFFF" /><rect x="8" y="12" width="7" height="2.5" rx="1" fill="#FFFFFF" /></svg>
)
export const TabCards = ({ on }: { on: boolean }) => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="8" y="2" width="15" height="19" rx="4" fill={on ? '#C9B6F7' : '#DDDDE4'} transform="rotate(8 15 11)" /><rect x="3" y="5" width="15" height="19" rx="4" fill={on ? '#9B7BEA' : '#C7C7D1'} /><path d="M10.5 10 V19 M6 14.5 H15" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" /></svg>
)
export const TabReview = ({ on }: { on: boolean }) => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11" fill={on ? '#FF6B6B' : '#C7C7D1'} /><path d="M8 13 A5 5 0 0 1 17 10 M18 13 A5 5 0 0 1 9 16" stroke="#FFFFFF" strokeWidth="2" fill="none" strokeLinecap="round" /><path d="M17 6.5 V10 H13.5 M9 19.5 V16 H12.5" stroke="#FFFFFF" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
)
export const TabMe = ({ on }: { on: boolean }) => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11" fill={on ? '#4FB3F6' : '#C7C7D1'} /><circle cx="13" cy="10" r="4" fill="#FFFFFF" /><path d="M6 20 C8 15 18 15 20 20" fill="#FFFFFF" /></svg>
)
export const BoltIcon = ({ size = 16 }: P) => (
  <svg width={size * 0.75} height={size} viewBox="0 0 12 16" aria-hidden="true"><path d="M7 0 L0 9 H5 L4 16 L12 6 H7 Z" fill="#FFC93C" stroke="#E8A21C" strokeWidth="1" strokeLinejoin="round" /></svg>
)
export const SoundIcon = ({ size = 22, on = true }: P & { on?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 9 H7 L12 4 V20 L7 15 H3 Z" fill="#B5B5C3" />
    {on
      ? <path d="M16 8 A5 5 0 0 1 16 16 M18.5 5 A9 9 0 0 1 18.5 19" stroke="#B5B5C3" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      : <path d="M16 9 L22 15 M22 9 L16 15" stroke="#B5B5C3" strokeWidth="2.4" strokeLinecap="round" />}
  </svg>
)
export const LockIcon = ({ size = 26 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3" fill="#AFAFBD" /><path d="M8 10 V7 A4 4 0 0 1 16 7 V10" stroke="#AFAFBD" strokeWidth="3" fill="none" /></svg>
)
