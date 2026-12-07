export default function manifest() {
  return {
    name: "First Team Parents",
    short_name: "FTP",
    description:
      "A practical guide to travel and club sports, written for parents.",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F7F9",
    theme_color: "#0043B0",
    icons: [
      {
        src: "/brand/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
