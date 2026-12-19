import { Loader2 } from 'lucide-react';

interface GoogleSignInButtonProps {
  loading?: boolean;
  label?: string;
  onClick: () => void;
  className?: string;
}

export function GoogleSignInButton({
  loading = false,
  label = 'Connect to Google',
  onClick,
  className = '',
}: GoogleSignInButtonProps) {
  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2.5 rounded-lg border border-[#d4d8de] bg-white px-4 py-2.5 text-sm font-medium text-[#111318] transition-colors hover:bg-[#f6f7f8] hover:border-[#b8c0cc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer ${className}`}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin text-[#5a6270]" />
      ) : (
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46c-.28 1.5-1.12 2.77-2.39 3.62v3.01h3.87c2.26-2.09 3.58-5.16 3.58-8.84z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.87-3.01c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.11A12 12 0 0 0 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.27 14.28A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.28V6.61H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4-3.11z"
          />
          <path
            fill="#EA4335"
            d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4 3.11C6.22 6.87 8.87 4.76 12 4.76z"
          />
        </svg>
      )}
      <span>{label}</span>
    </button>
  );
}
