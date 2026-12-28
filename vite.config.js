import tailwind from "@tailwindcss/vite";
export default {
  plugins: [tailwind()],
  server: {
    fs: { deny: [".env", ".env.*", "*.{crt,pem,key}", "**/.git/**", "**/data/**", "**/.venv/**", "**/.runtime/**"] },
    proxy: { "/api": "http://127.0.0.1:8000" }
  },
};
