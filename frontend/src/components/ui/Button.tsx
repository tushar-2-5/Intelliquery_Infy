import React from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "ghost" | "surface" | "danger";
  size?: "sm" | "md";
}

export const Button: React.FC<ButtonProps> = ({
  variant = "surface",
  size = "md",
  className = "",
  children,
  ...props
}) => {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 disabled:cursor-not-allowed";
  const variants: Record<string, string> = {
    primary: "bg-accent text-white hover:opacity-90",
    ghost: "bg-transparent text-txt hover:bg-hover",
    surface: "bg-surface text-txt border border-border hover:bg-hover",
    danger: "bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25",
  };
  const sizes: Record<string, string> = {
    sm: "px-2.5 py-1.5 text-xs",
    md: "px-3.5 py-2 text-sm",
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};
