import React from "react";

interface SkeletonProps {
  rows?: number;
}

export const SkeletonList: React.FC<SkeletonProps> = ({ rows = 3 }) => {
  return (
    <div className="flex flex-col gap-2 px-1 py-1" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-8 rounded-lg bg-hover/70 animate-pulse"
          style={{ width: `${85 - i * 10}%` }}
        />
      ))}
    </div>
  );
};
