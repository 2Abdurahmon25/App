import "./Button.css"
export default function Button({
  children,
  variant = "primary",
  style = {},
  ...props
}) {
  return (
    <button
      className={`btn btn-${variant}`}
      style={style}
      {...props}
    >
      {children}
    </button>
  );
}