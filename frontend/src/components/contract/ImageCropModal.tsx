import { useEffect, useRef, useState } from 'react'
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'

type ImageCropModalProps = {
  open: boolean
  imageFile: File | null
  onClose: () => void
  onCropComplete: (croppedImageBlob: Blob) => void
}

function toPixelCrop(canvas: HTMLCanvasElement, crop: PixelCrop, image: HTMLImageElement): void {
  const scaleX = image.naturalWidth / image.width
  const scaleY = image.naturalHeight / image.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = crop.width * scaleX
  const h = crop.height * scaleY
  canvas.width = Math.floor(w)
  canvas.height = Math.floor(h)
  ctx.drawImage(
    image,
    crop.x * scaleX,
    crop.y * scaleY,
    w,
    h,
    0,
    0,
    w,
    h
  )
}

export function ImageCropModal({ open, imageFile, onClose, onCropComplete }: ImageCropModalProps) {
  const [crop, setCrop] = useState<Crop>()
  const [completedCrop, setCompletedCrop] = useState<PixelCrop | null>(null)
  const [imgSrc, setImgSrc] = useState<string | null>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    if (!imageFile) {
      setImgSrc(null)
      return
    }
    const url = URL.createObjectURL(imageFile)
    setImgSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [imageFile])

  const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { width, height } = e.currentTarget
    const c = centerCrop(
      makeAspectCrop({ unit: '%', width: 90 }, 1, width, height),
      width,
      height
    )
    setCrop(c)
  }

  const getCroppedImg = () => {
    if (!completedCrop?.width || !completedCrop?.height || !imgRef.current) return
    const canvas = document.createElement('canvas')
    toPixelCrop(canvas, completedCrop, imgRef.current)
    canvas.toBlob(
      (blob) => {
        if (blob) onCropComplete(blob)
      },
      'image/jpeg',
      0.92
    )
  }

  return (
    <Modal open={open} onClose={onClose} title="برش تصویر" size="lg">
      <div className="space-y-4" dir="rtl">
        {imgSrc ? (
          <ReactCrop
            crop={crop}
            onChange={(pixelCrop) => setCrop(pixelCrop)}
            onComplete={(pixelCrop) => setCompletedCrop(pixelCrop)}
            aspect={1}
          >
            <img ref={imgRef} alt="برای برش" className="max-h-[min(70vh,480px)] w-auto max-w-full" src={imgSrc} onLoad={onImageLoad} />
          </ReactCrop>
        ) : null}
        <div className="flex gap-3">
          <Button type="button" onClick={onClose} variant="outline" fullWidth>
            انصراف
          </Button>
          <Button type="button" onClick={getCroppedImg} fullWidth disabled={!completedCrop?.width}>
            تأیید برش
          </Button>
        </div>
      </div>
    </Modal>
  )
}
