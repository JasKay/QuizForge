import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Trivia Clan — Learn. Practice. Compete.",
    short_name: "Trivia Clan",
    description: "Learn, remember, practice and compete with Trivia Clan.",
    id: "/",
    scope: "/",
    orientation: "any",
    categories: ["education", "games"],
    start_url: "/",
    display: "standalone",
    background_color: "#f7f6f0",
    theme_color: "#f7f6f0",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
