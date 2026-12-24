import { definePlugin, defineRule, type ESTree } from 'vite-plus/lint/plugins';

export const MASCHINENMODULE = '(^|/)(theke|maschine)(\\.[^/]+)?(/|$)';

const ANFANG = String.raw`(?:^|[;(])(?:\s|\(|--[^\n]*\n|/\*[\s\S]*?\*/)*(?:explain\s+(?:query\s+plan\s+)?)?`;
const NAME = '[\\w?."\'`[\\]]+';
const KEIN_SATZ = String.raw`(?!\s+(?:an?|the)\s+(?!(?:from|as)\b)\w)`;

const SQL = new RegExp(
	`${ANFANG}(?:${[
		String.raw`select${KEIN_SATZ}\s[\s\S]*?\bfrom\s+["'\`[(\w?]`,
		String.raw`select\s+(?:(?:distinct\s+)?(?:\w+\.)?\*|\w+\((?!s\)))`,
		String.raw`select\s+-?\d+\b(?:\s+(?:as|where|union)\b|(?!\s+\w))`,
		String.raw`(?:insert|replace)\s+(?:or\s+\w+\s+)?into\s`,
		String.raw`update\s+(?:or\s+\w+\s+)?${NAME}\s+(?:as\s+\w+\s+)?set\s`,
		String.raw`delete\s+from\s`,
		String.raw`create\s+(?:(?:temp|temporary|unique|virtual)\s+)*(?:table|index|trigger|view)\s`,
		String.raw`(?:alter\s+table|drop\s+(?:table|index|trigger|view))\s`,
		String.raw`with\s+(?:recursive\s+)?${NAME}\s*(?:\([^)]*\)\s*)?as\s*(?:(?:not\s+)?materialized\s*)?\(`,
		String.raw`pragma\s+["'\`[\w?]`
	].join('|')})`,
	'i'
);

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
	rules: { 'sql-nur-in-modulen': sqlNurInModulen, 'mcp-ohne-maschine': mcpOhneMaschine }
});
