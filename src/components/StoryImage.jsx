import { useEffect, useRef, useState } from 'react'

export default function StoryImage({ image, layout = 'right', onLoad }) {
  const [open, setOpen] = useState(false)
  const dialog = useRef(null)

  useEffect(() => {
    if (open) dialog.current?.showModal()
  }, [open])

  return (
    <figure className={`story-illustration story-illustration-${layout}`} data-no-turn>
      <button type="button" className="story-image-button" aria-label={`Роздивитися: ${image.alt}`} onClick={() => setOpen(true)}>
        <img src={image.src} alt={image.alt} width="1056" height="704" decoding="async" onLoad={onLoad} />
      </button>
      <figcaption>{image.alt}</figcaption>
      {/* клік будь-де поза картинкою закриває; Esc теж */}
      <dialog
        ref={dialog}
        className="scene-lightbox"
        aria-label="Ілюстрація"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (!event.target.closest('img, p')) dialog.current?.close()
        }}
      >
        {open && (
          <div className="scene-lightbox-body">
            <button type="button" className="scene-lightbox-close" aria-label="Закрити" autoFocus onClick={() => dialog.current?.close()}>
              ✕
            </button>
            <img src={image.src} alt={image.alt} width="1056" height="704" />
            <p>{image.alt}</p>
          </div>
        )}
      </dialog>
    </figure>
  )
}
