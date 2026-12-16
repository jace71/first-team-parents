import Image from "next/image";

// Pre-sized AVIF with a WebP fallback. The files are already the size the
// header and footer display at 2x, so the image optimizer is not in the path.
export default function BrandLogo({
  webp,
  avif,
  alt,
  width,
  height,
  loading,
}) {
  return (
    <picture>
      <source srcSet={avif} type="image/avif" />
      <Image
        src={webp}
        alt={alt}
        width={width}
        height={height}
        unoptimized
        loading={loading}
        style={{ height: "auto" }}
      />
    </picture>
  );
}
