import security from "eslint-plugin-security";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "**/coverage/**"] },
  {
    ...security.configs.recommended,
    files: ["src/**/*.ts"],
    languageOptions: { parser: tseslint.parser },
  },
);
