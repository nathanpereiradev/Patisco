import { useEffect, useState } from 'react'

/** Hora atual, renovada a cada meio minuto: o prazo mínimo anda enquanto o formulário está aberto. */
export function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date())
    }, 30_000)
    return () => {
      clearInterval(timer)
    }
  }, [])
  return now
}
