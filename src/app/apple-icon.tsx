import { ImageResponse } from "next/og";

// Home-screen icon on iPhone / iPad (they add their own rounded corners).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #0b2a33, #1c1636)",
          color: "#00e5ff",
          fontSize: 84,
          fontWeight: 800,
          letterSpacing: -3,
        }}
      >
        MK
      </div>
    ),
    size
  );
}
