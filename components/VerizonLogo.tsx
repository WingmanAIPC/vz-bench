import Image from "next/image";

export default function VerizonLogo({
  size = "sm",
  className = "",
}: {
  size?: "sm" | "lg";
  className?: string;
}) {
  return (
    <Image
      src="/verizon-logo.png"
      alt="Verizon"
      width={56}
      height={56}
      className={`shrink-0 ${size === "sm" ? "h-6 w-auto" : "h-14 w-auto"} ${className}`}
      priority={size === "lg"}
    />
  );
}
