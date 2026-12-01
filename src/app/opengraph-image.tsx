import { ImageResponse } from "next/og";

export const alt = "Zirah Academy";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social share image, generated once at build time from the brand colours. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#171b29",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, background: "#d80018" }} />
          <div style={{ fontSize: 34, letterSpacing: 6, textTransform: "uppercase", color: "#b9bfcf" }}>
            Zirah Academy
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 76, lineHeight: 1.05, fontWeight: 700, maxWidth: 900 }}>
            Cybersecurity education built on discovery, mastery and community.
          </div>
          <div style={{ fontSize: 32, color: "#8a92a6" }}>National and International Division · Mentor-led programs</div>
        </div>
        <div style={{ height: 8, width: 180, background: "#d80018" }} />
      </div>
    ),
    size,
  );
}
