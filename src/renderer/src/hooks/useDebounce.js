import { useEffect, useRef } from 'react'

export function useDebounce(value, delay, callback) {
  const timer = useRef(null)
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => callback(value), delay)
    return () => clearTimeout(timer.current)
  }, [value, delay])
}
