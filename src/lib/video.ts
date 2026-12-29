/** Set to /videos/bienvenue.mp4 after placing the real file in public/videos,
 * or set VITE_WELCOME_VIDEO_URL to your HTTPS video URL. */
export const welcomeVideo: { url: string; title: string } = {
  url: import.meta.env["VITE_WELCOME_VIDEO_URL"] || "",
  title: "Bien démarrer avec PredictorWin",
};
