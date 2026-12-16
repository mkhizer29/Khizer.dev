import { ImageResponse } from "next/og";

// Browser-tab icon: the "MK" monogram from the navbar.
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 14,
          background: "linear-gradient(135deg, #0b2a33, #1c1636)",
          border: "2px solid rgba(0,229,255,0.45)",
          color: "#00e5ff",
          fontSize: 30,
          fontWeight: 800,
          letterSpacing: -1,
        }}
      >
        MK
      </div>
    ),
    size
  );
}
