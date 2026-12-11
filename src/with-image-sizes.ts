import { join } from "node:path";

import { assert } from "@acdh-oeaw/lib";
import type { Root } from "hast";
import { imageSize } from "image-size";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";

const defaultPublicPath = join(process.cwd(), "public");

export interface WithImageSizesOptions {
	/**
	 * Components to add `width` and `height` attributes to. Either a list of component names, which read the image path
	 * from their `src` attribute, or a map from component name to the attribute holding the image path, e.g.
	 * `{ Figure: "src", ImageComparisonSlider: "left" }`.
	 *
	 * @default ["Figure"]
	 */
	components?: Array<string> | Record<string, string>;
	/** @default "<rootDir>/public/" */
	publicPath?: string;
}

export const withImageSizes: Plugin<[WithImageSizesOptions], Root> = function withImageSizes(
	options = {},
) {
	const { components = ["Figure"], publicPath = defaultPublicPath } = options;

	const sourceAttributes = new Map(
		Array.isArray(components)
			? components.map((name) => {
					return [name, "src"] as const;
				})
			: Object.entries(components),
	);

	return function transformer(tree, vfile) {
		function getImagePath(src: unknown): string | null {
			if (typeof src !== "string") {
				return null;
			}

			if (src.startsWith("/")) {
				return join(publicPath, src);
			}

			if (src.startsWith("./") || src.startsWith("../")) {
				const basePath = vfile.dirname;
				assert(basePath);

				return join(basePath, src);
			}

			return null;
		}

		visit(tree, (node, index, parent) => {
			if (parent == null) {
				return;
			}
			if (index == null) {
				return;
			}

			if (node.type === "element" && node.tagName === "img") {
				if (node.properties["height"] != null || node.properties["width"] != null) {
					return;
				}

				const path = getImagePath(node.properties["src"]);
				if (path == null) {
					return;
				}

				const { height, width } = imageSize(path);
				if (height == null || width == null) {
					return;
				}

				node.properties["height"] = height;
				node.properties["width"] = width;
			} else if (
				node.type === "mdxJsxFlowElement" &&
				node.name != null &&
				sourceAttributes.has(node.name)
			) {
				const sourceAttribute = sourceAttributes.get(node.name);

				if (
					node.attributes.some((attribute) => {
						return (
							attribute.type === "mdxJsxAttribute" &&
							(attribute.name === "height" || attribute.name === "width") &&
							attribute.value != null
						);
					})
				) {
					return;
				}

				const attribute = node.attributes.find((attribute) => {
					return attribute.type === "mdxJsxAttribute" && attribute.name === sourceAttribute;
				});
				const path = getImagePath(attribute?.value);
				if (path == null) {
					return;
				}

				const { height, width } = imageSize(path);
				if (height == null || width == null) {
					return;
				}

				node.attributes.push({
					type: "mdxJsxAttribute",
					name: "height",
					value: {
						type: "mdxJsxAttributeValueExpression",
						value: String(height),
						data: {
							estree: {
								type: "Program",
								body: [
									{
										type: "ExpressionStatement",
										expression: {
											type: "Literal",
											value: height,
											raw: String(height),
										},
									},
								],
								sourceType: "module",
							},
						},
					},
				});

				node.attributes.push({
					type: "mdxJsxAttribute",
					name: "width",
					value: {
						type: "mdxJsxAttributeValueExpression",
						value: String(width),
						data: {
							estree: {
								type: "Program",
								body: [
									{
										type: "ExpressionStatement",
										expression: {
											type: "Literal",
											value: width,
											raw: String(width),
										},
									},
								],
								sourceType: "module",
							},
						},
					},
				});
			}
		});
	};
};
