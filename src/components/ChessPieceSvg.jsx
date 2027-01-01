import { useId } from "react";

/**
 * Custom Staunton-inspired scalable vector chess pieces.
 * Uses crisp vector geometry with subtle studio shading and high contrast
 * against both light and dark tournament squares.
 */
export default function ChessPieceSvg({ piece, className = "" }) {
  const uid = useId().replace(/:/g, "");
  if (!piece || !piece.type) return null;

  const isWhite = piece.color === "w";
  const gradId = `cp-${uid}-${isWhite ? "w" : "b"}`;
  const stroke = isWhite ? "#1c231e" : "#0b0f0c";
  const detailStroke = isWhite ? "#2d3830" : "#cdd6cf";
  const accentFill = isWhite ? "#dcd7c9" : "#3a453d";

  return (
    <svg
      viewBox="0 0 45 45"
      className={`chess-piece-svg is-${isWhite ? "white" : "black"}${className ? ` ${className}` : ""}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {isWhite ? (
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fffdf7" />
            <stop offset="55%" stopColor="#f2ede0" />
            <stop offset="100%" stopColor="#d8d1be" />
          </linearGradient>
        ) : (
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#465249" />
            <stop offset="48%" stopColor="#262e29" />
            <stop offset="100%" stopColor="#121714" />
          </linearGradient>
        )}
      </defs>

      {piece.type === "p" && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M22.5 8.5c-2.6 0-4.7 2.1-4.7 4.7 0 1.4.6 2.7 1.6 3.5-2.6 1.1-4.3 3.4-4.3 6 0 2.1 1.1 4 2.8 5.2-3.3 1.4-6.4 4.8-7.4 10.6h24c-1-5.8-4.1-9.2-7.4-10.6 1.7-1.2 2.8-3.1 2.8-5.2 0-2.6-1.7-4.9-4.3-6 1-.8 1.6-2.1 1.6-3.5 0-2.6-2.1-4.7-4.7-4.7z"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <rect x="9.5" y="36.5" width="26" height="3.2" rx="1.5" fill={`url(#${gradId})`} stroke={stroke} strokeWidth="1.5" />
          <path d="M16.5 23.2c1.9.8 4.1 1.1 6 1.1s4.1-.3 6-1.1" fill="none" stroke={detailStroke} strokeWidth="1.2" opacity="0.65" />
          <path d="M14.2 33.4c2.4-.9 5.3-1.3 8.3-1.3s5.9.4 8.3 1.3" fill="none" stroke={detailStroke} strokeWidth="1.2" opacity="0.55" />
        </g>
      )}

      {piece.type === "r" && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M11 8.5h4.2v3.6h4.9V8.5h4.8v3.6h4.9V8.5H34v6.8l-3.2 2.9H14.2L11 15.3V8.5z"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <path
            d="M14.2 18.2h16.6v11.6l2.4 3.2H11.8l2.4-3.2V18.2z"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <path
            d="M9.5 33h26v3.3H9.5zM8 36.3h29v3.4H8z"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <path d="M12.2 15.1h20.6M14.2 29.8h16.6" fill="none" stroke={detailStroke} strokeWidth="1.2" opacity="0.6" />
          <rect x="19.5" y="21.5" width="6" height="4.5" rx="1" fill={accentFill} stroke={detailStroke} strokeWidth="1" opacity="0.55" />
        </g>
      )}

      {piece.type === "n" && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M20.5 9.2c-1.8-.4-2.8-1.9-2.8-1.9l-.6 2.8c-2.6 1-4.8 3.2-6 5.9l-2.6 5.3c-.7 1.4-.1 3.1 1.2 3.8 1 .5 2.2.4 3.1-.3l3.2-2.4c.5 1.3-.2 2.9-1.4 3.8l-2.7 2.2c-1.8 1.5-2.9 3.6-2.9 5.9h24.5c.3-4.6-.2-9.5-1.6-13.5-1.5-4.3-4.4-8.3-9.2-10.3-.7-.3-1.4-.9-2.2-1.3z"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <rect x="8.5" y="34.3" width="28" height="2.9" rx="1.2" fill={`url(#${gradId})`} stroke={stroke} strokeWidth="1.5" />
          <rect x="7.5" y="37.2" width="30" height="2.8" rx="1.3" fill={`url(#${gradId})`} stroke={stroke} strokeWidth="1.5" />
          <path
            d="M22.5 10.6c4.2 1.8 7.5 6.3 8.8 12.1.7 3.2.8 6.4.6 9.3"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.4"
            opacity="0.55"
          />
          <path d="M13.5 22.8c1.1-.6 2.3-.9 3.5-.8" fill="none" stroke={detailStroke} strokeWidth="1.2" opacity="0.6" />
          <circle cx="15.8" cy="15.2" r="1.35" fill={detailStroke} stroke="none" />
          <circle cx="10.4" cy="22.1" r="0.85" fill={detailStroke} stroke="none" opacity="0.7" />
        </g>
      )}

      {piece.type === "b" && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <circle cx="22.5" cy="7.6" r="2.4" fill={`url(#${gradId})`} stroke={stroke} strokeWidth="1.5" />
          <path
            d="M22.5 10.2c-5.4 3.4-8.6 8.6-8.6 13.7 0 3.7 1.8 6.4 4.3 7.6H26.8c2.5-1.2 4.3-3.9 4.3-7.6 0-5.1-3.2-10.3-8.6-13.7z"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <path d="M15.8 31.5h13.4l2.2 3.1H13.6l2.2-3.1z" fill={`url(#${gradId})`} stroke={stroke} strokeWidth="1.6" />
          <path
            d="M8.5 38.4c2.4-1.5 5.4-2.1 8.5-1.5 2 .4 3.8 1.2 5.5 2.1 1.7-.9 3.5-1.7 5.5-2.1 3.1-.6 6.1 0 8.5 1.5l1.3-2.1c-2.8-1.6-6.2-2.2-9.6-1.5-2.1.4-4 1.1-5.7 2.1-1.7-1-3.6-1.7-5.7-2.1-3.4-.7-6.8-.1-9.6 1.5l1.3 2.1z"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="1.5"
          />
          <path d="M22.5 16.5v6.2M19.4 19.6h6.2" fill="none" stroke={detailStroke} strokeWidth="1.6" />
          <path d="M17.2 27.6c1.6.7 3.4 1 5.3 1s3.7-.3 5.3-1" fill="none" stroke={detailStroke} strokeWidth="1.2" opacity="0.6" />
        </g>
      )}

      {piece.type === "q" && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M9.5 26.8L6.2 14.2l7.6 7.4 3.6-10.2 5.1 9.4 5.1-9.4 3.6 10.2 7.6-7.4-3.3 12.6z"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <circle cx="5.8" cy="12.2" r="2.2" fill={`url(#${gradId})`} stroke={stroke} strokeWidth="1.5" />
          <circle cx="17.2" cy="9.4" r="2.2" fill={`url(#${gradId})`} stroke={stroke} strokeWidth="1.5" />
          <circle cx="22.5" cy="7.6" r="2.4" fill={`url(#${gradId})`} stroke={stroke} strokeWidth="1.5" />
          <circle cx="27.8" cy="9.4" r="2.2" fill={`url(#${gradId})`} stroke={stroke} strokeWidth="1.5" />
          <circle cx="39.2" cy="12.2" r="2.2" fill={`url(#${gradId})`} stroke={stroke} strokeWidth="1.5" />
          <path
            d="M9.5 26.8c4.2-1.4 8.6-2 13-2s8.8.6 13 2l-1.5 5.4c-3.8-1.2-7.6-1.7-11.5-1.7s-7.7.5-11.5 1.7l-1.5-5.4z"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <path
            d="M11 32.2h23l1.8 4.4H9.2l1.8-4.4zM8.5 36.6h28v3.1h-28z"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <path d="M12.2 29.2c3.3-.9 6.8-1.3 10.3-1.3s7 .4 10.3 1.3" fill="none" stroke={detailStroke} strokeWidth="1.2" opacity="0.6" />
          <circle cx="22.5" cy="24.2" r="1.4" fill={detailStroke} stroke="none" opacity="0.65" />
        </g>
      )}

      {piece.type === "k" && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M22.5 12.2V5.4M19.2 8.2h6.6" fill="none" stroke={stroke} strokeWidth="2.4" />
          <path d="M22.5 12.2V5.4M19.2 8.2h6.6" fill="none" stroke={isWhite ? "#f4efe2" : "#3a453d"} strokeWidth="1.1" />
          <path
            d="M22.5 12.6c-2.3 0-4.1 1.6-4.1 3.7 0 1.9 1.2 4.3 2.5 6.4 1.3 2.1 1.6 4.4 1.6 6.2 0-1.8.3-4.1 1.6-6.2 1.3-2.1 2.5-4.5 2.5-6.4 0-2.1-1.8-3.7-4.1-3.7z"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="1.5"
          />
          <path
            d="M11.6 32.8c-2.2-1.8-4.5-4.7-4.5-8.4 0-4.5 3.6-7.6 8.2-7.6 3.5 0 6.1 1.9 7.2 4.9 1.1-3 3.7-4.9 7.2-4.9 4.6 0 8.2 3.1 8.2 7.6 0 3.7-2.3 6.6-4.5 8.4z"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <path
            d="M11 32.4h23v4.2H11zM9.2 36.6h26.6v3.1H9.2z"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <path
            d="M11.6 30.2c3.5-1.3 7.2-1.9 10.9-1.9s7.4.6 10.9 1.9M11.6 34.4h21.8"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
            opacity="0.6"
          />
          <path
            d="M22.5 21.7v7.5"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
            opacity="0.55"
          />
        </g>
      )}
    </svg>
  );
}
