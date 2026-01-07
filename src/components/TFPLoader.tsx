'use client';

export interface TFPLoaderProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  message?: string;
  variant?: 'rotate' | 'pulse' | 'bounce';
}

const SIZES = {
  sm: 40,
  md: 80,
  lg: 120,
  xl: 160,
};

export function TFPLoader({
  size = 'md',
  message,
  variant = 'rotate',
}: TFPLoaderProps) {
  const pixelSize = SIZES[size];
  const messageSize = size === 'sm' ? 'text-xs' : size === 'md' ? 'text-sm' : 'text-base';

  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div
        className="relative"
        style={{
          width: pixelSize,
          height: pixelSize,
        }}
      >
        {/* Logo with animation */}
        <img
          src="/tfp-logo.png"
          alt="Loading"
          className={`w-full h-full object-contain ${
            variant === 'rotate' ? 'tfp-rotate' :
            variant === 'pulse' ? 'tfp-pulse' :
            'tfp-bounce'
          }`}
          style={{
            filter: 'drop-shadow(0 4px 6px rgba(0, 0, 0, 0.1))',
          }}
        />
      </div>

      {message && (
        <p className={`${messageSize} text-gray-600 animate-pulse`}>{message}</p>
      )}

      {/* CSS Animations */}
      <style jsx global>{`
        .tfp-rotate {
          animation: tfpRotate3d 2.5s ease-in-out infinite;
        }

        .tfp-pulse {
          animation: tfpPulse 1.5s ease-in-out infinite;
        }

        .tfp-bounce {
          animation: tfpBounce 1s ease-in-out infinite;
        }

        @keyframes tfpRotate3d {
          0% {
            transform: perspective(500px) rotateY(0deg);
          }
          100% {
            transform: perspective(500px) rotateY(360deg);
          }
        }

        @keyframes tfpPulse {
          0%, 100% {
            transform: scale(1);
            opacity: 1;
          }
          50% {
            transform: scale(1.08);
            opacity: 0.7;
          }
        }

        @keyframes tfpBounce {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-10px);
          }
        }
      `}</style>
    </div>
  );
}

// Full-screen loading overlay
export function TFPLoadingOverlay({
  message = 'Loading...',
  variant = 'rotate',
}: {
  message?: string;
  variant?: TFPLoaderProps['variant'];
}) {
  return (
    <div className="fixed inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-50">
      <TFPLoader size="lg" message={message} variant={variant} />
    </div>
  );
}

// Card-style loader for inline use
export function TFPLoadingCard({
  message = 'Loading...',
  variant = 'rotate',
  className = '',
}: {
  message?: string;
  variant?: TFPLoaderProps['variant'];
  className?: string;
}) {
  return (
    <div className={`bg-white rounded-lg shadow-lg p-8 flex flex-col items-center justify-center ${className}`}>
      <TFPLoader size="lg" message={message} variant={variant} />
    </div>
  );
}

export default TFPLoader;
