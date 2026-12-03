import noRootResponsiveQueries from "./stylelint-rules/no-root-responsive-queries.mjs";

export default {
  extends: ["stylelint-config-standard", "stylelint-config-html/astro"],
  plugins: ["stylelint-order", noRootResponsiveQueries],
  rules: {
    "color-no-hex": true,
    "order/properties-alphabetical-order": true,
    "project/no-root-responsive-queries": true,
  },
  overrides: [
    {
      files: ["src/layouts/Layout.astro"],
      rules: {
        "color-no-hex": null,
      },
    },
  ],
};
