/** @type {import("stylelint").Config} */
export default {
	rules: {
		"block-no-empty": true,
		"color-no-invalid-hex": true,
		"declaration-block-no-duplicate-custom-properties": true,
		"declaration-block-no-duplicate-properties": [
			true,
			{ ignore: ["consecutive-duplicates-with-different-values"] },
		],
		"declaration-block-no-shorthand-property-overrides": true,
		"declaration-no-important": true,
		"function-no-unknown": true,
		"media-feature-name-no-unknown": true,
		"no-descending-specificity": true,
		"no-duplicate-selectors": true,
		"property-no-unknown": true,
		"unit-no-unknown": true,
	},
	overrides: [
		{
			files: ["**/*.less"],
			customSyntax: "postcss-less",
			rules: {
				// LESS supports nested rules and ~"..." escaped strings; standard CSS rules still apply.
				"function-no-unknown": [true, { ignoreFunctions: ["~"] }],
			},
		},
	],
};
