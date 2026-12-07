import BrandMark from "./BrandMark.jsx";

export default function BootScreen({ label = "Loading…" }) {
  return (
    <div className="auth-screen">
      <div className="boot-panel" role="status">
        <BrandMark size={30} />
        <strong>Aqua Audit</strong>
        <span>{label}</span>
        <i className="boot-bar" aria-hidden="true" />
      </div>
    </div>
  );
}
