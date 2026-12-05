import logo from './logo.png';

// The FITPILOT mark: a red arrow forming an F. Transparent PNG made from assets/logo-source.jpg.
export function Logo({ size = 30 }: { size?: number }) {
  return <img className="logo" src={logo} alt="FITPILOT" height={size} style={{ height: size, width: 'auto' }} />;
}

export function Brand() {
  return (
    <div className="brand">
      <Logo size={30} />
      <span>FIT<em>PILOT</em></span>
    </div>
  );
}
