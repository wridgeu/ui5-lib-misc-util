declare module "gs1-barcode-parser-mod2" {
	export interface ParsedItem {
		ai: string;
		dataTitle: string;
		data: string | number | Date;
	}
	export function parseBarcode(value: string): {
		codeName: string;
		parsedCodeItems: ParsedItem[];
	};
}
