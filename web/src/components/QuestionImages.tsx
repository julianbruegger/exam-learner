type Props = {
  images?: string[]
}

/** Renders exhibit / HOTSPOT / drag-and-drop images scraped from the question. */
export default function QuestionImages({ images }: Props) {
  if (!images || images.length === 0) return null
  return (
    <div className="space-y-3">
      {images.map((src) => (
        <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="block">
          <img
            src={src}
            alt="Question exhibit"
            loading="lazy"
            className="max-w-full h-auto rounded-lg border border-gray-200 bg-white"
          />
        </a>
      ))}
    </div>
  )
}
