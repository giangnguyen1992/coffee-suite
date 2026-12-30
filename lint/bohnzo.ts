import { definePlugin, defineRule, type ESTree } from 'vite-plus/lint/plugins';
import { TABELLEN_JE_MODUL } from './tabellen.ts';

export const MASCHINENMODULE = '(^|/)(theke|maschine)(\\.[^/]+)?(/|$)';

const ANFANG = String.raw`(?:^|[;(])(?:\s|\(|--[^\n]*\n|/\*[\s\S]*?\*/)*(?:explain\s+(?:query\s+plan\s+)?)?`;
const NAME = '[\\w?."\'`[\\]]+';
const VOR_ANFUEHRUNG = '(?=["\'`[])';
const VOR_NAMEN = String.raw`(?:\s+|${VOR_ANFUEHRUNG})`;
const KEIN_SATZ = String.raw`(?!\s+(?:an?|the)\s+(?!(?:from|as)\b)\w)`;

const SQL = new RegExp(
	`${ANFANG}(?:${[
		String.raw`select${KEIN_SATZ}\s[\s\S]*?\bfrom${VOR_NAMEN}["'\`[(\w?]`,
		String.raw`select\s+(?:(?:distinct\s+)?(?:\w+\.)?\*|\w+\((?!s\)))`,
		String.raw`select\s+-?\d+\b(?:\s+(?:as|where|union)\b|(?!\s+\w))`,
		String.raw`(?:insert|replace)\s+(?:or\s+\w+\s+)?into${VOR_NAMEN}`,
		String.raw`update(?:\s+or\s+\w+)?${VOR_NAMEN}${NAME}\s+(?:as\s+\w+\s+)?set\s`,
		String.raw`delete\s+from${VOR_NAMEN}`,
		String.raw`create\s+(?:(?:temp|temporary|unique|virtual)\s+)*(?:table|index|trigger|view)${VOR_NAMEN}`,
		String.raw`(?:alter\s+table|drop\s+(?:table|index|trigger|view))${VOR_NAMEN}`,
		String.raw`with\s+(?:recursive\s+)?${NAME}\s*(?:\([^)]*\)\s*)?as\s*(?:(?:not\s+)?materialized\s*)?\(`,
		String.raw`pragma${VOR_NAMEN}["'\`[\w?]`
	].join('|')})`,
	'i'
);

const LUECKE = String.raw`(?:\s|--[^\n]*\n|/\*[\s\S]*?\*/)+`;
const ANFUEHRUNG = '["\'`[\\]]?';
const SCHREIBT_IN = new RegExp(
	String.raw`\b(?:(?:insert|replace)(?:${LUECKE}or${LUECKE}\w+)?${LUECKE}into|update(?:${LUECKE}or${LUECKE}\w+)?|delete${LUECKE}from)(?:${LUECKE}|${VOR_ANFUEHRUNG})(?:${ANFUEHRUNG}main${ANFUEHRUNG}\s*\.\s*)?${ANFUEHRUNG}(\w+)`,
	'gi'
);
const MODUL = /\/src\/lib\/server\/([^/]+)\//;
const MODUL_JE_TABELLE = new Map(
	Object.entries(TABELLEN_JE_MODUL).flatMap(([modul, tabellen]) =>
		tabellen.map((tabelle) => [tabelle, modul] as const)
	)
);

const ZUGRIFF = /^better-sqlite3(\/|$)/;
const DATENBANKMODUL = /(^|\/)database(\.[^/]+)?(\/|$)/;
const AUSSERHALB_ERLAUBT = [
	'startDatabase',
	'checkDatabase',
	'scheduleNightlyBackups',
	'inTransaction',
	'closeDatabase',
	'contentAsBase64',
	'setReadOnly',
	'startWithFourDrinks',
	'pressureCurveFromStored',
	'pressureCurveToStored'
];

function textLesen(node: ESTree.Node): string {
	if (node.type === 'Literal') return typeof node.value === 'string' ? node.value : '?';
	if (node.type === 'TemplateLiteral') {
		return node.quasis.map(({ value }) => value.cooked ?? value.raw).join('?');
	}
	if (istVerkettung(node)) return textLesen(node.left) + textLesen(node.right);
	return '?';
}

function istVerkettung(node: ESTree.Node): node is ESTree.BinaryExpression {
	return node.type === 'BinaryExpression' && node.operator === '+';
}

const sqlNurInModulen = defineRule({
	create(context) {
		function pruefen(node: ESTree.Node) {
			if (node.parent && istVerkettung(node.parent)) return;
			if (SQL.test(textLesen(node))) {
				context.report({ node, message: 'SQL steht nur in den Modulen unter src/lib/server/.' });
			}
		}
		return { Literal: pruefen, TemplateLiteral: pruefen, BinaryExpression: pruefen };
	}
});

const nurEigeneTabellen = defineRule({
	create(context) {
		const modul = MODUL.exec(context.filename.replaceAll('\\', '/'))?.[1];
		if (!modul) return {};
		function pruefen(node: ESTree.Node) {
			if (node.parent && istVerkettung(node.parent)) return;
			for (const [, tabelle = ''] of textLesen(node).matchAll(SCHREIBT_IN)) {
				const besitzer = MODUL_JE_TABELLE.get(tabelle.toLowerCase());
				if (!besitzer || besitzer === modul) continue;
				const message = `In die Tabelle ${tabelle} schreibt nur ${besitzer}, siehe lint/tabellen.ts.`;
				context.report({ node, message });
			}
		}
		return { Literal: pruefen, TemplateLiteral: pruefen, BinaryExpression: pruefen };
	}
});

const datenbankNurInModulen = defineRule({
	create(context) {
		function pruefen(source: ESTree.Node | null, namen: string[] = []) {
			if (!source) return;
			const quelle = textLesen(source);
			const istErlaubt =
				namen.length > 0 && namen.every((name) => AUSSERHALB_ERLAUBT.includes(name));
			if (ZUGRIFF.test(quelle) || (DATENBANKMODUL.test(quelle) && !istErlaubt)) {
				const message =
					'better-sqlite3 und database() gibt es nur in den Modulen unter src/lib/server/.';
				context.report({ node: source, message });
			}
		}
		return {
			ImportDeclaration: ({ source, specifiers }) =>
				pruefen(
					source,
					specifiers.map((einer) =>
						einer.type === 'ImportSpecifier' ? nameLesen(einer.imported) : ''
					)
				),
			ExportNamedDeclaration: ({ source, specifiers }) =>
				pruefen(
					source,
					specifiers.map(({ local }) => nameLesen(local))
				),
			ExportAllDeclaration: ({ source }) => pruefen(source),
			ImportExpression: ({ source }) => pruefen(source),
			TSImportType: ({ source }) => pruefen(source)
		};
	}
});

function nameLesen(name: ESTree.ModuleExportName): string {
	return name.type === 'Literal' ? name.value : name.name;
}

const mcpOhneMaschine = defineRule({
	create(context) {
		function pruefen({ source }: ESTree.TSImportType | ESTree.ImportExpression) {
			if (new RegExp(MASCHINENMODULE).test(textLesen(source))) {
				context.report({ node: source, message: 'MCP-Code importiert nie theke oder maschine.' });
			}
		}
		return { TSImportType: pruefen, ImportExpression: pruefen };
	}
});

export default definePlugin({
	meta: { name: 'bohnzo' },
	rules: {
		'sql-nur-in-modulen': sqlNurInModulen,
		'datenbank-nur-in-modulen': datenbankNurInModulen,
		'nur-eigene-tabellen': nurEigeneTabellen,
		'mcp-ohne-maschine': mcpOhneMaschine
	}
});
