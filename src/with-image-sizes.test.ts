import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";

import { compile } from "@mdx-js/mdx";
import { VFile } from "vfile";

import { withImageSizes, type WithImageSizesOptions } from "./with-image-sizes";

/** A png signature and header chunk is all `image-size` needs to read the dimensions. */
function createPng(width: number, height: number): Buffer {
	const header = Buffer.alloc(33);
	Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header, 0);
	header.writeUInt32BE(13, 8);
	header.write("IHDR", 12, "ascii");
	header.writeUInt32BE(width, 16);
	header.writeUInt32BE(height, 20);

	return header;
}

let publicPath: string;

before(() => {
	publicPath = mkdtempSync(join(tmpdir(), "mdx-lib-image-sizes-"));
	writeFileSync(join(publicPath, "portrait.png"), createPng(380, 486));
	writeFileSync(join(publicPath, "landscape.png"), createPng(1000, 500));
});

after(() => {
	rmSync(publicPath, { force: true, recursive: true });
});

async function process(value: string, components: WithImageSizesOptions["components"]) {
	const file = await compile(new VFile({ value, path: join(publicPath, "index.mdx") }), {
		jsx: true,
		rehypePlugins: [[withImageSizes, { components, publicPath }]],
	});

	return String(file);
}

void describe("withImageSizes", () => {
	void it("reads the image path from `src` when given a list of component names", async () => {
		const value = await process('<Figure src="/portrait.png" />', ["Figure"]);

		assert.match(value, /width=\{380\}/);
		assert.match(value, /height=\{486\}/);
	});

	void it("reads the image path from the configured attribute when given a map", async () => {
		const value = await process(
			'<ImageComparisonSlider left="/portrait.png" right="/landscape.png" />\n\n<Figure src="./landscape.png" />',
			{ Figure: "src", ImageComparisonSlider: "left" },
		);

		assert.match(
			value,
			/left="\/portrait.png" right="\/landscape.png" height=\{486\} width=\{380\}/,
		);
		assert.match(value, /src="\.\/landscape.png" height=\{500\} width=\{1000\}/);
	});

	void it("ignores components which are not configured, and keeps explicitly provided sizes", async () => {
		const value = await process(
			'<ImageComparisonSlider left="/portrait.png" />\n\n<Figure src="/portrait.png" width={1} height={2} />',
			["Figure"],
		);

		assert.doesNotMatch(value, /width=\{380\}/);
		assert.match(value, /width=\{1\}/);
	});
});
