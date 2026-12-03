import type { MetadataRoute } from "next";

/** Installable-app metadata: name, colours and icons already used by the site. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ZIRAH Academy",
    short_name: "ZIRAH",
    description: "Cybersecurity programmes, mentor-led labs and verifiable certificates.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0b1410",
    icons: [
      { src: "/brand/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { src: "/brand/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
