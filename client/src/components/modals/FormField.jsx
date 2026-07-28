export default function FormField({ label, error, warning, children }) {
  return (
    <label className="form-field">
      <span className="form-field__label">{label}</span>
      {children}
      {error && <span className="form-field__message form-field__message--error">{error}</span>}
      {!error && warning && <span className="form-field__message form-field__message--warning">{warning}</span>}
    </label>
  );
}
