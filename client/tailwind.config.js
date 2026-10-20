/** Design tokens live in src/styles/index.css as CSS variables; Tailwind only maps names to them. */
const c = (name) => `rgb(var(--${name}-rgb) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: c("canvas"), surface: c("surface"), sidebar: c("sidebar"), soft: c("soft"), ink: c("ink"), heading: c("heading"), muted: c("muted"), line: c("line"),
        brand: c("brand"), "brand-strong": c("brand-strong"), "brand-deep": c("brand-deep"), "brand-soft": c("brand-soft"), lime: c("lime"),
        good: c("good"), "good-soft": c("good-soft"), warn: c("warn"), "warn-soft": c("warn-soft"), bad: c("bad"), "bad-soft": c("bad-soft"),
      },
      fontFamily: { sans: ["Urbanist", "Inter", "system-ui", "sans-serif"] },
      borderRadius: { card: "20px" },
      boxShadow: {
        pop: "0 18px 40px -14px rgb(31 72 66 / 0.30), 0 2px 6px rgb(31 72 66 / 0.06)",
      },
    },
  },
  plugins: [],
};
