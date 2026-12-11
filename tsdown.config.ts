import { defineConfig } from "tsdown";

export default defineConfig({
	attw: {
		level: "error",
	},
	clean: true,
	dts: true,
	entry: ["./src/index.ts", "./src/with-*.ts", "!./src/*.test.ts"],
	format: ["esm"],
	minify: false,
	sourcemap: true,
	treeshake: true,
});
