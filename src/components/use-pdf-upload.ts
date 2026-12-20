import {
  useCallback,
  useLayoutEffect,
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
  const actionButtonRef = useRef<HTMLButtonElement>(null)
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null)
  const progressHadFocus = useRef(false)
  // Count nested drag events to keep the highlight as the pointer crosses children.
  const dragDepth = useRef(0)
  const [dragActive, setDragActive] = useState(false)
  const [pageIndex, setPageIndex] = useState(0)
  const { state, start, cancel, retry, reset } = usePdfProcessing()
  const focusUploadArea = useCallback(() => uploadAreaRef.current?.focus(), [])

  // Capture focus before the progress panel disappears.
  const progressRef = useCallback((section: HTMLElement | null) => {
    if (!section) return
    return () => {
      progressHadFocus.current = section.contains(document.activeElement)
    }
  }, [])

  useLayoutEffect(() => {
    if (!progressHadFocus.current) return
    progressHadFocus.current = false
    // Restore focus only if the browser dropped it when the panel went away.
    if (document.activeElement !== document.body) return

    const target =
      resultsHeadingRef.current ??
      actionButtonRef.current ??
      uploadAreaRef.current
    target?.focus()
  }, [state.status])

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
    setPageIndex(0)
    start(file)
  }

  function selectPage(index: number) {
    if (index === pageIndex) return
    setPageIndex(index)
    const heading = resultsHeadingRef.current
    const workspace = heading?.closest('main')
    const focusedNavigation = document.activeElement?.closest('nav')
    if (
      heading &&
      workspace &&
      // Scrolling to the heading can push the focused pagination control out of view.
      !heading.closest('section')?.contains(focusedNavigation ?? null) &&
      heading.getBoundingClientRect().top <
        workspace.getBoundingClientRect().top
    ) {
      heading.scrollIntoView({ block: 'start' })
    }
  }

  function openPicker() {
    inputRef.current?.click()
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    chooseFile(event.currentTarget.files?.[0])
    // Clearing the input lets selecting the same file fire another change event.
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
    setPageIndex(0)
    reset()
    if (inputRef.current) inputRef.current.value = ''
  }

  function handleCancel() {
    focusUploadArea()
    cancel()
  }

  function handleRetry() {
    focusUploadArea()
    setPageIndex(0)
    retry()
  }

  return {
    state,
    dragActive,
    pageIndex,
    selectPage,
    inputRef,
    uploadAreaRef,
    actionButtonRef,
    resultsHeadingRef,
    progressRef,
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
