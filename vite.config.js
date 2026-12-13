import tailwindcss from "@tailwindcss/vite";
export default {
  base: "./",
  plugins: [tailwindcss()],
  build: { assetsInlineLimit: 0 },
};
