import logo from './logo.jpg';

// The FITPILOT logo, exactly as supplied (assets/logo-source.jpg), only resized. Its black background is blended
// into the dark page by the browser, so the artwork itself is not edited.
export function Logo({ size = 44 }: { size?: number }) {
  return <img className="logo" src={logo} alt="FITPILOT" width={size} height={size} style={{ width: size, height: size }} />;
}

export function Brand() {
  return (
    <div className="brand">
      <Logo size={44} />
      <span>FIT<em>PILOT</em></span>
    </div>
  );
}
