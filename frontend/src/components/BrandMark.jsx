export default function BrandMark({ size = 26 }) {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" width={size} height={size}>
        <path
          d="M16 3c5 6 8 10 8 14a8 8 0 0 1-16 0c0-4 3-8 8-14Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M12 18a4 4 0 0 0 4 4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
