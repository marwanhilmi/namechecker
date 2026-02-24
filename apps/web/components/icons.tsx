export function PluginIcon({ src, className }: { src: string; className?: string }) {
  const dataUri = `data:image/svg+xml,${encodeURIComponent(src)}`
  return (
    <span
      role="img"
      className={className}
      style={{
        display: "inline-block",
        backgroundColor: "currentColor",
        maskImage: `url("${dataUri}")`,
        maskSize: "contain",
        maskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskImage: `url("${dataUri}")`,
        WebkitMaskSize: "contain",
        WebkitMaskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
      }}
    />
  )
}
