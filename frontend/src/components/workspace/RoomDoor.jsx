// A small illustration, matching the linework of the apartment on the login screen.
export default function RoomDoor({ status }) {
  const colors = { OCCUPIED: '#a9c8f7', AVAILABLE: '#c4dbaa', MAINTENANCE: '#f9dc79' };
  return (
    <svg className="room-door" viewBox="0 0 128 116" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d="M10 108h108" />
      <path fill="#fff9e9" d="M32 108V44a33 33 0 0 1 66 0v64z" />
      <path fill={colors[status]} d="M39 108V44a26 26 0 0 1 52 0v64z" />
      <path fill="#fff8e4" d="M47 48v-4a18 18 0 0 1 36 0v4z" />
      <path d="M65 26v22m-13-15 13 15 13-15M47 78h36v22H47z" />
      <circle cx="80" cy="63" r="3" fill="currentColor" />
      {status === 'AVAILABLE' ? <path fill="#3e4640" d="M39 108V43q0-12 8-18v83z" /> : null}
      <path fill="#a5bf85" d="M25 92C-6 69 7 59 20 73c-11-40 20-40 10 2 22-27 21 5-5 17z" />
      <path d="M25 63v26m-10-12 10 11 11-11" strokeWidth="1.7" />
      <path fill="#ff9e7d" d="M12 87h27l-4 21H16z" />
      <path fill="#fff8df" d="M103 54h10v16h-10z" /><path d="M108 60v2" />
    </svg>
  );
}
