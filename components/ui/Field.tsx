import { useId } from "react"

interface FieldProps {
  label: string
  error?: string
  hint?: string
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string; className: string }) => React.ReactNode
  className?: string
}

/** Envuelve un control con etiqueta, ayuda y mensaje de error accesibles. */
export default function Field({ label, error, hint, children, className = "" }: FieldProps) {
  const id = useId()
  const messageId = `${id}-msg`
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {children({
        id,
        "aria-invalid": !!error,
        "aria-describedby": error || hint ? messageId : undefined,
        className: `input ${error ? "input-error" : ""}`,
      })}
      {error ? (
        <p id={messageId} className="field-error">{error}</p>
      ) : hint ? (
        <p id={messageId} className="mt-1 text-xs text-fg-subtle">{hint}</p>
      ) : null}
    </div>
  )
}
