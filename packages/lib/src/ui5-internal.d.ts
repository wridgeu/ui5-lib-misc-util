/**
 * Ambient module declarations for internal UI5 APIs that lack official type definitions.
 */

declare module "sap/ui/base/BindingParser" {
	const BindingParser: {
		simpleParser(value: string): { path: string; model?: string } | undefined;
	};
	export default BindingParser;
}
