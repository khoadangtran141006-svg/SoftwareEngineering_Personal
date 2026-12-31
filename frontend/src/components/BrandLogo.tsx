import Image from "next/image";

export default function BrandLogo({ size }: { size: number }) {
  return <Image src="/icons/bi-kaffee.svg" alt="" width={size} height={size} unoptimized className="shrink-0" />;
}
