import type { MetadataRoute } from "next";

// Dark splash/background so the installed-app launch screen matches the
// site theme instead of a plain white logo screen on slow mobile data.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Facebook Cricket League (FCL)",
    short_name: "FCL",
    description: "Official digital platform of Facebook Cricket League (FCL).",
    start_url: "/",
    display: "standalone",
    background_color: "#070c17",
    theme_color: "#070c17",
    icons: [
      {
        src: "/fcl-logo.png",
        sizes: "1280x1280",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
