import {
  useCallback,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react'
import { usePdfProcessing } from './use-pdf-processing'

export function usePdfUpload() {
  const inputRef = useRef<HTMLInputElement>(null)
  const uploadAreaRef = useRef<HTMLDivElement>(null)
  const dragDepth = useRef(0)
  const [dragActive, setDragActive] = useState(false)
  const { state, start, cancel, retry, reset } = usePdfProcessing()
  const focusUploadArea = useCallback(() => uploadAreaRef.current?.focus(), [])

  function restoreUploadFocus() {
    const uploadArea = uploadAreaRef.current
    const focusedElement = document.activeElement
    if (
      focusedElement === document.body ||
      focusedElement === inputRef.current ||
      uploadArea?.contains(focusedElement)
    ) {
      uploadArea?.focus()
    }
  }

  function chooseFile(file?: File) {
    if (!file) return
    restoreUploadFocus()
    start(file)
  }

  function openPicker() {
    inputRef.current?.click()
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    chooseFile(event.currentTarget.files?.[0])
    event.currentTarget.value = ''
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openPicker()
    }
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current += 1
    setDragActive(true)
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDragActive(false)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepth.current = 0
    setDragActive(false)
    chooseFile(event.dataTransfer.files[0])
  }

  function handleRemove() {
    restoreUploadFocus()
    reset()
    if (inputRef.current) inputRef.current.value = ''
  }

  function handleCancel() {
    focusUploadArea()
    cancel()
  }

  function handleRetry() {
    focusUploadArea()
    retry()
  }

  return {
    state,
    dragActive,
    inputRef,
    uploadAreaRef,
    focusUploadArea,
    openPicker,
    handleInputChange,
    handleKeyDown,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleRemove,
    handleCancel,
    handleRetry,
  }
}
