// Projekto logotipas - savas SVG (vektorinė grafika): televizorius su žvaigždute.
// Vektorinis vaizdas lieka ryškus bet kokiu dydžiu ir ekrano raiška.
export default function Logo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="6" width="28" height="20" rx="5" fill="#3b5bdb" />
      <path d="M11 2.5 16 6l5-3.5" fill="none" stroke="#3b5bdb" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m16 10.2 1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#fcc419" />
    </svg>
  );
}
