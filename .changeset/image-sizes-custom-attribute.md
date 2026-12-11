---
"@acdh-oeaw/mdx-lib": minor
---

allow reading the image path from attributes other than `src` in `withImageSizes`, by passing a map
from component name to attribute name as `components` option, e.g.
`{ Figure: "src", ImageComparisonSlider: "left" }`
